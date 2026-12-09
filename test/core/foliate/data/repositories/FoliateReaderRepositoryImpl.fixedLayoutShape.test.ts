jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

jest.mock('@src/core/foliate/data/data_sources/FoliateBookEntryDataSource', () => ({
    FoliateBookEntryDataSource: { fetchAsync: jest.fn() },
}));

import { ReaderPage } from '../../../../support/ReaderPage';
import { FakeEmptyBook } from '../../../../support/FakeFoliateViewElement';
import { FakeBookSection } from '../../../../support/FakeBookSection';
import { FakeFixedLayoutRenderer } from '../../../../support/FakeFixedLayoutRenderer';
import { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';

/**
 * How a fixed-layout book's pages are grouped (gotcha #43): the reader asks for
 * one column or two (`setMaxColumnCount`), the container has room for two or
 * not, and the book is opened, and opened again when either changes, with the
 * `rendition.spread` that gives pages one at a time or in pairs.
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
        page.graph.foliateReaderRepositoryImpl.setMaxColumnCount(count);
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
            let openSlotBookAsync: (() => Promise<{ rendition: { spread?: string } }>) | null = null;
            jest.spyOn(FoliatePreloadDataSource.prototype, 'setBookOpener').mockImplementation((opener) => {
                openSlotBookAsync = opener as never;
            });
            openAsFixedLayout();
            setContainerWidth(1000);
            ask(2);
            await page.graph.flutter.sendMainAsync({});

            const slotBook = await openSlotBookAsync!();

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

        it('opens the book again as pairs when two columns are asked for, on the page the reader was', async () => {
            const renderer = await openOnSectionTwoAsync();

            ask(2);
            await page.settleAsync();

            const view = page.findActiveView();
            expect(view.close).toHaveBeenCalledTimes(1);
            expect(view.open).toHaveBeenCalledWith(view.book);
            expect(view.book.rendition?.spread).toBe('both');
            expect(renderer.goTo).toHaveBeenCalledWith({ index: 2, anchor: null });
        });

        it('closes the view before it opens the book again', async () => {
            await openOnSectionTwoAsync();
            const order: string[] = [];
            const view = page.findActiveView();
            view.close.mockImplementation(() => order.push('close'));
            view.open.mockImplementation(async () => { order.push('open'); });

            ask(2);
            await page.settleAsync();

            expect(order).toEqual(['close', 'open']);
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
            page.findActiveView().close.mockClear();

            page.graph.foliateReaderRepositoryImpl.setMaxInlineSize(1000);
            await page.settleAsync();

            const view = page.findActiveView();
            expect(view.close).toHaveBeenCalledTimes(1);
            expect(view.book.rendition?.spread).toBe('none');
        });

        it('opens it again as pairs when the container grows wide enough', async () => {
            const renderer = openAsFixedLayout();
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

            expect(page.findActiveView().book.rendition?.spread).toBe('both');
            expect(renderer.goTo).toHaveBeenCalledWith({ index: 1, anchor: null });
        });

        it.each([
            ['asks for what it already has', 1, 1000],
            ['asks for two columns where there is no room', 2, 600],
        ])('leaves the book as it is when the reader %s', async (_name, count, width) => {
            await openOnSectionTwoAsync();
            setContainerWidth(width);

            ask(count);
            await page.settleAsync();

            expect(page.findActiveView().close).not.toHaveBeenCalled();
        });

        it('judges a request when its turn comes, so the last of two in a row wins', async () => {
            await openOnSectionTwoAsync();

            ask(2);
            ask(1);
            await page.settleAsync();

            expect(page.findActiveView().close).not.toHaveBeenCalled();
        });

        it('reports a book that cannot be opened again', async () => {
            await openOnSectionTwoAsync();
            const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            page.findActiveView().open.mockRejectedValue(new Error('refused'));

            ask(2);
            await page.settleAsync();

            expect(consoleError).toHaveBeenCalledWith('[FixedLayout] regroup failed:', expect.any(Error));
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
            ['a new column limit', (): void => page.graph.foliateReaderRepositoryImpl.setMaxInlineSize(640)],
            ['a resize of the container', (): void => page.reportContainerSize(1000, 700)],
        ])('does not read the container\'s width for a reflowed book on %s: no regroup is asked for', async (_name, change) => {
            openAsReflowed();
            const view = page.findActiveView();
            const host = document.createElement('div');
            const container = document.createElement('div');
            container.id = 'container';
            host.attachShadow({ mode: 'open' }).appendChild(container);
            document.body.appendChild(host);
            view.renderer = Object.assign(view.renderer, { shadowRoot: host.shadowRoot });
            await page.graph.flutter.sendMainAsync({});
            page.loadSectionInView(page.createSectionDocument(), 0);
            const measure = jest.spyOn(view, 'getBoundingClientRect');
            change();
            await page.settleAsync();

            expect(measure).not.toHaveBeenCalled();
        });
    });
});
