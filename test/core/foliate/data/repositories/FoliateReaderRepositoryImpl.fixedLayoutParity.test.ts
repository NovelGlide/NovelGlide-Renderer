import { FoliateFixedLayoutOverlayDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutOverlayDataSource';
jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import * as CFI from '@foliate/epubcfi.js';

import { ReaderPage } from '../../../../support/ReaderPage';
import {
    buildFixedLayoutBook,
    buildFixedLayoutCfi,
    createFakeFixedLayoutView,
    FakeTurningFixedLayoutRenderer,
    PageDirectionEnum,
    PageSpreadPlacementEnum,
    SpreadGroupingEnum,
    SpreadSideEnum,
    type FakeFixedLayoutBook,
    type FakeFixedLayoutView,
} from '../../../../support/FakeFixedLayoutView';
import { buildSectionCfi } from '../../../../support/FoliateCfi';
import { FakeResolvedCfi } from '../../../../support/FakeLaidOutSectionReaderRepository';
import { layOut, tearDownLayout, type FakeSheet } from '../../../../support/FakeLayout';
import { FoliateGoToTargetEntity } from '@src/core/foliate/domain/entities/FoliateGoToTargetEntity';
import { FoliateVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateVoiceMoveEntity';
import { FoliateVoicePageMoveError } from '@src/core/foliate/domain/exceptions/FoliateVoicePageMoveError';
import { ReadAloudHighlightRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudHighlightRepositoryImpl';
import { ReadAloudHighlightEntity } from '@src/features/read-aloud/domain/entities/ReadAloudHighlightEntity';
import { ReadAloudHighlightedSentenceEntity } from '@src/features/read-aloud/domain/entities/ReadAloudHighlightedSentenceEntity';
import { TextMarkRangeEntity } from '@src/features/text-mark/domain/entities/TextMarkRangeEntity';
import { buildBookTextBlockDataSource, buildBookTextDocumentRepository } from '../../../../support/CoreParts';
import { buildReadAloudSectionTextDataSource } from '../../../../support/ReadAloudServiceBuilder';
import { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';
import { FoliatePatchDataSource } from '@src/core/foliate/data/data_sources/FoliatePatchDataSource';

/**
 * A fixed-layout book through the reader once it does what a reflowed book
 * does (gotcha #43): neighbouring spreads preloaded and taken over by a page
 * turn in the direction the book declares, the spread's first page reported
 * however it was reached, and read-aloud over the spreads' documents.
 *
 * The views are stand-ins over the `foliate-fxl` stand-in, which groups the
 * sections into spreads as foliate does. Seven plain pages grouped in pairs
 * make four spreads, keys 0, 1, 3 and 5; a page at a time they make seven.
 * What jsdom cannot show (a frame hidden at load, a scale, a blend) is not
 * tested here.
 *
 * Techniques: decision table (book direction x physical direction), state
 * transition (arrive forward or backward, preloaded or not), error guessing
 * (a section in no spread, a preload that stalls, a shape change under it).
 */
describe('a fixed-layout book as a reflowed one is', () => {
    const page = new ReaderPage(createFakeFixedLayoutView);
    const PAGE_COUNT = 7;
    const LAYOUT_CLASS_SHEET: FakeSheet = {};
    /** Three chapters over the pairs: sections 0-2, 3 and 4-6, so the spread 3+4 straddles two. */
    const CHAPTER_STARTS = [0, 3, 4];
    const CENTER_PLACEMENTS = [null, PageSpreadPlacementEnum.Center, PageSpreadPlacementEnum.Center, null, null];

    beforeAll(() => {
        new FoliatePatchDataSource({} as never, new FoliateFixedLayoutOverlayDataSource()).installFixedLayoutArrivalSide();
    });

    beforeEach(() => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        FakeTurningFixedLayoutRenderer.documentFactory = () => document.implementation.createHTMLDocument('');
        page.tearDown();
        tearDownLayout();
    });

    /** The view that holds the slot [role] now. */
    function findViewIn(role: string): FakeFixedLayoutView {
        return page.views.find((view) => view.getAttribute('data-slot') === role && view.isConnected) as FakeFixedLayoutView;
    }

    /** The fixed-layout renderer of the view in viewport. */
    function findLayout(): FakeTurningFixedLayoutRenderer {
        return (findViewIn('active')).findLayout();
    }

    /** The payload of the latest `setState` sent. */
    function findLatestState(): Record<string, unknown> {
        return page.listSentOf('setState').pop()![1] as Record<string, unknown>;
    }

    /** Lets the preloads and page moves the last step started run to their end. */
    async function settleRoundsAsync(): Promise<void> {
        for (let round = 0; round < 20; round++) {
            await page.settleAsync();
        }
    }

    function buildBookOf(
        dir: PageDirectionEnum,
        count: number,
        placements: Array<PageSpreadPlacementEnum | null> = [],
    ): FakeFixedLayoutBook {
        const book = buildFixedLayoutBook(count, dir, SpreadGroupingEnum.None, placements);
        return Object.assign(book, {
            toc: CHAPTER_STARTS.map((start) => ({ label: `c${start}`, href: String(start) })),
            splitTOCHref: async (href: string) => [href, ''],
            resolveHref: (href: string) => ({ index: Number(href), anchor: () => 0 as const }),
        });
    }

    /** The reader asks for [count] columns in a container with room for two. */
    function ask(count: number): void {
        jest.spyOn(page.findActiveView(), 'getBoundingClientRect').mockReturnValue({ width: 1000 } as DOMRect);
        page.graph.foliateReaderRepository.setMaxColumnCount(count);
    }

    /**
     * Opens a book of [count] pages in [dir], grouped in pairs or a page at a
     * time, and shows the spread whose key is [key] with both neighbours
     * preloaded.
     */
    async function openAtAsync(
        key: number,
        dir: PageDirectionEnum = PageDirectionEnum.Ltr,
        grouping: SpreadGroupingEnum = SpreadGroupingEnum.Both,
        count: number = PAGE_COUNT,
        placements: Array<PageSpreadPlacementEnum | null> = [],
    ): Promise<void> {
        page.openBookAsync.mockImplementation(async () => buildBookOf(dir, count, placements));
        ask(grouping === SpreadGroupingEnum.Both ? 2 : 1);
        await page.graph.flutter.sendMainAsync({});
        await goToKeyAsync(key);
    }

    /** Shows the spread of section [section] on its first page, as foliate does for a jump. */
    async function goToKeyAsync(section: number): Promise<void> {
        const layout = findLayout();
        const place = layout.getSpreadOf(layout.book!.sections[section])!;
        await layout.goToSpread(place.index, SpreadSideEnum.Left);
        await settleRoundsAsync();
    }

    /** The section on screen, as foliate says. */
    function findShownSection(): number {
        return findLayout().index;
    }

    describe('the way a page turn goes', () => {
        it.each([
            ['[C1] a left-to-right book, a turn to the physical left, takes the previous spread', PageDirectionEnum.Ltr, 'prev', 'prev', 1],
            ['[C2] a left-to-right book, a turn to the physical right, takes the next spread', PageDirectionEnum.Ltr, 'next', 'next', 5],
            ['[C3] a right-to-left book, a turn to the physical left, takes the next spread', PageDirectionEnum.Rtl, 'prev', 'next', 5],
            ['[C4] a right-to-left book, a turn to the physical right, takes the previous spread', PageDirectionEnum.Rtl, 'next', 'prev', 1],
        ])('%s', async (_name, dir, route, slot, key) => {
            await openAtAsync(3, dir);
            const slotView = findViewIn(slot);

            await (route === 'prev' ? page.graph.flutter.sendPrevPageAsync() : page.graph.flutter.sendNextPageAsync());

            expect([findViewIn('active'), findShownSection()]).toEqual([slotView, key]);
            expect([page.findActiveView().goLeft, page.findActiveView().goRight].map((turn) => turn.mock.calls.length)).toEqual([0, 0]);
        });

        it('[S12] three turns forward and three back in a left-to-right book give the pages in order, none twice, none skipped', async () => {
            await openAtAsync(0);
            const seen: number[] = [];

            for (const turn of ['next', 'next', 'next', 'prev', 'prev', 'prev']) {
                await (turn === 'next' ? page.graph.flutter.sendNextPageAsync() : page.graph.flutter.sendPrevPageAsync());
                await settleRoundsAsync();
                seen.push(findShownSection());
            }

            expect(seen).toEqual([1, 3, 5, 3, 1, 0]);
        });

        it('[S7] two turns to the physical left and two back to the right in a right-to-left book give the pages in order', async () => {
            await openAtAsync(1, PageDirectionEnum.Rtl);
            const seen: number[] = [];

            for (const turn of ['prev', 'prev', 'next', 'next']) {
                await (turn === 'next' ? page.graph.flutter.sendNextPageAsync() : page.graph.flutter.sendPrevPageAsync());
                await settleRoundsAsync();
                seen.push(findShownSection());
            }

            expect(seen).toEqual([3, 5, 3, 1]);
        });

        it('[S7] a right-to-left pair opens on its right page, the first of it', async () => {
            await openAtAsync(3, PageDirectionEnum.Rtl);

            expect([findLayout().index, findLayout().side]).toEqual([3, SpreadSideEnum.Right]);
        });

        it('[S8] a turn while the neighbour has not finished preloading shows it as foliate does, by the old goRight', async () => {
            page.openBookAsync.mockImplementation(async () => buildBookOf(PageDirectionEnum.Ltr, PAGE_COUNT));
            ask(2);
            await page.graph.flutter.sendMainAsync({});
            findViewIn('next').open.mockImplementationOnce(() => new Promise<void>(() => undefined));
            await goToKeyAsync(1);
            const active = findViewIn('active');

            await page.graph.flutter.sendNextPageAsync();

            expect([findViewIn('active'), active.goRight.mock.calls.length]).toEqual([active, 1]);
        });

        it.each([
            ['[B2] before the first spread', 0, 'prev'],
            ['[B2] after the last spread', 5, 'next'],
        ])('%s the turn changes no slot', async (_name, key, route) => {
            await openAtAsync(key);
            const active = findViewIn('active');

            await (route === 'prev' ? page.graph.flutter.sendPrevPageAsync() : page.graph.flutter.sendNextPageAsync());
            await settleRoundsAsync();

            expect([findViewIn('active'), findShownSection()]).toEqual([active, key]);
        });

        it('[S8] turning back at once after a turn shows the spread left, which is still held, with no reload', async () => {
            await openAtAsync(3);
            const before = findViewIn('active');
            const opens = before.open.mock.calls.length;

            await page.graph.flutter.sendNextPageAsync();
            await page.graph.flutter.sendPrevPageAsync();

            expect([findViewIn('active'), before.open.mock.calls.length, findShownSection()]).toEqual([before, opens, 3]);
        });

        it('[F4] the spread taken over tells Flutter its place once and throws nothing', async () => {
            await openAtAsync(3);
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            page.sent.mockClear();

            await page.graph.flutter.sendNextPageAsync();
            await settleRoundsAsync();

            expect(page.listSentOf('setState')).toHaveLength(1);
            // Spread 5 is the second of the two spreads of the chapter of sections 4-6.
            expect(findLatestState()).toMatchObject({ chapterCurrentPage: 2, chapterTotalPage: 2 });
            expect(consoleError).not.toHaveBeenCalled();
        });
    });

    describe('where the reader is told it is, however the spread was reached', () => {
        /** What Flutter and the narration are told once spread key 3 is reached by [arrival]. */
        async function readArrivalAsync(arrival: 'forward' | 'back', isPreloaded: boolean): Promise<unknown[]> {
            await openAtAsync(arrival === 'forward' ? 1 : 5);
            if (!isPreloaded) {
                await settleRoundsAsync();
            }
            page.sent.mockClear();

            if (isPreloaded) {
                await (arrival === 'forward' ? page.graph.flutter.sendNextPageAsync() : page.graph.flutter.sendPrevPageAsync());
            } else {
                await (arrival === 'forward' ? findLayout().next() : findLayout().prev());
            }
            await settleRoundsAsync();
            page.graph.readAloudService.reportCurrentSection();
            return [findLatestState(), page.listSentOf('narrationCurrentSection').pop()];
        }

        it.each([
            ['preloaded', true],
            ['not preloaded', false],
        ])('[S13] a spread of two chapters reached backward reports what it does reached forward, %s', async (_name, isPreloaded) => {
            const forward = await readArrivalAsync('forward', isPreloaded);
            page.tearDown();
            page.setUp();
            jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            jest.spyOn(console, 'log').mockImplementation(() => undefined);

            const back = await readArrivalAsync('back', isPreloaded);

            expect(back).toEqual(forward);
            expect((back[0] as Record<string, unknown>).startCfi).toBe(buildFixedLayoutCfi(3));
            expect(back[1]).toEqual(['narrationCurrentSection', { sectionHref: '3' }]);
        });

        it.each([
            ['preloaded', true],
            ['not preloaded', false],
        ])('[B10] the last spread reached on the side a backward arrival asks for reports what the forward one does, %s', async (_name, isPreloaded) => {
            await openAtAsync(3);
            if (isPreloaded) {
                await page.graph.flutter.sendNextPageAsync();
            } else {
                await findLayout().next();
            }
            await settleRoundsAsync();
            const forward = findLatestState();
            await goToKeyAsync(0);
            const layout = findLayout();
            page.sent.mockClear();

            await layout.goToSpread(3, SpreadSideEnum.Right, 'page');
            await settleRoundsAsync();

            expect(findLatestState()).toEqual(forward);
            expect(findLatestState()).toMatchObject({ atEnd: true, bookFraction: 1 });
        });
    });

    describe('a change of grouping under the preloaded spreads', () => {
        it('[B7] the slot that has the same key in both groupings is thrown away, and the page that comes is one page', async () => {
            await openAtAsync(1);
            ask(1);
            await settleRoundsAsync();

            await page.graph.flutter.sendPrevPageAsync();
            await settleRoundsAsync();

            const active = findViewIn('active');
            expect([active.book.rendition.spread, active.findLayout().getContents()]).toEqual([
                SpreadGroupingEnum.None, [expect.objectContaining({ index: 0 })],
            ]);
        });

        it('[B7] the next slot that has the same key in both groupings is thrown away too, and the page that comes is one page', async () => {
            await openAtAsync(0);
            ask(1);
            await settleRoundsAsync();

            await page.graph.flutter.sendNextPageAsync();
            await settleRoundsAsync();

            const active = findViewIn('active');
            expect([active.book.rendition.spread, active.findLayout().getContents()]).toEqual([
                SpreadGroupingEnum.None, [expect.objectContaining({ index: 1 })],
            ]);
        });

        it('[B3] a preload still on its way when the grouping changes leaves no slot of the old grouping', async () => {
            page.openBookAsync.mockImplementation(async () => buildBookOf(PageDirectionEnum.Ltr, PAGE_COUNT));
            ask(2);
            await page.graph.flutter.sendMainAsync({});
            let finishOpen: () => void = () => undefined;
            const next = findViewIn('next');
            const realOpen = next.open.getMockImplementation()!;
            next.open.mockImplementationOnce(async (book) => {
                await new Promise<void>((resolve) => { finishOpen = resolve; });
                await realOpen(book);
            });
            await goToKeyAsync(1);

            ask(1);
            await settleRoundsAsync();
            finishOpen();
            await settleRoundsAsync();
            await page.graph.flutter.sendNextPageAsync();
            await settleRoundsAsync();

            const active = findViewIn('active');
            expect([active.book.rendition.spread, active.findLayout().getContents()]).toEqual([
                SpreadGroupingEnum.None, [expect.objectContaining({ index: 2 })],
            ]);
        });

        it('[S6] the layout settles once, and the slots are built again in the new grouping', async () => {
            await openAtAsync(3);
            page.sent.mockClear();

            ask(1);
            await jest.advanceTimersByTimeAsync(1000);
            await settleRoundsAsync();

            expect(page.listSentOf('layoutSettled')).toHaveLength(1);
            expect([findViewIn('prev').book.rendition.spread, findViewIn('next').book.rendition.spread])
                .toEqual([SpreadGroupingEnum.None, SpreadGroupingEnum.None]);
        });
    });

    describe('a preload that cannot start', () => {
        it.each([
            ['previous', 'startPreloadPrevAsync', '[Preload] spread prev trigger failed'],
            ['next', 'startPreloadNextAsync', '[Preload] spread next trigger failed'],
        ] as const)('[F2] the %s spread failing to start is logged once and the turn still shows the next page', async (_name, method, message) => {
            await openAtAsync(3);
            jest.spyOn(FoliatePreloadDataSource.prototype, method).mockRejectedValue(new Error('no preload'));
            const warn = jest.spyOn(console, 'warn');
            warn.mockClear();

            await page.graph.flutter.sendNextPageAsync();
            await settleRoundsAsync();

            expect([
                warn.mock.calls.filter((call: unknown[]) => call[0] === message).length,
                findShownSection(),
                findLatestState(),
            ]).toEqual([1, 5, expect.objectContaining({ chapterCurrentPage: 2, chapterTotalPage: 2 })]);
        });
    });

    describe('a section that is in no spread', () => {
        it('[B9] pages turn past it forward and back, with nothing thrown', async () => {
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            await openAtAsync(0, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, 5, CENTER_PLACEMENTS);
            const seen: number[] = [];

            for (const turn of ['next', 'next', 'prev', 'prev']) {
                await (turn === 'next' ? page.graph.flutter.sendNextPageAsync() : page.graph.flutter.sendPrevPageAsync());
                await settleRoundsAsync();
                seen.push(findShownSection());
            }

            expect(seen).toEqual([2, 3, 2, 0]);
            expect(consoleError).not.toHaveBeenCalled();
        });

        it('[B9] read-aloud asking for it reads it in a view of its own and leaves the spread in view where it is', async () => {
            await openAtAsync(0, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, 5, CENTER_PLACEMENTS);

            const doc = await page.graph.foliateReaderRepository.readLaidOutSectionAsync(1, (laidOut: Document) => laidOut);

            expect(doc.body).not.toBeNull();
            expect(findShownSection()).toBe(0);
        });

        it('[B9] a voice following into it is refused by the bridge, the screen stays and the page-move lock is free for the next turn', async () => {
            await openAtAsync(0, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, 5, CENTER_PLACEMENTS);
            const move = new FoliateVoiceMoveEntity(
                {}, '1@x', new FoliateGoToTargetEntity(1, () => document.createRange()), 0, false, () => undefined,
            );

            await expect(page.graph.foliateReaderRepository.followVoiceAsync(move)).rejects.toBeInstanceOf(FoliateVoicePageMoveError);
            const shownAfterRefusal = findShownSection();
            await page.graph.flutter.sendNextPageAsync();
            await settleRoundsAsync();

            expect([shownAfterRefusal, findShownSection(), page.graph.foliateReaderRepository.isViewSettled]).toEqual([0, 2, true]);
        });

        it('[B9] the narration following into it logs one warning and says nothing to the reader, whose next turn goes on', async () => {
            await openAtAsync(0, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, 5, CENTER_PLACEMENTS);
            const warn = jest.spyOn(console, 'warn');
            warn.mockClear();
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

            const highlightRepository = new ReadAloudHighlightRepositoryImpl(
                page.graph.foliateReaderRepository,
                buildBookTextDocumentRepository(),
                buildBookTextBlockDataSource(),
                buildReadAloudSectionTextDataSource(),
            );
            // An element the section does not hold: the follow lands on the range's own start.
            const sentence = new ReadAloudHighlightedSentenceEntity(
                new ReadAloudHighlightEntity('', '', 'absent'),
                new TextMarkRangeEntity(1, () => document.createRange(), () => document.createRange()),
            );

            await expect(highlightRepository.followSentenceAsync(sentence)).resolves.toBeUndefined();
            await page.graph.flutter.sendNextPageAsync();
            await settleRoundsAsync();

            expect(warn.mock.calls.map((call: unknown[]) => call[0])).toEqual(['[Narration] follow goTo failed']);
            expect([findShownSection(), consoleError.mock.calls]).toEqual([2, []]);
        });
    });

    describe('read-aloud over the spreads', () => {
        const TEXT_SHEET: FakeSheet = LAYOUT_CLASS_SHEET;

        /** Section [index]'s page: the text [textOf] gives it, or no text at all. */
        function layOutPages(textOf: (index: number) => string | null): void {
            const docs = new Map<number, Document>();
            FakeTurningFixedLayoutRenderer.documentFactory = (index) => {
                if (!docs.has(index)) {
                    const text = textOf(index);
                    docs.set(index, layOut(text === null ? '<img>' : `<p id="a">${text}</p>`, TEXT_SHEET).doc);
                }
                return docs.get(index)!;
            };
        }

        /** What a view resolves a CFI to and writes one as, for sections of a book with no resolver of its own. */
        function giveViewsCfiSupport(): void {
            page.views.forEach((view) => Object.assign(view, {
                getCFI: (index: number, range?: Range) => (range ? CFI.joinIndir(buildSectionCfi(index), CFI.fromRange(range)) : buildSectionCfi(index)),
                resolveCFI: (cfi: string) => new FakeResolvedCfi(cfi),
            }));
        }

        /** Asks for the sentences of section [section] and returns the reply's route and data. */
        async function askSentencesAsync(section: number): Promise<[string, Record<string, unknown>]> {
            page.sent.mockClear();
            page.graph.flutterChannelDataSource.receive('readAloudSentences', {
                requestId: 'r1', sectionHref: String(section), cfi: null, count: 3,
            });
            for (let round = 0; round < 200 && page.listSentOf('readAloudSentences').length + page.listSentOf('readAloudSentencesFailed').length === 0; round++) {
                await page.settleAsync();
            }
            const [route, data] = [...page.listSentOf('readAloudSentences'), ...page.listSentOf('readAloudSentencesFailed')][0];
            return [route as string, JSON.parse(JSON.stringify(data)) as Record<string, unknown>];
        }

        it('[S1] the sentences of the page in view come from its first character', async () => {
            layOutPages((index) => `第${index}頁甲。第${index}頁乙。`);
            await openAtAsync(0, PageDirectionEnum.Ltr, SpreadGroupingEnum.None);
            giveViewsCfiSupport();

            const [route, data] = await askSentencesAsync(0);

            expect(route).toBe('readAloudSentences');
            expect((data.sentences as Array<{ text: string }>).map((sentence) => sentence.text)[0]).toBe('第0頁甲。');
        });

        it('[S2] the right page of a pair, the left being a picture, is read from its first character in the same view', async () => {
            layOutPages((index) => (index === 1 ? null : `第${index}頁。`));
            await openAtAsync(1);
            giveViewsCfiSupport();
            const viewsBefore = page.views.length;

            const [route, data] = await askSentencesAsync(2);

            expect(route).toBe('readAloudSentences');
            expect((data.sentences as Array<{ text: string }>)[0].text).toBe('第2頁。');
            expect(page.views).toHaveLength(viewsBefore);
        });

        it.each([
            ['[S3] a page that is only a picture', false],
            ['[F1] a page whose file was refused, which is answered as a blank page', true],
        ])('%s: no sentences, and the reply is not a failure', async (_name, isRefused) => {
            layOutPages((index) => (index === 2 ? null : `第${index}頁。`));
            await openAtAsync(1);
            giveViewsCfiSupport();
            if (isRefused) {
                page.findChapterLoadFailure.mockReturnValue('2');
            }

            const [route, data] = await askSentencesAsync(2);

            expect(route).toBe('readAloudSentences');
            expect(data).toMatchObject({ sentences: [], isSectionEnd: true });
        });

        it('[S10] the right page of the next spread is read from the preloaded view, with no view opened and no turn', async () => {
            layOutPages((index) => `第${index}頁。`);
            await openAtAsync(1);
            giveViewsCfiSupport();
            const viewsBefore = page.views.length;

            const [route, data] = await askSentencesAsync(4);

            expect([route, (data.sentences as Array<{ text: string }>)[0].text]).toEqual(['readAloudSentences', '第4頁。']);
            expect([page.views.length, findShownSection()]).toEqual([viewsBefore, 1]);
        });

        it.each([
            ['[S11] a page past the neighbours', 6],
            ['[F3] a page before the neighbours', 0],
        ])('%s is read in a view laid out for the read and let go, and the spread in view stays', async (_name, section) => {
            layOutPages((index) => `第${index}頁。`);
            await openAtAsync(3);
            giveViewsCfiSupport();
            const active = findViewIn('active');
            const goToCalls = active.goTo.mock.calls.length;

            const [route, data] = await askSentencesAsync(section);

            expect([route, (data.sentences as Array<{ text: string }>)[0].text]).toEqual(['readAloudSentences', `第${section}頁。`]);
            expect([findViewIn('active'), findShownSection(), active.goTo.mock.calls.length]).toEqual([active, 3, goToCalls]);
            expect(page.views.filter((view) => view.isConnected && view.getAttribute('data-slot') !== null).map((view) => view.getAttribute('data-slot')).sort())
                .toEqual(['active', 'next', 'prev']);
        });

        it('[B5] reading page after page past the neighbours, again and again, keeps only the three slots', async () => {
            layOutPages((index) => `第${index}頁。`);
            await openAtAsync(3);
            giveViewsCfiSupport();

            for (const section of [0, 6, 0, 6, 4, 2]) {
                await askSentencesAsync(section);
                page.graph.foliateReaderRepository.followVoiceSection(section);
                page.graph.foliateReaderRepository.releaseVoiceSections();
            }

            expect(page.views.filter((view) => view.isConnected && view.getAttribute('data-slot') !== null).map((view) => view.getAttribute('data-slot')).sort())
                .toEqual(['active', 'next', 'prev']);
        });

        it('[B1] a book of one page is read as it always was', async () => {
            layOutPages((index) => `第${index}頁。`);
            await openAtAsync(0, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, 1);
            giveViewsCfiSupport();

            const [route, data] = await askSentencesAsync(0);

            expect([route, (data.sentences as Array<{ text: string }>)[0].text]).toEqual(['readAloudSentences', '第0頁。']);
        });

        it('[S4] the voice reaching the next spread brings the preloaded view in, and Flutter is told its page, end and position', async () => {
            await openAtAsync(3);
            const next = findViewIn('next');
            page.sent.mockClear();

            await page.graph.foliateReaderRepository.followVoiceAsync(new FoliateVoiceMoveEntity(
                {}, '5@x', new FoliateGoToTargetEntity(5, () => document.createRange()), 0, false, () => undefined,
            ));
            await settleRoundsAsync();

            expect(findViewIn('active')).toBe(next);
            expect(findLatestState()).toMatchObject({
                startCfi: buildFixedLayoutCfi(5), chapterCurrentPage: 2, chapterTotalPage: 2, atEnd: true,
            });
        });

        it('[B4] turning the highlight on and off twice leaves no mark on any document of the spread, the second page included', async () => {
            layOutPages(() => '甲乙丙。');
            await openAtAsync(1);
            giveViewsCfiSupport();
            const contents = findLayout().getContents();

            for (let round = 0; round < 2; round++) {
                contents.forEach((content) => {
                    const node = content.doc.getElementById('a')!.firstChild!;
                    const start = content.doc.createRange();
                    start.setStart(node, 0);
                    start.collapse(true);
                    const end = content.doc.createRange();
                    end.setStart(node, 3);
                    end.collapse(true);
                    page.graph.flutterChannelDataSource.receive('readAloudHighlight', {
                        startCfi: CFI.joinIndir(buildSectionCfi(content.index), CFI.fromRange(start)),
                        endCfi: CFI.joinIndir(buildSectionCfi(content.index), CFI.fromRange(end)),
                    });
                });
                await settleRoundsAsync();
                page.graph.flutterChannelDataSource.receive('readAloudClearHighlight', {});
                await settleRoundsAsync();
            }

            expect(contents.map((content) => (content.overlayer as { marks: unknown[] }).marks)).toEqual([[], []]);
        });
    });
});
