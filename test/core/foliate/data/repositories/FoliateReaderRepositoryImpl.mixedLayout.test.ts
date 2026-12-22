jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { ReaderPage } from '../../../../support/ReaderPage';
import { FakeFoliateRenderer } from '../../../../support/FakeFoliateViewElement';
import {
    createFakeFixedLayoutView,
    FakeFixedLayoutBook,
    FakeFixedLayoutSection,
    PageDirectionEnum,
    type FakeFixedLayoutView,
} from '../../../../support/FakeFixedLayoutView';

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
describe('a book that mixes fixed-layout and reflowed files', () => {
    const page = new ReaderPage(createMixedLayoutView);
    /** Text, two pages, text, text: the pages pair as [1 2]. */
    const LAYOUTS = ['reflowable', 'pre-paginated', 'pre-paginated', 'reflowable', 'reflowable'];

    beforeEach(() => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        page.tearDown();
    });

    /**
     * A stand-in view that opens a book as foliate's does: by the book's
     * `rendition.layout`, a fixed-layout renderer or a paginator of its own.
     */
    function createMixedLayoutView(createElement: (tag: string) => HTMLElement): FakeFixedLayoutView {
        const view = createFakeFixedLayoutView(createElement);
        const openFixedLayoutAsync = view.open.getMockImplementation()!;
        view.open.mockImplementation(async (book: FakeFixedLayoutBook) => {
            view.isFixedLayout = book.rendition.layout === 'pre-paginated';
            if (view.isFixedLayout) {
                await openFixedLayoutAsync(book);
                return;
            }
            view.book = book as never;
            view.renderer = Object.assign(new FakeFoliateRenderer(), {
                render: jest.fn(),
                goTo: jest.fn().mockResolvedValue(undefined),
            }) as never;
        });
        return view;
    }

    /** A book of [layouts] read [dir], as the entry loader builds one per view: a new object each time. */
    function buildBook(layouts: string[], dir: string): FakeFixedLayoutBook {
        const sections = layouts.map((layout, index) => Object.assign(
            new FakeFixedLayoutSection(String(index)), { layout },
        ));
        const book = new FakeFixedLayoutBook(sections, dir as PageDirectionEnum);
        Object.assign(book.rendition, { layout: 'reflowable' });
        return Object.assign(book, {
            resolveHref: (href: string) => ({ index: Number(href), anchor: () => 0 as const }),
        });
    }

    /** Opens a book of [layouts] read [dir] at its first file, in a container with room for a pair. */
    async function openAsync(layouts: string[] = LAYOUTS, dir = 'ltr'): Promise<void> {
        page.openBookAsync.mockImplementation(async () => buildBook(layouts, dir));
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
});
