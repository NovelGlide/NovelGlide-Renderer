jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { FoliateSlotStateEnum } from '@src/core/foliate/domain/entities/FoliateSlotStateEnum';
import { ReaderPage } from '../../../../support/ReaderPage';
import { FakeFoliateRenderer } from '../../../../support/FakeFoliateViewElement';
import {
    createFakeFixedLayoutView,
    FakeFixedLayoutBook,
    FakeFixedLayoutSection,
    PageDirectionEnum,
    type FakeFixedLayoutView,
} from '../../../../support/FakeFixedLayoutView';
import { readNextSlotState } from '../../../../support/SlotStates';

/**
 * A book that lays some files out as pages and others as text: each file is
 * shown by the renderer its own layout calls for, a move across the two opens
 * the file afresh in a new view, the page direction is decided once for the
 * whole book, and setState says which kind of file is in view.
 *
 * Every view is a stand-in that opens a book as foliate's `View.open` does:
 * a fixed-layout renderer when the book's `rendition.layout` is
 * `pre-paginated`, a paginator otherwise.
 *
 * Techniques: state transition (a reflowed file, then a fixed-layout one, then
 * back), decision table (the book's direction over the writing mode of its
 * first reflowed file), equivalence partitioning (a mixed book, a book of
 * one layout).
 */
/** What a test book has beyond its files: landmarks, hrefs foliate cannot resolve, files out of the reading order. */
interface BookTraits {
    landmarks?: Array<{ type: string[]; href: string }>;
    unresolved?: string[];
    nonLinear?: number[];
}

describe('a book that mixes fixed-layout and reflowed files', () => {
    const page = new ReaderPage(createMixedLayoutView);
    /** Text, two pages, text, text: the pages pair as [1 2]. */
    const LAYOUTS = ['reflowable', 'pre-paginated', 'pre-paginated', 'reflowable', 'reflowable'];
    const FONT_COLOR = 'rgb(10, 20, 30)';
    /** The document a paginator shows for each section it goes to; none for a section not named. */
    let sectionDocs = new Map<number, Document>();

    /** The errors a listener threw while a test ran, which the page would report. */
    const uncaught: unknown[] = [];

    function collectUncaught(event: ErrorEvent): void {
        uncaught.push(event.error);
        event.preventDefault();
    }

    beforeEach(() => {
        sectionDocs = new Map();
        uncaught.length = 0;
        window.addEventListener('error', collectUncaught);
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        window.removeEventListener('error', collectUncaught);
        page.tearDown();
    });

    /**
     * A stand-in view that opens a book as foliate's does: by the book's
     * `rendition.layout`, a fixed-layout renderer or a paginator of its own.
     */
    function createMixedLayoutView(createElement: (tag: string) => HTMLElement): FakeFixedLayoutView {
        const view = createFakeFixedLayoutView(createElement);
        // foliate's view holds no book until it opens one.
        view.book = undefined as never;
        const openFixedLayoutAsync = view.open.getMockImplementation()!;
        view.open.mockImplementation(async (book: FakeFixedLayoutBook) => {
            view.isFixedLayout = book.rendition.layout === 'pre-paginated';
            if (view.isFixedLayout) {
                await openFixedLayoutAsync(book);
                return;
            }
            view.book = book as never;
            const renderer = Object.assign(new FakeFoliateRenderer(), {
                render: jest.fn(),
                shadowRoot: createScrollContainerRoot(),
            });
            renderer.goTo.mockImplementation(async (target: { index: number; anchor?: unknown }) => {
                const doc = sectionDocs.get(target.index);
                renderer.getContents.mockReturnValue(doc === undefined ? [] : [{ index: target.index, doc }]);
                if (doc !== undefined) {
                    view.dispatchEvent(new CustomEvent('load', { detail: { doc, index: target.index } }));
                    // As the paginator does once the file is laid out.
                    if (typeof target.anchor === 'function') {
                        target.anchor(doc);
                    }
                }
            });
            view.renderer = renderer as never;
            view.prev.mockResolvedValue(undefined);
            view.next.mockResolvedValue(undefined);
            view.goTo.mockResolvedValue(undefined as never);
        });
        return view;
    }

    /** A paginator's shadow root: its scrolling `#container`, whose scroll offsets a test sets. */
    function createScrollContainerRoot(): ShadowRoot {
        const root = document.createElement('div').attachShadow({ mode: 'open' });
        const container = document.createElement('div');
        container.id = 'container';
        Object.defineProperty(container, 'scrollLeft', { value: 0, writable: true });
        Object.defineProperty(container, 'scrollTop', { value: 0, writable: true });
        // Room for a page, without which a turn waits.
        container.getBoundingClientRect = () => new DOMRect(0, 0, 400, 800);
        root.appendChild(container);
        return root;
    }

    /**
     * A book of [layouts] read [dir], as the entry loader builds one per view:
     * a new object each time. [book] adds to it: its landmarks, how it
     * resolves an href, which sections are out of the reading order.
     */
    function buildBook(layouts: string[], dir: string, book: BookTraits = {}): FakeFixedLayoutBook {
        const sections = layouts.map((layout, index) => Object.assign(
            new FakeFixedLayoutSection(String(index)),
            // Every file the same size: a fraction of the book lands in the file that share of the way in.
            { layout, linear: book.nonLinear?.includes(index) ? 'no' : undefined, size: 1000 },
        ));
        const fakeBook = new FakeFixedLayoutBook(sections, dir as PageDirectionEnum);
        Object.assign(fakeBook.rendition, { layout: 'reflowable' });
        return Object.assign(fakeBook, {
            landmarks: book.landmarks,
            resolveHref: (href: string) => (book.unresolved?.includes(href)
                ? null
                : { index: Number(href), anchor: () => 0 as const }),
        });
    }

    /** Opens a book of [layouts] read [dir] at its text start, in a container with room for a pair. */
    async function openAsync(layouts: string[] = LAYOUTS, dir = 'ltr', book: BookTraits = {}): Promise<void> {
        page.openBookAsync.mockImplementation(async () => buildBook(layouts, dir, book));
        await page.graph.flutter.sendMainAsync({});
        await settleRoundsAsync();
    }

    /** Lets the preloads and page moves the last step started run to their end. */
    async function settleRoundsAsync(): Promise<void> {
        for (let round = 0; round < 20; round++) {
            await page.settleAsync();
        }
    }

    /** The view in viewport now. */
    function findViewInViewport(): FakeFixedLayoutView {
        return page.views.find((view) => view.getAttribute('data-slot') === 'active' && view.isConnected) as FakeFixedLayoutView;
    }

    /** The payload of the latest `setState` sent. */
    function findLatestState(): Record<string, unknown> {
        return page.listSentOf('setState').pop()![1] as Record<string, unknown>;
    }

    /** foliate reports [view]'s position on section [index], as its `relocate` does. */
    async function relocateAsync(view: FakeFixedLayoutView, index: number): Promise<void> {
        view.dispatchEvent(new CustomEvent('relocate', {
            detail: { cfi: `epubcfi(/6/${(index + 1) * 2})`, fraction: 0.4, section: { current: index, total: LAYOUTS.length } },
        }));
        await settleRoundsAsync();
    }

    describe('which renderer shows a file', () => {
        it('opens the book at its first file, a reflowed one, with the paginator', async () => {
            await openAsync();

            expect(findViewInViewport().isFixedLayout).toBe(false);
        });

        it('opens a fixed-layout file a jump goes to in a new view, laid out as pages', async () => {
            await openAsync();
            const textView = findViewInViewport();

            await page.graph.flutter.sendGotoAsync('1');
            await settleRoundsAsync();

            const view = findViewInViewport();
            expect([view === textView, view.isFixedLayout, view.findLayout().index]).toEqual([false, true, 1]);
        });

        it('opens the reflowed file after the pages in a new view again, with the paginator', async () => {
            await openAsync();
            await page.graph.flutter.sendGotoAsync('1');
            await settleRoundsAsync();
            const pagesView = findViewInViewport();

            await page.graph.flutter.sendGotoAsync('3');
            await settleRoundsAsync();

            const view = findViewInViewport();
            expect([view === pagesView, view.isFixedLayout]).toEqual([false, false]);
            expect(view.renderer!.goTo).toHaveBeenLastCalledWith(expect.objectContaining({ index: 3 }));
        });

        it('moves within one layout in place, as foliate does', async () => {
            await openAsync();
            const textView = findViewInViewport();

            await page.graph.flutter.sendGotoAsync('4');
            await settleRoundsAsync();

            expect(findViewInViewport()).toBe(textView);
        });
    });

    describe('what setState says', () => {
        it('says a reflowed file is in view', async () => {
            await openAsync();

            await relocateAsync(findViewInViewport(), 0);

            expect(findLatestState()).toEqual(expect.objectContaining({ isFixedLayout: false, isRtl: false }));
        });

        it('says a fixed-layout file is in view, and lists its pages', async () => {
            await openAsync();
            await page.graph.flutter.sendGotoAsync('1');
            await settleRoundsAsync();

            await relocateAsync(findViewInViewport(), 1);

            expect(findLatestState()).toEqual(expect.objectContaining({ isFixedLayout: true, isRtl: false }));
        });
    });

    describe('the page direction', () => {
        it('is the book\'s own when its package document gives one', async () => {
            await openAsync(LAYOUTS, 'rtl');

            await relocateAsync(findViewInViewport(), 0);

            expect([page.graph.foliateReaderRepository.isRightToLeft, findLatestState().isRtl]).toEqual([true, true]);
        });

        it('stays the one decided at open on a fixed-layout file', async () => {
            await openAsync(LAYOUTS, 'rtl');

            await page.graph.flutter.sendGotoAsync('1');
            await settleRoundsAsync();

            expect([page.graph.foliateReaderRepository.isRightToLeft, findViewInViewport().book.dir]).toEqual([true, 'rtl']);
        });
    });

    describe('which document is laid out as pages', () => {
        it('tells a document of a fixed-layout file from one of a reflowed file, whatever view holds it', async () => {
            await openAsync();
            const pageDoc = document.implementation.createHTMLDocument('');
            const textDoc = document.implementation.createHTMLDocument('');

            findViewInViewport().dispatchEvent(new CustomEvent('load', { detail: { doc: pageDoc, index: 1 } }));
            findViewInViewport().dispatchEvent(new CustomEvent('load', { detail: { doc: textDoc, index: 0 } }));

            expect([
                page.graph.foliateReaderRepository.isFixedLayoutDocument(pageDoc),
                page.graph.foliateReaderRepository.isFixedLayoutDocument(textDoc),
            ]).toEqual([true, false]);
        });

        it('reads a document no load reported by the view in viewport', async () => {
            await openAsync();

            expect(page.graph.foliateReaderRepository.isFixedLayoutDocument(document)).toBe(false);
        });
    });

    describe('a book of one layout', () => {
        it('keeps the view in viewport and moves in place to any file', async () => {
            await openAsync(['reflowable', 'reflowable', 'reflowable']);
            const textView = findViewInViewport();

            await page.graph.flutter.sendGotoAsync('2');
            await settleRoundsAsync();

            expect(findViewInViewport()).toBe(textView);
        });
    });
    /** A section document whose body is styled [style], for a paginator to show. */
    function createStyledDocument(style: string): Document {
        const doc = page.createSectionDocument();
        doc.body.setAttribute('style', style);
        return doc;
    }

    /**
     * Whether the opened book turns right to left, whether the reader went
     * on to show its start (foliate's `init`), and the errors a listener threw.
     */
    function readOpening(): [boolean, boolean, unknown[]] {
        return [
            page.graph.foliateReaderRepository.isRightToLeft,
            findViewInViewport().init.mock.calls.length > 0,
            [...uncaught],
        ];
    }

    describe('the page direction of a book that names none', () => {
        it.each([
            ['vertical-rl text', 'writing-mode: vertical-rl', true],
            ['right-to-left lines', 'direction: rtl', true],
            ['horizontal left-to-right text', 'writing-mode: horizontal-tb', false],
        ])('follows its first reflowed file: %s', async (_label, style, isRightToLeft) => {
            sectionDocs.set(0, createStyledDocument(style));

            await openAsync(LAYOUTS, '');

            expect(readOpening()).toEqual([isRightToLeft, true, []]);
        });

        it('reads left to right when its first reflowed file cannot be reached', async () => {
            sectionDocs.set(0, createStyledDocument('writing-mode: vertical-rl'));
            page.hasUnreachableSection.mockImplementation((_book, name) => name === '0');

            await openAsync(LAYOUTS, '');

            expect(readOpening()).toEqual([false, true, []]);
        });

        it('does not open when that file fails in another way', async () => {
            sectionDocs.set(0, createStyledDocument('writing-mode: vertical-rl'));
            jest.spyOn(console, 'error').mockImplementation(() => undefined);
            page.hasUnreachableSection.mockImplementation(() => {
                throw new Error('broken');
            });

            await openAsync(LAYOUTS, '');

            expect(findViewInViewport().init).not.toHaveBeenCalled();
        });

        it('skips a file out of the reading order', async () => {
            sectionDocs.set(0, createStyledDocument('writing-mode: vertical-rl'));
            sectionDocs.set(3, createStyledDocument('writing-mode: horizontal-tb'));

            await openAsync(LAYOUTS, '', { nonLinear: [0] });

            expect(readOpening()).toEqual([false, true, []]);
        });

        it('reads left to right when the file shows no document, or one with no window or no body', async () => {
            const noWindow = document.implementation.createHTMLDocument('');
            const noBody = createStyledDocument('writing-mode: vertical-rl');
            noBody.documentElement.removeChild(noBody.body);
            const results: unknown[] = [];
            for (const doc of [null, noWindow, noBody]) {
                sectionDocs = doc === null ? new Map() : new Map([[0, doc]]);
                await openAsync(LAYOUTS, '');
                results.push(readOpening());
                page.tearDown();
                page.setUp();
            }

            expect(results).toEqual(Array(3).fill([false, true, []]));
        });

        it('reads left to right, laying no file out, when every reflowed file is out of the reading order', async () => {
            sectionDocs.set(0, createStyledDocument('writing-mode: vertical-rl'));

            await openAsync(['reflowable', 'pre-paginated'], '', { nonLinear: [0] });

            expect([
                page.graph.foliateReaderRepository.isRightToLeft,
                page.views.some((view) => view.getAttribute('data-slot') === 'temporary'),
            ]).toEqual([false, false]);
        });

        it('is never asked of the text when the package document says left to right', async () => {
            sectionDocs.set(0, createStyledDocument('writing-mode: vertical-rl'));

            await openAsync(LAYOUTS, 'ltr');
            findViewInViewport().dispatchEvent(new CustomEvent('load', { detail: { doc: sectionDocs.get(0), index: 0 } }));

            expect(page.graph.foliateReaderRepository.isRightToLeft).toBe(false);
        });
    });

    describe('where the book opens', () => {
        it.each([
            ['the bodymatter landmark', { landmarks: [{ type: ['bodymatter'], href: '1' }] }, true],
            ['a text landmark', { landmarks: [{ type: ['text'], href: '1' }] }, true],
            ['no landmark of the text: the first file', { landmarks: [{ type: ['toc'], href: '1' }] }, false],
            ['a landmark foliate cannot resolve: the first file', { landmarks: [{ type: ['bodymatter'], href: '1' }], unresolved: ['1'] }, false],
            ['no landmarks, the first file out of the reading order: the next', { nonLinear: [0] }, true],
        ])('at %s', async (_label, traits, isFixedLayout) => {
            await openAsync(LAYOUTS, 'ltr', traits as BookTraits);

            expect([findViewInViewport().isFixedLayout, findViewInViewport().init.mock.calls])
                .toEqual([isFixedLayout, [[{ showTextStart: true }]]]);
        });

        it('at the first file when every file is out of the reading order', async () => {
            await openAsync(['reflowable', 'pre-paginated'], 'ltr', { nonLinear: [0, 1] });

            expect(findViewInViewport().isFixedLayout).toBe(false);
        });
    });

    describe('a turn across the edge of a file', () => {
        /** Stands the paginator in view on the last page of section [index]. */
        async function standOnLastPageAsync(index: number): Promise<void> {
            const renderer = findViewInViewport().renderer as unknown as FakeFoliateRenderer;
            renderer.pages = 4;
            renderer.page = 2;
            await relocateAsync(findViewInViewport(), index);
            page.graph.foliatePreloadDataSource.discardNeighbourSlots();
        }

        it('from text onto pages no slot holds opens the pages in a new view', async () => {
            await openAsync();
            await standOnLastPageAsync(0);
            const textView = findViewInViewport();

            await page.graph.flutter.sendNextPageAsync();
            await settleRoundsAsync();

            const view = findViewInViewport();
            expect([view === textView, view.isFixedLayout, view.findLayout().index, textView.next.mock.calls.length])
                .toEqual([false, true, 1, 0]);
        });

        it.each([
            ['a turn', () => page.graph.flutter.sendNextPageAsync()],
            ['a jump', () => page.graph.flutter.sendGotoAsync('1')],
        ])('onto pages that cannot be reached lands on them blank, and says so: %s', async (_label, moveAsync) => {
            page.hasUnreachableSection.mockImplementation((_book, name) => name === '1');
            page.findChapterLoadFailure.mockImplementation((_book, name) => (name === '1' ? 'unreadable' : null));
            await openAsync();
            await standOnLastPageAsync(0);

            await moveAsync();
            await settleRoundsAsync();

            const view = findViewInViewport();
            expect([view.isFixedLayout, view.isFixedLayout && view.findLayout().index]).toEqual([true, 1]);
            expect(page.listSentOf('chapterLoadFailed')).toEqual([
                ['chapterLoadFailed', expect.objectContaining({ cause: 'unreadable' })],
            ]);
        });

        it('from the last page onto text no slot holds opens the text in a new view, on its first page', async () => {
            await openAsync();
            await page.graph.flutter.sendGotoAsync('2');
            await settleRoundsAsync();
            await relocateAsync(findViewInViewport(), 2);
            page.graph.foliatePreloadDataSource.discardNeighbourSlots();

            await page.graph.flutter.sendNextPageAsync();
            await settleRoundsAsync();

            const view = findViewInViewport();
            expect(view.isFixedLayout).toBe(false);
            const target = (view.renderer!.goTo as jest.Mock).mock.calls.at(-1)[0];
            expect([target.index, target.anchor]).toEqual([3, 0]);
        });

        it('back from pages onto text opens the text on its last page', async () => {
            await openAsync();
            await page.graph.flutter.sendGotoAsync('1');
            await settleRoundsAsync();
            await relocateAsync(findViewInViewport(), 1);
            page.graph.foliatePreloadDataSource.discardNeighbourSlots();

            await page.graph.flutter.sendPrevPageAsync();
            await settleRoundsAsync();

            const view = findViewInViewport();
            expect(view.isFixedLayout).toBe(false);
            const target = (view.renderer!.goTo as jest.Mock).mock.calls.at(-1)[0];
            expect([target.index, target.anchor]).toEqual([0, 1]);
        });

        it('from text onto text no slot holds turns through foliate, in the same view', async () => {
            await openAsync();
            await page.graph.flutter.sendGotoAsync('3');
            await settleRoundsAsync();
            const textView = findViewInViewport();
            await standOnLastPageAsync(3);

            await page.graph.flutter.sendNextPageAsync();
            await settleRoundsAsync();

            expect([findViewInViewport(), textView.next.mock.calls.length]).toEqual([textView, 1]);
        });

        it('past the end of the book turns through foliate', async () => {
            await openAsync();
            await page.graph.flutter.sendGotoAsync('4');
            await settleRoundsAsync();
            const textView = findViewInViewport();
            await standOnLastPageAsync(4);

            await page.graph.flutter.sendNextPageAsync();
            await settleRoundsAsync();

            expect([findViewInViewport(), textView.next.mock.calls.length]).toEqual([textView, 1]);
        });
    });

    describe('the page direction of a book of one layout', () => {
        it.each([
            ['declares right to left', 'rtl', 'writing-mode: horizontal-tb', true],
            ['has vertical-rl text', 'ltr', 'writing-mode: vertical-rl', true],
            ['reads left to right', 'ltr', 'writing-mode: horizontal-tb', false],
        ])('turns right to left when it %s', async (_label, dir, style, isRightToLeft) => {
            await openAsync(['reflowable', 'reflowable'], dir);

            page.loadSectionIn(findViewInViewport(), createStyledDocument(style));

            expect(page.graph.foliateReaderRepository.isRightToLeft).toBe(isRightToLeft);
        });
    });

    describe('the text colour', () => {
        /** A document of a file whose body paints a solid background of its own. */
        function createBackgroundDocument(): Document {
            return createStyledDocument('background-color: rgb(250, 240, 230); background-image: none');
        }

        /** Has the view in viewport load [doc] as section [index] and hold the documents of [held]. */
        function loadInView(doc: Document, index: number, held: Array<{ doc: Document; index: number }>): void {
            const renderer = findViewInViewport().renderer as unknown as FakeFoliateRenderer;
            renderer.getContents.mockReturnValue(held);
            findViewInViewport().dispatchEvent(new CustomEvent('load', { detail: { doc, index } }));
        }

        it('is the reader\'s while a page is in view before any text was', async () => {
            await openAsync();
            const pageDoc = page.createSectionDocument();
            const textDoc = createBackgroundDocument();
            loadInView(pageDoc, 1, [{ doc: textDoc, index: 0 }, { doc: pageDoc, index: 1 }]);

            page.graph.flutter.sendSetFontColor(FONT_COLOR);

            expect(textDoc.documentElement.style.getPropertyValue('--reader-font-color')).toBe(FONT_COLOR);
        });

        it('keeps the judgement of the text before a page while the page is in view', async () => {
            await openAsync();
            const textDoc = createBackgroundDocument();
            const pageDoc = page.createSectionDocument();
            loadInView(textDoc, 0, [{ doc: textDoc, index: 0 }]);
            page.graph.flutter.sendSetFontColor(FONT_COLOR);
            loadInView(pageDoc, 1, [{ doc: textDoc, index: 0 }, { doc: pageDoc, index: 1 }]);

            page.graph.flutter.sendSetFontColor('rgb(1, 2, 3)');

            expect([
                textDoc.documentElement.style.getPropertyValue('--reader-font-color'),
                pageDoc.documentElement.style.getPropertyValue('--reader-font-color'),
            ]).toEqual(['inherit', '']);
        });

        it('justifies the text and leaves a page as the book drew it', async () => {
            await openAsync();
            const textDoc = page.createSectionDocument();
            const pageDoc = page.createSectionDocument();
            (findViewInViewport().renderer as unknown as FakeFoliateRenderer).getContents
                .mockReturnValue([{ doc: textDoc, index: 0 }, { doc: pageDoc, index: 1 }]);

            page.graph.flutter.sendSetJustified(true);

            expect([textDoc, pageDoc].map((doc) => doc.documentElement.classList.contains('reader-justified')))
                .toEqual([true, false]);
        });
    });
    describe('a file read in a temporary view', () => {
        it('shows a page of a book grouped in pairs on its own', async () => {
            jest.spyOn(page.findActiveView(), 'getBoundingClientRect').mockReturnValue({ width: 1000 } as DOMRect);
            page.graph.foliateReaderRepository.setMaxColumnCount(2);
            await openAsync();
            page.graph.foliatePreloadDataSource.discardNeighbourSlots();

            await page.graph.foliateReaderRepository.readLaidOutSectionAsync(2, () => undefined);

            const temporary = page.views.find((view) => view.getAttribute('data-slot') === 'temporary')!;
            expect(temporary.book.rendition.spread).toBe('none');
        });
    });

    describe('the selection scroll lock', () => {
        /** The scrolling container of the paginator [view] shows. */
        function findContainer(view: FakeFixedLayoutView): HTMLElement {
            return (view.renderer as unknown as { shadowRoot: ShadowRoot }).shadowRoot.getElementById('container')!;
        }

        it('follows the reader into a view opened afresh, and lets the old one go', async () => {
            await openAsync();
            const oldContainer = findContainer(findViewInViewport());
            await page.graph.flutter.sendGotoAsync('1');
            await settleRoundsAsync();
            await page.graph.flutter.sendGotoAsync('3');
            await settleRoundsAsync();
            const view = findViewInViewport();
            const container = findContainer(view);
            const doc = page.createSectionDocument();
            Object.assign(doc, { getSelection: () => ({ type: 'Range' }) });
            page.loadSectionIn(view, doc, 3);

            container.scrollLeft = 50;
            container.dispatchEvent(new Event('scroll'));
            const pinned = container.scrollLeft;
            container.scrollLeft = 50;
            oldContainer.dispatchEvent(new Event('scroll'));

            expect([pinned, container.scrollLeft]).toEqual([0, 50]);
        });
    });

    describe('a relocate that names no section on a page', () => {
        it('counts no page: one of one', async () => {
            await openAsync();
            await page.graph.flutter.sendGotoAsync('1');
            await settleRoundsAsync();

            findViewInViewport().dispatchEvent(new CustomEvent('relocate', {
                detail: { cfi: 'epubcfi(/6/4)', fraction: 0.4 },
            }));
            await settleRoundsAsync();

            expect(findLatestState()).toEqual(expect.objectContaining({ chapterCurrentPage: 1, chapterTotalPage: 1 }));
        });
    });

    describe('a turn a slot holds', () => {
        it('takes the slot over and turns no further', async () => {
            await openAsync();
            await page.graph.flutter.sendGotoAsync('3');
            await settleRoundsAsync();
            const textView = findViewInViewport();
            const renderer = textView.renderer as unknown as FakeFoliateRenderer;
            renderer.pages = 4;
            renderer.page = 2;
            await relocateAsync(textView, 3);
            await page.graph.foliatePreloadDataSource.startPreloadNextAsync(3);
            await settleRoundsAsync();

            await page.graph.flutter.sendNextPageAsync();
            await settleRoundsAsync();

            const view = findViewInViewport();
            expect([view === textView, textView.next.mock.calls.length, view.renderer!.goTo.mock.calls.length])
                .toEqual([false, 0, 2]);
        });

        it('on the last page of a book that ends in pages turns through foliate', async () => {
            await openAsync(['reflowable', 'pre-paginated']);
            await page.graph.flutter.sendGotoAsync('1');
            await settleRoundsAsync();
            const pagesView = findViewInViewport();
            await relocateAsync(pagesView, 1);
            page.graph.foliatePreloadDataSource.discardNeighbourSlots();

            await page.graph.flutter.sendNextPageAsync();
            await settleRoundsAsync();

            expect([findViewInViewport(), pagesView.next.mock.calls.length]).toEqual([pagesView, 1]);
        });
    });

    describe('a link in the text', () => {
        /** Taps a link to [href] in the view in viewport, as foliate's \`link\` event reports it. */
        async function tapLinkAsync(href: string): Promise<void> {
            // foliate's view relays a link only from a document it loaded.
            page.loadSectionIn(findViewInViewport(), page.createSectionDocument(), 0);
            const a = document.createElement('a');
            findViewInViewport().dispatchEvent(new CustomEvent('link', { detail: { a, href }, cancelable: true }));
            await settleRoundsAsync();
        }

        it('to a page opens it in a new view', async () => {
            await openAsync();
            const textView = findViewInViewport();
            findViewInViewport().resolveNavigation.mockImplementation((href: unknown) => ({ index: Number(href) }));

            await tapLinkAsync('2');

            expect([findViewInViewport() === textView, findViewInViewport().isFixedLayout]).toEqual([false, true]);
        });

        it('on a page to the first file, text, opens it in a new view', async () => {
            await openAsync();
            await page.graph.flutter.sendGotoAsync('1');
            await settleRoundsAsync();
            const pagesView = findViewInViewport();
            pagesView.resolveNavigation.mockImplementation((href: unknown) => ({ index: Number(href) }));

            await tapLinkAsync('0');

            expect([findViewInViewport() === pagesView, findViewInViewport().isFixedLayout]).toEqual([false, false]);
        });

        it('on a page that resolves outside the reading order leaves the reader there', async () => {
            await openAsync();
            await page.graph.flutter.sendGotoAsync('1');
            await settleRoundsAsync();
            const pagesView = findViewInViewport();
            pagesView.resolveNavigation.mockReturnValue({ index: -1 });

            await tapLinkAsync('missing.xhtml');

            expect([findViewInViewport(), pagesView.goTo.mock.calls]).toEqual([pagesView, []]);
        });

        it.each([
            ['cannot resolve', null],
            ['resolves outside the reading order', { index: -1 }],
        ])('that foliate %s leaves the reader there', async (_label, resolved) => {
            await openAsync();
            const textView = findViewInViewport();
            textView.resolveNavigation.mockReturnValue(resolved);

            await tapLinkAsync('missing.xhtml');

            expect([findViewInViewport(), textView.goTo.mock.calls]).toEqual([textView, []]);
        });
    });

    describe('a jump the host asks for', () => {
        it('to an href foliate resolves to a page opens it in a new view', async () => {
            await openAsync();
            const textView = findViewInViewport();
            textView.resolveNavigation.mockImplementation((href: unknown) => (href === 'page.xhtml' ? { index: 1 } : null));

            await page.graph.flutter.sendGotoAsync('page.xhtml');
            await settleRoundsAsync();

            expect([findViewInViewport() === textView, findViewInViewport().isFixedLayout]).toEqual([false, true]);
        });

        it('to a fraction of the book that lands on a page opens it in a new view', async () => {
            await openAsync();
            const textView = findViewInViewport();

            await page.graph.flutter.sendGotoAsync('0.5');
            await settleRoundsAsync();

            expect([findViewInViewport() === textView, findViewInViewport().isFixedLayout]).toEqual([false, true]);
        });

        it('says so when the file cannot be laid out', async () => {
            await openAsync();
            const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
            page.openBookAsync.mockRejectedValue(new Error('refused'));

            await page.graph.flutter.sendGotoAsync('1');
            await settleRoundsAsync();

            expect(log).toHaveBeenCalledWith('[Goto] FAILED: section index fallback could not lay the file out');
        });
    });

    describe('a change of shape', () => {
        it('before the book opens asks for no regroup', async () => {
            const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);

            page.graph.foliateReaderRepository.setMaxColumnCount(2);
            await settleRoundsAsync();

            expect(error).not.toHaveBeenCalled();
        });

        it('with text in view lets the neighbours go and keeps the view, and the pages open in the new shape', async () => {
            await openAsync();
            // A page was in view before: the reader is back on text.
            await page.graph.flutter.sendGotoAsync('1');
            await settleRoundsAsync();
            await relocateAsync(findViewInViewport(), 1);
            await page.graph.flutter.sendGotoAsync('0');
            await settleRoundsAsync();
            const textView = findViewInViewport();
            jest.spyOn(textView, 'getBoundingClientRect').mockReturnValue({ width: 1000 } as DOMRect);
            await page.graph.foliatePreloadDataSource.startPreloadNextAsync(0);
            await settleRoundsAsync();
            const nextState = readNextSlotState(page.graph.foliatePreloadDataSource);

            page.graph.foliateReaderRepository.setMaxColumnCount(2);
            await settleRoundsAsync();
            const states = [nextState, readNextSlotState(page.graph.foliatePreloadDataSource)];
            const viewAfterRegroup = findViewInViewport();
            await page.graph.flutter.sendGotoAsync('1');
            await settleRoundsAsync();

            expect(viewAfterRegroup).toBe(textView);
            expect([states, findViewInViewport().book.rendition.spread])
                .toEqual([[FoliateSlotStateEnum.Ready, FoliateSlotStateEnum.Idle], 'both']);
            expect(textView.close).not.toHaveBeenCalledWith(expect.anything());
        });
    });

    it.each([
        ['a reflowed file', false, ['pre-paginated', 'reflowable', 'reflowable']],
        ['a fixed-layout file', true, ['reflowable', 'pre-paginated', 'reflowable']],
    ])('a place that is gone from %s opens the book at that file\'s start, in its own '
        + 'layout', async (_label, isFixedLayout, layouts) => {
        const saved = 'epubcfi(/6/4!/4/98/2/1:7)';
        sectionDocs.set(1, page.createSectionDocument());
        const parsed = document.implementation.createHTMLDocument('');
        parsed.body.append('The text of the file.');
        page.views[0].resolveNavigation.mockImplementation((target: unknown) => (target === saved
            ? {
                index: 1,
                anchor: () => {
                    throw new Error('no such place');
                },
            }
            : null) as never);
        page.openBookAsync.mockImplementation(async () => {
            const book = buildBook(layouts, 'ltr');
            Object.assign(book.sections[1], { createDocument: async () => parsed });
            return book;
        });

        await page.graph.flutter.sendMainAsync({ destination: saved });
        await settleRoundsAsync();

        const view = findViewInViewport();
        expect(view.isFixedLayout).toBe(isFixedLayout);
        expect(view.renderer!.getContents()[0]?.index).toBe(1);
        expect(page.listSentOf('navigationFailed')).toHaveLength(1);
    });
});
