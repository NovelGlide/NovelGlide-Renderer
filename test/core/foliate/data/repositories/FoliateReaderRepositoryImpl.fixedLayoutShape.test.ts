jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { ReaderPage } from '../../../../support/ReaderPage';
import { FakeEmptyBook, type FakeFoliateViewElement } from '../../../../support/FakeFoliateViewElement';
import { FakeBookSection } from '../../../../support/FakeBookSection';
import { FakeFixedLayoutRenderer } from '../../../../support/FakeFixedLayoutRenderer';
import { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';

/**
 * How a fixed-layout book's pages are grouped (gotcha #43): the reader asks for
 * one column or two (`setMaxColumnCount`), the container has room for two or
 * not, and the book is opened with the `rendition.spread` that gives pages one
 * at a time or in pairs. When either changes, the page in view is opened
 * afresh in a new view, as foliate builds a book's spreads only when it opens it.
 *
 * Techniques: decision table (the request over the container's room), state
 * transition (open, then a change of request, of the column limit, of the
 * container), error guessing (a change before a page is shown, two requests in
 * a row, a book that fails to open again).
 */
describe('how a fixed-layout book groups its pages', () => {
    const page = new ReaderPage();
    const SECTION_COUNT = 5;

    beforeEach(() => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        page.tearDown();
    });

    /** A fixed-layout book as the loader builds one per view: its own `spread` is `landscape`. */
    function buildBook(
        layout = 'pre-paginated',
    ): FakeEmptyBook & { rendition: { layout: string; spread?: string } } {
        const sections = Array.from({ length: SECTION_COUNT }, (_, index) => new FakeBookSection(String(index)));
        return Object.assign(new FakeEmptyBook(sections), { rendition: { layout, spread: 'landscape' } });
    }

    /** The container is [width] wide; every view reads it from its element. */
    function setContainerWidth(width: number): void {
        jest.spyOn(page.findActiveView(), 'getBoundingClientRect').mockReturnValue({ width } as DOMRect);
    }

    /** Has the loader give a fixed-layout book to each view, and the active view hold the first. */
    function openAsFixedLayout(): FakeFixedLayoutRenderer {
        const view = page.findActiveView();
        const renderer = new FakeFixedLayoutRenderer([0, 0, 1, 1, 2]);
        view.isFixedLayout = true;
        view.renderer = renderer;
        view.book = buildBook();
        page.openBookAsync.mockImplementation(async () => buildBook());
        return renderer;
    }

    /** Has the loader give a reflowed book to each view; its view keeps the paginator. */
    function openAsReflowed(): void {
        page.findActiveView().book = buildBook('reflowable');
        page.openBookAsync.mockImplementation(async () => buildBook('reflowable'));
    }

    /** The view in viewport now: a regroup swaps a new one in. */
    function findViewInViewport(): FakeFoliateViewElement {
        return page.views.find((view) => view.getAttribute('data-slot') === 'active' && view.isConnected)!;
    }

    /** The book [view] was opened with, the last time. */
    function findBookOpenedIn(view: FakeFoliateViewElement): { rendition: { spread?: string } } {
        const calls = view.open.mock.calls;
        return calls[calls.length - 1][0];
    }

    /** The book the view in viewport was opened with, the last time. */
    function findOpenedBook(): { rendition: { spread?: string } } {
        const calls = page.findActiveView().open.mock.calls;
        return calls[calls.length - 1][0];
    }

    /** The reader is on section [index], so there is a page to be put back on. */
    async function relocateToAsync(renderer: FakeFixedLayoutRenderer, index: number): Promise<void> {
        renderer.index = index;
        page.relocate({ fraction: 0.1, section: { current: index, total: SECTION_COUNT } });
        await page.settleAsync();
    }

    /** The reader has asked for [count] columns. */
    function ask(count: number): void {
        page.graph.foliateReaderRepository.setMaxColumnCount(count);
    }

    describe('opening', () => {
        it.each([
            ['asked for two columns in a container with room for them', 2, 1000, 'both'],
            ['asked for two columns in a container too narrow for them', 2, 600, 'none'],
            ['asked for one column in a container with room for two', 1, 1000, 'none'],
        ])('gives the book the spread value for pairs or single pages: %s', async (_name, count, width, spread) => {
            openAsFixedLayout();
            setContainerWidth(width);
            ask(count);

            await page.graph.flutter.sendMainAsync({});

            expect(findOpenedBook().rendition.spread).toBe(spread);
        });

        it('shows single pages before Flutter has asked for anything', async () => {
            openAsFixedLayout();
            setContainerWidth(1000);

            await page.graph.flutter.sendMainAsync({});

            expect(findOpenedBook().rendition.spread).toBe('none');
        });

        it('leaves a reflowed book\'s own rendition as it is', async () => {
            openAsReflowed();
            setContainerWidth(1000);
            ask(2);

            await page.graph.flutter.sendMainAsync({});

            expect(findOpenedBook().rendition.spread).toBe('landscape');
        });

        it('opens a preload slot\'s book as the view in viewport was opened', async () => {
            let openSlotBookAsync: ((index: number) => Promise<{ rendition: { spread?: string } }>) | null = null;
            jest.spyOn(FoliatePreloadDataSource.prototype, 'setBookOpener').mockImplementation((opener) => {
                openSlotBookAsync = opener as never;
            });
            openAsFixedLayout();
            setContainerWidth(1000);
            ask(2);
            await page.graph.flutter.sendMainAsync({});

            const slotBook = await openSlotBookAsync!(3);

            expect(slotBook.rendition.spread).toBe('both');
        });
    });

    describe('a change after a page is shown', () => {
        /** Opened as single pages in a container with room for two, the reader on section 2. */
        async function openOnSectionTwoAsync(): Promise<FakeFixedLayoutRenderer> {
            const renderer = openAsFixedLayout();
            setContainerWidth(1000);
            await page.graph.flutter.sendMainAsync({});
            await relocateToAsync(renderer, 2);
            page.findActiveView().open.mockClear();
            return renderer;
        }

        it('opens the page in view again as pairs when two columns are asked for, on the page the reader was', async () => {
            await openOnSectionTwoAsync();
            const oldView = page.findActiveView();

            ask(2);
            await page.settleAsync();

            const view = findViewInViewport();
            expect(view).not.toBe(oldView);
            expect(findBookOpenedIn(view).rendition.spread).toBe('both');
            expect(view.renderer!.goTo).toHaveBeenLastCalledWith({ index: 2, anchor: null });
        });

        it('lets the old view go once the new one is in view', async () => {
            await openOnSectionTwoAsync();
            const oldView = page.findActiveView();

            ask(2);
            await page.settleAsync();

            expect([oldView.close.mock.calls.length, oldView.isConnected]).toEqual([1, false]);
        });

        it('tells Flutter the layout settled, as a reflowed book\'s re-layout does', async () => {
            await openOnSectionTwoAsync();

            ask(2);
            await jest.advanceTimersByTimeAsync(1000);

            expect(page.listSentOf('layoutSettled')).toHaveLength(1);
        });

        it('opens it again as single pages when the column limit leaves no room for two', async () => {
            await openOnSectionTwoAsync();
            ask(2);
            await page.settleAsync();
            const pairedView = findViewInViewport();
            // foliate's `View.open` of a pre-paginated book.
            pairedView.isFixedLayout = true;
            pairedView.book = findBookOpenedIn(pairedView) as never;
            jest.spyOn(pairedView, 'getBoundingClientRect').mockReturnValue({ width: 1000 } as DOMRect);

            page.graph.foliateReaderRepository.setMaxInlineSize(1000);
            await page.settleAsync();

            const view = findViewInViewport();
            expect(view).not.toBe(pairedView);
            expect(findBookOpenedIn(view).rendition.spread).toBe('none');
        });

        it('opens it again as pairs when the container grows wide enough', async () => {
            const renderer = openAsFixedLayout();
            const oldView = page.findActiveView();
            setContainerWidth(600);
            ask(2);
            await page.graph.flutter.sendMainAsync({});
            await relocateToAsync(renderer, 1);
            page.findActiveView().dispatchEvent(new CustomEvent('load', {
                detail: { doc: page.createSectionDocument(), index: 1 },
            }));
            setContainerWidth(1000);

            page.reportContainerSize(1000, 700);
            await page.settleAsync();

            const view = findViewInViewport();
            expect(view).not.toBe(oldView);
            expect(findBookOpenedIn(view).rendition.spread).toBe('both');
            expect(view.renderer!.goTo).toHaveBeenLastCalledWith({ index: 1, anchor: null });
        });

        it.each([
            ['asks for what it already has', 1, 1000],
            ['asks for two columns where there is no room', 2, 600],
        ])('leaves the book as it is when the reader %s', async (_name, count, width) => {
            await openOnSectionTwoAsync();
            setContainerWidth(width);

            ask(count);
            await page.settleAsync();

            expect(findViewInViewport()).toBe(page.findActiveView());
        });

        it('judges a request when its turn comes, so the last of two in a row wins', async () => {
            await openOnSectionTwoAsync();

            ask(2);
            ask(1);
            await page.settleAsync();

            expect(findViewInViewport()).toBe(page.findActiveView());
        });

        it('reports a page that cannot be opened again, and leaves the reader on the view in viewport', async () => {
            await openOnSectionTwoAsync();
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            page.openBookAsync.mockRejectedValue(new Error('refused'));

            ask(2);
            await page.settleAsync();

            expect(consoleError).toHaveBeenCalledWith('[FixedLayout] regroup failed:', expect.any(Error));
            expect(findViewInViewport()).toBe(page.findActiveView());
        });

        it('keeps the page in view when it cannot be reached again, rather than show it blank', async () => {
            await openOnSectionTwoAsync();
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            page.hasUnreachableSection.mockReturnValue(true);
            // The renderer of every view opened after the first.
            page.renderer.getContents.mockReturnValue([{ index: 2, doc: document.implementation.createHTMLDocument('') }]);

            ask(2);
            await page.settleAsync();

            expect(consoleError).toHaveBeenCalledWith('[FixedLayout] regroup failed:', expect.any(Error));
            expect(findViewInViewport()).toBe(page.findActiveView());
        });

        it('asks again after a page that could not be opened again: the shape it failed to take is not kept', async () => {
            await openOnSectionTwoAsync();
            jest.spyOn(console, 'error').mockImplementation(() => undefined);
            const opening = page.openBookAsync.getMockImplementation()!;
            page.openBookAsync.mockRejectedValueOnce(new Error('refused'));
            ask(2);
            await page.settleAsync();
            page.openBookAsync.mockImplementation(opening);

            ask(2);
            await page.settleAsync();

            expect(findViewInViewport()).not.toBe(page.findActiveView());
        });
    });

    describe('a change before a page is shown', () => {
        it('opens nothing again: the page about to open takes the shape it opens with', async () => {
            openAsFixedLayout();
            setContainerWidth(1000);
            await page.graph.flutter.sendMainAsync({});
            page.findActiveView().open.mockClear();
            page.findActiveView().close.mockClear();

            ask(2);
            await page.settleAsync();

            expect(page.findActiveView().close).not.toHaveBeenCalled();
        });

        it('changes nothing for a reflowed book', async () => {
            openAsReflowed();
            setContainerWidth(1000);
            await page.graph.flutter.sendMainAsync({});

            ask(2);
            await page.settleAsync();

            expect(page.findActiveView().close).not.toHaveBeenCalled();
        });

        it.each([
            ['a request for two columns', (): void => ask(2)],
            ['a new column limit', (): void => page.graph.foliateReaderRepository.setMaxInlineSize(640)],
            ['a resize of the container', (): void => page.reportContainerSize(1000, 700)],
        ])('does not read the container\'s width for a reflowed book on %s: no regroup is asked for', async (_name, change) => {
            openAsReflowed();
            const view = page.findActiveView();
            const host = document.createElement('div');
            const container = document.createElement('div');
            container.id = 'container';
            host.attachShadow({ mode: 'open' }).appendChild(container);
            document.body.appendChild(host);
            view.renderer.shadowRoot = host.shadowRoot;
            await page.graph.flutter.sendMainAsync({});
            page.loadSectionInView(page.createSectionDocument(), 0);
            const measure = jest.spyOn(view, 'getBoundingClientRect');
            change();
            await page.settleAsync();

            expect(measure).not.toHaveBeenCalled();
        });
    });
});
