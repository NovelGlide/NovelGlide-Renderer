jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { SearchHostRepositoryImpl } from '@src/features/search/data/repositories/SearchHostRepositoryImpl';
import { ReaderPage } from '../../../../support/ReaderPage';
import { FakeEmptyBook } from '../../../../support/FakeFoliateViewElement';
import { FakeBookSection } from '../../../../support/FakeBookSection';
import { FakeFixedLayoutRenderer } from '../../../../support/FakeFixedLayoutRenderer';
import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';
import { ImageTapService } from '@src/features/image-tap/domain/services/ImageTapService';
import { HighlightService } from '@src/features/highlight/domain/services/HighlightService';
import { LookupService } from '@src/features/lookup/domain/services/LookupService';
import { FootnoteService } from '@src/features/footnote/domain/services/FootnoteService';
import { TextStyleService } from '@src/features/text-style/domain/services/TextStyleService';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { SearchService } from '@src/features/search/domain/services/SearchService';
import { buildSectionCfi } from '../../../../support/FoliateCfi';
import { loadBookLinkCss } from '../../../../support/BookContentCss';
import { buildTextMarkColorRepository } from '../../../../support/TextMarkParts';

/**
 * A fixed-layout (pre-paginated) book through the reader (gotcha #43). foliate
 * shows it with `FixedLayout`, which has no pages, columns, overlayer or text
 * flow, so what the reader tells Flutter, what it asks of foliate and which of
 * its services stand down all change with `view.isFixedLayout`, and a
 * reflowable book is the control of each case.
 *
 * Five sections in three spreads: sections 0 and 1 are the first spread, 2
 * and 3 the second, 4 the last.
 */
describe('a fixed-layout book', () => {
    const page = new ReaderPage();
    const SPREAD_OF_SECTION = [0, 0, 1, 1, 2];
    /** The `page-spread-*` each section carries for [SPREAD_OF_SECTION]'s pairs. */
    const PAIRED_SIDES = ['left', 'right', 'left', 'right', 'left'];

    beforeEach(() => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        // A reflowable control has no shadow root to read the spread from.
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        page.tearDown();
    });

    /**
     * Has the view in viewport open [spreadOfSection]'s book as a fixed-layout
     * one, its sections marked for [sideOfSection] (in pairs, by default) and
     * its table of contents starting a chapter at each of [chapterStarts].
     * The reader asks for two pages and the container has room for them, so
     * the pages are grouped in pairs.
     */
    function openAsFixedLayout(
        sideOfSection: string[] = PAIRED_SIDES,
        chapterStarts: number[] = [],
    ): FakeFixedLayoutRenderer {
        const view = page.findActiveView();
        const renderer = new FakeFixedLayoutRenderer(SPREAD_OF_SECTION, sideOfSection);
        view.isFixedLayout = true;
        view.renderer = renderer;
        view.book = Object.assign(
            new FakeEmptyBook(SPREAD_OF_SECTION.map((_, index) => Object.assign(
                new FakeBookSection(String(index)),
                { pageSpread: sideOfSection[index] },
            ))),
            {
                toc: chapterStarts.map((start) => ({ label: `c${start}`, href: String(start) })),
                splitTOCHref: (href: string) => [href],
            },
        );
        view.book.rendition = { layout: 'pre-paginated' };
        jest.spyOn(view, 'getBoundingClientRect').mockReturnValue({ width: 1600 } as DOMRect);
        page.graph.foliateReaderRepository.setMaxColumnCount(2);
        return renderer;
    }

    /** The payload of the latest `setState` sent. */
    function findLatestState(): Record<string, unknown> {
        return page.listSentOf('setState').pop()![1] as Record<string, unknown>;
    }

    /** Foliate reports the spread of section [index] in view. */
    async function relocateToAsync(renderer: FakeFixedLayoutRenderer, index: number, fraction: number): Promise<void> {
        renderer.index = index;
        page.relocate({ fraction, section: { current: index, total: SPREAD_OF_SECTION.length } });
        await page.settleAsync();
    }

    describe('what Flutter is told', () => {
        it('a reflowable book that cannot split its table of contents still opens', async () => {
            page.findActiveView().book = Object.assign(
                new FakeEmptyBook([new FakeBookSection('0')]),
                {
                    toc: [{ label: 'c0', href: '0' }],
                    resolveHref: () => ({ index: 0, anchor: () => 0 as const }),
                },
            );

            await page.graph.flutter.sendMainAsync({});

            expect(page.listSentOf('loadDone')).toEqual([['loadDone']]);
        });

        it('a book with no table of contents is one chapter of its spreads', async () => {
            const renderer = openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            await relocateToAsync(renderer, 2, 0.4);

            expect(findLatestState()).toMatchObject({ chapterCurrentPage: 2, chapterTotalPage: 3 });
        });

        it('the page is its spread\'s place in the chapter the table of contents marks', async () => {
            // Chapters start at sections 0 and 4: spreads 0 and 1, then spread 2.
            const renderer = openAsFixedLayout(undefined, [0, 4]);
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            await relocateToAsync(renderer, 3, 0.4);
            const inFirstChapter = findLatestState();
            await relocateToAsync(renderer, 4, 0.4);
            const inSecondChapter = findLatestState();

            expect([
                [inFirstChapter.chapterCurrentPage, inFirstChapter.chapterTotalPage],
                [inSecondChapter.chapterCurrentPage, inSecondChapter.chapterTotalPage],
            ]).toEqual([[2, 2], [1, 1]]);
        });

        it('the first spread is the start of the book and the others are not', async () => {
            const renderer = openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            await relocateToAsync(renderer, 0, 0);
            const first = findLatestState();
            await relocateToAsync(renderer, 2, 0.4);
            const middle = findLatestState();

            expect([first.atStart, middle.atStart]).toEqual([true, false]);
        });

        it('the last spread is the end of the book, and reads as the whole of it, as foliate reports where its section starts', async () => {
            const renderer = openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            await relocateToAsync(renderer, 4, 0.8);

            expect(findLatestState()).toMatchObject({ atEnd: true, bookFraction: 1 });
        });

        it.each([
            [0, 1 / 3],
            [2, 2 / 3],
            [4, 1],
        ])('section %i reads as the book read to %p, by its spreads and not foliate\'s bytes', async (index, fraction) => {
            const renderer = openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            await relocateToAsync(renderer, index, 0.4);

            expect(findLatestState().bookFraction).toBeCloseTo(fraction);
        });

        it('a spread before the last is not the end of the book', async () => {
            const renderer = openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            await relocateToAsync(renderer, 2, 0.4);

            expect(findLatestState()).toMatchObject({ atEnd: false });
        });

        it.each([
            ['a pair', ['left', 'right', 'left', 'right', 'left'], 2],
            ['a page on its own', ['center', 'center', 'center', 'center', 'center'], 1],
        ])('the column count is the pages the spread lays out: %s', async (_name, sides, columnCount) => {
            const renderer = openAsFixedLayout(sides as string[]);
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            await relocateToAsync(renderer, 0, 0);

            expect(findLatestState()).toMatchObject({ actualColumnCount: columnCount });
        });

        it.each([
            ['the first of a pair', 2, ['epubcfi(/6/6)', 'epubcfi(/6/8)']],
            ['the second of a pair', 3, ['epubcfi(/6/6)', 'epubcfi(/6/8)']],
            ['a page whose pair has a blank side', 4, ['epubcfi(/6/10)']],
        ])('the pages the spread shows are listed in reading order, from %s', async (_name, index, pageCfis) => {
            const renderer = openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            await relocateToAsync(renderer, index as number, 0);

            expect(findLatestState()).toMatchObject({ pageCfis });
        });

        it.each([
            ['too narrow for two pages', 600, false],
            ['wide enough for two pages', 1000, true],
        ])('canSpread follows the container, as a reflowed book\'s: %s', async (_name, width, canSpread) => {
            const renderer = openAsFixedLayout();
            jest.spyOn(page.findActiveView(), 'getBoundingClientRect')
                .mockReturnValue({ width } as DOMRect);
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            await relocateToAsync(renderer, 0, 0);

            expect(findLatestState()).toMatchObject({ canSpread });
        });

        it('canSpread measures the container against the column limit Flutter set', async () => {
            const renderer = openAsFixedLayout();
            jest.spyOn(page.findActiveView(), 'getBoundingClientRect')
                .mockReturnValue({ width: 1000 } as DOMRect);
            page.graph.foliateReaderRepository.setMaxInlineSize(800);
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            await relocateToAsync(renderer, 0, 0);

            expect(findLatestState()).toMatchObject({ canSpread: true });
        });

        it('a book whose renderer is not told apart still reports one page and no end, and lists no page', async () => {
            const view = page.findActiveView();
            view.isFixedLayout = true;
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            page.relocate({ fraction: 0.5 });
            await page.settleAsync();

            expect(findLatestState()).toMatchObject({
                chapterCurrentPage: 1, chapterTotalPage: 1, atStart: false, atEnd: false, pageCfis: [],
            });
        });
    });

    it.each([
        { direction: 'left to right', indexes: [3, 4] },
        { direction: 'right to left', indexes: [4, 3] },
    ])('a pair near the one in view is told of by its first page, in a book read $direction too', async ({ indexes }) => {
        openAsFixedLayout(undefined, [0, 2]);
        await page.graph.flutter.sendMainAsync({});
        const view = page.findActiveView();
        view.renderer!.getContents.mockReturnValue(indexes.map((index) => ({ index })));
        jest.spyOn(page.graph.foliatePreloadDataSource, 'raisePreloadedPageAsync').mockResolvedValue(undefined);
        jest.spyOn(page.graph.foliatePreloadDataSource, 'raisedView', 'get').mockReturnValue(view as never);

        const preloadedPage = await page.graph.foliateReaderRepository.showPreloadedPageAsync(-1);

        expect(preloadedPage?.cfi).toBe('epubcfi(/6/8)');
    });

    it('a page near the one in view is told of by its section and its spread\'s place in the chapter', async () => {
        // Chapters start at sections 0 and 2: spread 0, then spreads 1 and 2.
        openAsFixedLayout(undefined, [0, 2]);
        await page.graph.flutter.sendMainAsync({});
        const view = page.findActiveView();
        view.renderer!.getContents.mockReturnValue([{ index: 4 }]);
        jest.spyOn(page.graph.foliatePreloadDataSource, 'raisePreloadedPageAsync').mockResolvedValue(undefined);
        jest.spyOn(page.graph.foliatePreloadDataSource, 'raisedView', 'get').mockReturnValue(view as never);

        const preloadedPage = await page.graph.foliateReaderRepository.showPreloadedPageAsync(1);

        expect(preloadedPage).toEqual({ view, cfi: 'epubcfi(/6/10)', chapterCurrentPage: 2 });
    });

    describe('what foliate is not asked', () => {
        it('[S8] both neighbouring spreads are preloaded on a relocate, as a reflowable book\'s are', async () => {
            const renderer = openAsFixedLayout();
            const preloadNext = jest.spyOn(FoliatePreloadDataSource.prototype, 'startPreloadNextAsync');
            const preloadPrev = jest.spyOn(FoliatePreloadDataSource.prototype, 'startPreloadPrevAsync');
            await page.graph.flutter.sendMainAsync({});

            await relocateToAsync(renderer, 2, 0.4);

            expect([preloadNext, preloadPrev].map((spy) => spy.mock.calls.length > 0)).toEqual([true, true]);
        });

        it('a reflowable book preloads on the same relocate, so the spies above would have seen it', async () => {
            const preloadNext = jest.spyOn(FoliatePreloadDataSource.prototype, 'startPreloadNextAsync');
            await page.graph.flutter.sendMainAsync({});

            page.relocate({ fraction: 0.4, section: { current: 2, total: 5 } });
            await page.settleAsync();

            expect(preloadNext).toHaveBeenCalled();
        });

        it.each([
            ['setMaxColumnCount', 'max-column-count', (): void => page.graph.foliateReaderRepository.setMaxColumnCount(2)],
            ['setMaxInlineSize', 'max-inline-size', (): void => page.graph.foliateReaderRepository.setMaxInlineSize(640)],
        ])('%s writes no %s attribute on the renderer and starts no layout timer', async (_name, attribute, set) => {
            const renderer = openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            renderer.setAttribute.mockClear();

            set();
            await jest.advanceTimersByTimeAsync(1000);

            expect(renderer.setAttribute.mock.calls.filter((call: unknown[]) => call[0] === attribute)).toEqual([]);
            expect(page.listSentOf('layoutSettled')).toHaveLength(0);
        });

        it('the settings and the stylesheet cached before the book opened are not applied to its renderer either', async () => {
            page.graph.foliateReaderRepository.setMaxColumnCount(2);
            page.graph.foliateReaderRepository.setMaxInlineSize(640);
            const renderer = openAsFixedLayout();

            await page.graph.flutter.sendMainAsync({});

            expect(renderer.setAttribute).not.toHaveBeenCalled();
            expect(renderer.setStyles).not.toHaveBeenCalled();
        });

        it('the writing mode is never read from a section', async () => {
            openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();
            const doc = page.createSectionDocument();
            doc.defaultView!.getComputedStyle = jest.fn().mockReturnValue({
                writingMode: 'vertical-rl', backgroundImage: 'none', getPropertyValue: () => '',
            });

            page.loadSectionInView(doc, 0);

            expect(page.listSentOf('setWritingMode')).toHaveLength(0);
        });

        it('a vertical section of a reflowable book reports its writing mode, as the control of the case above', async () => {
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();
            const doc = page.createSectionDocument();
            doc.defaultView!.getComputedStyle = jest.fn().mockReturnValue({
                writingMode: 'vertical-rl', backgroundImage: 'none', getPropertyValue: () => '',
            });

            page.loadSectionInView(doc, 0);

            expect(page.listSentOf('setWritingMode')).toHaveLength(1);
        });

        it('no column is stale after a relocate: the columns are not re-laid out', async () => {
            const renderer = openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            const recolumnize = jest.spyOn(page.graph.foliateStaleColumnizeDataSource, 'recolumnizeActiveIfStale');

            await relocateToAsync(renderer, 2, 0.4);

            expect(recolumnize).not.toHaveBeenCalled();
        });

        it('the columns of a reflowable book are checked on a relocate, as the control of the case above', async () => {
            await page.graph.flutter.sendMainAsync({});
            const recolumnize = jest.spyOn(page.graph.foliateStaleColumnizeDataSource, 'recolumnizeActiveIfStale');

            page.relocate({ section: { current: 2, total: 5 } });
            await page.settleAsync();

            expect(recolumnize).toHaveBeenCalled();
        });

        it('[S8] a page turn with no neighbour preloaded is left to FixedLayout, as the old fallback', async () => {
            const renderer = openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            // The neighbour's preload never finishes, so there is nothing to swap in.
            page.views[2].open.mockImplementationOnce(() => new Promise<void>(() => undefined));
            await relocateToAsync(renderer, 0, 0);
            const log = jest.spyOn(console, 'log');
            log.mockClear();

            await page.graph.flutter.sendNextPageAsync();

            const swaps = log.mock.calls.filter((call: unknown[]) => call[0] === '[Preload]');
            expect(swaps).toEqual([]);
            expect(page.findActiveView().next).toHaveBeenCalledTimes(1);
        });

        it('a page turn of a reflowable book at the edge of its section tries a swap, as the control of the case above', async () => {
            await page.graph.flutter.sendMainAsync({});
            // The last of the two text pages the paginator's four count.
            Object.assign(page.renderer, { page: 3 });
            page.relocate({ section: { current: 0, total: 5 } });
            await page.settleAsync();
            const log = jest.spyOn(console, 'log');
            log.mockClear();

            await page.graph.flutter.sendNextPageAsync();

            expect(log.mock.calls.some((call: unknown[]) => call[0] === '[Preload]')).toBe(true);
        });

        it('the pages are watched where they sit: no #container is looked for, which a spread has none', async () => {
            openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

            page.findActiveView().dispatchEvent(new CustomEvent('load', {
                detail: { doc: page.createSectionDocument(), index: 0 },
            }));

            expect(consoleError).not.toHaveBeenCalled();
        });

        it('a reflowable book without #container reports it, as the control of the case above', async () => {
            await page.graph.flutter.sendMainAsync({});
            page.findActiveView().book = new FakeEmptyBook([new FakeBookSection('a.xhtml')]);
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

            page.findActiveView().dispatchEvent(new CustomEvent('load', {
                detail: { doc: page.createSectionDocument(), index: 0 },
            }));

            expect(consoleError).toHaveBeenCalled();
        });

        it('the start page is not realigned after the restore, which a spread has no column to', async () => {
            const renderer = openAsFixedLayout();
            renderer.atStart = true;

            await page.graph.flutter.sendMainAsync({});

            expect(renderer.scrollToAnchor).not.toHaveBeenCalled();
        });
    });

    describe('a section document as it loads', () => {
        it('has the listeners of a reflowable book, an image tap, a selection and a lookup, but takes no text style', async () => {
            openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            const listeners = [
                jest.spyOn(ImageTapService.prototype, 'attachToDoc'),
                jest.spyOn(HighlightService.prototype, 'attachSelectionListener'),
                jest.spyOn(LookupService.prototype, 'attachTapListener'),
            ];
            const doc = page.createSectionDocument();

            page.loadSectionInView(doc, 0);

            expect(listeners.map((spy) => spy.mock.calls.length)).toEqual([1, 1, 1]);
            expect(doc.documentElement.style.getPropertyValue('--reader-font-size')).toBe('');
        });

        it('has every listener of a reflowable book attached when the book is one', async () => {
            await page.graph.flutter.sendMainAsync({});
            const others = [
                jest.spyOn(ImageTapService.prototype, 'attachToDoc'),
                jest.spyOn(HighlightService.prototype, 'attachSelectionListener'),
                jest.spyOn(LookupService.prototype, 'attachTapListener'),
                jest.spyOn(TextStyleService.prototype, 'applyStyleOnLoad'),
                jest.spyOn(ReadingAidService.prototype, 'applySpacingOnLoad'),
            ];

            page.loadSectionInView(page.createSectionDocument(), 0);

            expect(others.map((spy) => spy.mock.calls.length)).toEqual([1, 1, 1, 1, 1]);
        });

        it('attaches the highlight and the footnote to the view in viewport, and tells the script of the book', async () => {
            openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            const attached = [
                jest.spyOn(HighlightService.prototype, 'attachToView'),
                jest.spyOn(FootnoteService.prototype, 'attachToView'),
                jest.spyOn(ReadingAidService.prototype, 'reportBookScript'),
            ];

            page.loadSectionInView(page.createSectionDocument(), 0);

            expect(attached.map((spy) => spy.mock.calls.length)).toEqual([1, 1, 1]);
        });

        it('has the highlight, footnote and reading aid attached to a reflowable book\'s view', async () => {
            await page.graph.flutter.sendMainAsync({});
            const spies = [
                jest.spyOn(HighlightService.prototype, 'attachToView'),
                jest.spyOn(FootnoteService.prototype, 'attachToView'),
                jest.spyOn(ReadingAidService.prototype, 'reportBookScript'),
                jest.spyOn(ReadingAidService.prototype, 'annotateActive'),
            ];

            page.loadSectionInView(page.createSectionDocument(), 0);

            expect(spies.map((spy) => spy.mock.calls.length)).toEqual([1, 1, 1, 1]);
        });

        /** A page that draws a picture with `preserveAspectRatio="none"`. */
        function buildStretchedPictureDocument(): Document {
            const doc = page.createSectionDocument();
            doc.body.innerHTML = '<svg viewBox="0 0 10 10" preserveAspectRatio="none"></svg>';
            return doc;
        }

        it('keeps the aspect ratio the author drew a page with: none is the author\'s here', async () => {
            openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            const doc = buildStretchedPictureDocument();

            page.loadSectionInView(doc, 0);

            expect(doc.querySelector('svg')!.getAttribute('preserveAspectRatio')).toBe('none');
        });

        it('has a reflowable book\'s SVG kept in proportion, as the control of the case above', async () => {
            await page.graph.flutter.sendMainAsync({});
            const doc = buildStretchedPictureDocument();

            page.loadSectionInView(doc, 0);

            expect(doc.querySelector('svg')!.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
        });

        /** A page that is a bare image, as the browser writes one, with its own viewport meta. */
        function buildImageDocument(): Document {
            const doc = page.createSectionDocument();
            doc.head.innerHTML = '<meta name="viewport" content="width=device-width, minimum-scale=0.1">';
            Object.defineProperty(doc, 'contentType', { value: 'image/jpeg' });
            return doc;
        }

        it('takes the browser\'s viewport meta out of a bare image page before foliate reads its size', async () => {
            openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            const doc = buildImageDocument();

            page.loadSectionInView(doc, 0);

            expect(doc.querySelector('meta[name="viewport"]')).toBeNull();
        });

        it('leaves a reflowable book\'s image document as it is, as the control of the case above', async () => {
            await page.graph.flutter.sendMainAsync({});
            const doc = buildImageDocument();

            page.loadSectionInView(doc, 0);

            expect(doc.querySelector('meta[name="viewport"]')).not.toBeNull();
        });

        it('has a fixed-layout page watched for an svg drawn in the wrong shape when it loads', async () => {
            const watch = jest.spyOn(FoliateFixedLayoutDataSource.prototype, 'watchFullPageSvg');
            openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            const doc = page.createSectionDocument();

            page.loadSectionInView(doc, 0);

            expect(watch).toHaveBeenCalledTimes(1);
            expect(watch).toHaveBeenCalledWith(doc);
        });

        it('watches no reflowable page for it, as the control of the case above', async () => {
            const watch = jest.spyOn(FoliateFixedLayoutDataSource.prototype, 'watchFullPageSvg');
            await page.graph.flutter.sendMainAsync({});

            page.loadSectionInView(page.createSectionDocument(), 0);

            expect(watch).not.toHaveBeenCalled();
        });

        it('has the pressed link\'s stylesheet added once, though its load is replayed', async () => {
            openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            const doc = page.createSectionDocument();

            page.loadSectionInView(doc, 0);
            page.loadSectionInView(doc, 0);

            expect(Array.from(doc.querySelectorAll('style'), (style) => style.textContent))
                .toEqual([loadBookLinkCss()]);
        });

        it('adds no style element to a reflowed page, loaded once or replayed', async () => {
            await page.graph.flutter.sendMainAsync({});
            const doc = page.createSectionDocument();

            page.loadSectionInView(doc, 0);
            page.loadSectionInView(doc, 0);

            expect(doc.querySelector('style')).toBeNull();
        });

        it('still reports a section whose load was refused', async () => {
            openAsFixedLayout();
            page.findChapterLoadFailure.mockReturnValue('a.xhtml');
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            page.loadSectionInView(page.createSectionDocument(), 0);

            expect(page.listSentRoutes()).toContain('chapterLoadFailed');
        });
    });

    describe('the features that stand down', () => {
        it('the font size, line height and colour write no variable on a loaded document', async () => {
            openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            const doc = page.createSectionDocument();
            page.findActiveView().renderer!.getContents.mockReturnValue([{ doc, index: 0 }]);

            page.graph.flutter.sendSetFontSize(24);
            page.graph.flutter.sendSetLineHeightScale(2);
            page.graph.flutter.sendSetFontColor('#ff0000');

            expect(doc.documentElement.getAttribute('style')).toBeNull();
        });

        it('a new font size starts no layout settle: no layout is changed', async () => {
            openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            page.graph.flutter.sendSetFontSize(24);
            await jest.advanceTimersByTimeAsync(1000);

            expect(page.listSentOf('layoutSettled')).toHaveLength(0);
        });

        it('a new font size of a reflowable book settles its layout, as the control of the case above', async () => {
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            page.graph.flutter.sendSetFontSize(24);
            await jest.advanceTimersByTimeAsync(1000);

            expect(page.listSentOf('layoutSettled')).toHaveLength(1);
        });

        it('the justify setting of a reflowable book settles its layout, as the control of the case below', async () => {
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            page.graph.flutter.sendSetJustified(true);
            await jest.advanceTimersByTimeAsync(1000);

            expect(page.listSentOf('layoutSettled')).toHaveLength(1);
        });

        it('the justify setting starts no layout settle', async () => {
            openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            page.graph.flutter.sendSetJustified(true);
            await jest.advanceTimersByTimeAsync(1000);

            expect(page.listSentOf('layoutSettled')).toHaveLength(0);
        });

        /** The search service, which the reader's graph does not hold: it registers its routes when built. */
        function buildSearchService(): SearchService {
            return new SearchService(
                new SearchHostRepositoryImpl(page.graph.flutterChannelDataSource),
                page.graph.foliateReaderRepository,
                buildTextMarkColorRepository(),
            );
        }

        it('a search result is looked up to draw it, on the overlayer its page has', async () => {
            openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            buildSearchService();
            const { resolveNavigation } = page.findActiveView();
            resolveNavigation.mockClear();

            page.graph.flutterChannelDataSource.receive('setCurrentSearchResult', 'epubcfi(/6/4!/4)');
            await page.settleAsync();

            expect(resolveNavigation).toHaveBeenCalled();
        });

        describe('the reading aid', () => {
            const ENABLE_READING_AID = {
                enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese', toneSandhi: true,
            };

            /** The root classes the aid reserves its room with. */
            function listRootClasses(doc: Document): string[] {
                return Array.from(doc.documentElement.classList)
                    .filter((name) => name.startsWith('reader-reading-aid'));
            }

            it('reserves no room on a loaded page when turned on', async () => {
                const renderer = openAsFixedLayout();
                await page.graph.flutter.sendMainAsync({});
                const doc = page.createSectionDocument();
                renderer.getContents.mockReturnValue([{ doc, index: 0 }]);

                page.graph.flutterChannelDataSource.receive('setReadingAid', ENABLE_READING_AID);

                expect(listRootClasses(doc)).toEqual([]);
            });

            it('reserves room on a loaded page of a reflowable book, as the control of the case above', async () => {
                await page.graph.flutter.sendMainAsync({});
                const doc = page.createSectionDocument();
                page.renderer.getContents.mockReturnValue([{ doc, index: 0 }]);

                page.graph.flutterChannelDataSource.receive('setReadingAid', ENABLE_READING_AID);

                expect(listRootClasses(doc)).not.toEqual([]);
            });
        });
    });

    describe('read-aloud', () => {
        /** A request for sentences of section 0, which the book's section ids name by their position. */
        const SENTENCES_REQUEST = { requestId: 'r1', sectionHref: '0', cfi: null, count: 3 };

        /** The renderer shows section 0 as a page with no text. */
        function showBlankPageOfSectionZero(renderer: FakeFixedLayoutRenderer): void {
            const doc = page.createSectionDocument();
            // foliate's documents are browser documents with a font set whose `ready` settles, which the read-text judge awaits.
            Object.defineProperty(doc, 'fonts', { value: { ready: Promise.resolve() }, configurable: true });
            // foliate's `View.getCFI(index, range?)` answers the section's CFI when no range is given.
            Object.assign(page.findActiveView(), { getCFI: (index: number) => buildSectionCfi(index) });
            renderer.getContents.mockReturnValue([{ doc, index: 0 }]);
        }

        it('[S3] answers a request for the sentences of a page with no text as an empty window, not as failed', async () => {
            const renderer = openAsFixedLayout();
            showBlankPageOfSectionZero(renderer);
            await page.graph.flutter.sendMainAsync({});
            page.sent.mockClear();

            page.graph.flutterChannelDataSource.receive('readAloudSentences', SENTENCES_REQUEST);
            await page.settleAsync();

            expect(page.listSentOf('readAloudSentencesFailed')).toEqual([]);
            expect(page.listSentOf('readAloudSentences')).toHaveLength(1);
        });

        it('[S1] lays no section out to read the page in view', async () => {
            const renderer = openAsFixedLayout();
            showBlankPageOfSectionZero(renderer);
            await page.graph.flutter.sendMainAsync({});
            const viewsBefore = page.views.length;

            page.graph.flutterChannelDataSource.receive('readAloudSentences', SENTENCES_REQUEST);
            await page.settleAsync();

            expect(page.views).toHaveLength(viewsBefore);
        });

        it('[S1] resolves the position of a highlight and of a followed sentence, as a reflowable book\'s', async () => {
            openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            const resolveCFI = jest.fn(() => { throw new Error('unreadable'); });
            Object.assign(page.findActiveView(), { resolveCFI });

            page.graph.flutterChannelDataSource.receive('readAloudHighlight', {
                startCfi: 'epubcfi(/6/4!/4/2/1:0)', endCfi: 'epubcfi(/6/4!/4/2/1:5)',
            });
            await page.settleAsync();
            const afterHighlight = resolveCFI.mock.calls.length;
            page.graph.flutterChannelDataSource.receive('narrationFollowCfi', { cfi: 'epubcfi(/6/4!/4/2/1:0)' });
            await page.settleAsync();

            expect([afterHighlight > 0, resolveCFI.mock.calls.length > afterHighlight]).toEqual([true, true]);
        });

        it('resolves the position of a highlight in a reflowable book, as the control of the case above', async () => {
            await page.graph.flutter.sendMainAsync({});
            const resolveCFI = jest.fn(() => { throw new Error('unreadable'); });
            Object.assign(page.findActiveView(), { resolveCFI });

            page.graph.flutterChannelDataSource.receive('readAloudHighlight', {
                startCfi: 'epubcfi(/6/4!/4/2/1:0)', endCfi: 'epubcfi(/6/4!/4/2/1:5)',
            });
            await page.settleAsync();

            expect(resolveCFI).toHaveBeenCalled();
        });
    });
});
