// What the reader does that no other test of it pins: the values it starts from,
// the messages and log lines it sends, the gestures it blocks, the scroll lock
// over a text selection, and the edges of its page arithmetic. Each case drives
// a route Flutter calls, a `<foliate-view>` event or the DOM, and reads the
// messages sent to Flutter, the console or the DOM; the few that reach a
// private member say so in their name.

jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

const mockRenderer = new FakeFoliateRenderer();
mockRenderer.render = jest.fn();

const createdViews: FakeFoliateViewElement[] = [];

const originalCreateElement = document.createElement.bind(document);

/** Every `<foliate-view>` the reader creates is a div carrying the view's methods as mocks. */
function installFakeFoliateViews(): void {
jest.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    if (tag === 'foliate-view') {
        const el = createFakeFoliateView(originalCreateElement, mockRenderer);
        createdViews.push(el);
        return el;
    }
    return originalCreateElement(tag);
});
}

import { FakeEmptyBook, FakeFoliateRenderer, createFakeFoliateView, type FakeFoliateViewElement } from '../support/FakeFoliateViewElement';
import { FakeBookSection } from '../support/FakeBookSection';
import { View } from '@foliate/view.js';
import type { FoliateReaderRepositoryImpl } from '@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import type { FlutterRouteCaller } from '../support/FlutterRouteCaller';
import { ReadAloudService } from '@src/features/read-aloud/domain/services/ReadAloudService';
import { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { ReaderGraph } from '../support/ReaderGraph';
import { FakeBookEntryLoader } from '../support/FakeBookEntryLoader';
import { FakeResizeObserverRegistry } from '../support/FakeResizeObserver';
import { tearDownLayout } from '../support/FakeLayout';

// `beforeEach` builds a fresh graph of the reader's parts and points these at its channel.
let mockSend: jest.Mock;
let mockRegister: jest.Mock;

const loaderBook = new FakeEmptyBook();
const mockOpenBookAsync = jest.fn();
const mockChapterLoadFailureOf = jest.fn();

global.fetch = jest.fn() as jest.Mock;

/** Where the paginator's container is scrolled to. */
class ScrollPosition {
    constructor(public left: number, public top: number) {}
}

/** The active view is the first `<foliate-view>` the coordinator creates. */
function findActiveView(): FakeFoliateViewElement {
    return createdViews[0];
}

/** The messages sent to Flutter under [route], in order. */
function listSentOf(route: string): unknown[][] {
    return mockSend.mock.calls.filter((call: unknown[]) => call[0] === route);
}

describe('the reader — behaviour the other suites leave unpinned', () => {
    let flutter: FlutterRouteCaller;
    let graph: ReaderGraph;
    let bookEntryLoader: FakeBookEntryLoader;
    let bridge: FoliateReaderRepositoryImpl;
    const resizeObservers = new FakeResizeObserverRegistry();
    const sectionFrames: HTMLIFrameElement[] = [];

    beforeEach(() => {
        jest.clearAllMocks();
        installFakeFoliateViews();
        resizeObservers.install();
        createdViews.length = 0;
        Object.assign(mockRenderer, {
            page: 1, pages: 4, atStart: false, shadowRoot: undefined, start: 800, size: 400,
        });
        mockRenderer.scrollToAnchor.mockResolvedValue(undefined);

        const app = document.createElement('div');
        app.id = 'app';
        document.body.appendChild(app);

        mockOpenBookAsync.mockResolvedValue(loaderBook);
        mockChapterLoadFailureOf.mockReturnValue(null);
        bookEntryLoader = new FakeBookEntryLoader(mockOpenBookAsync, mockChapterLoadFailureOf);

        jest.useFakeTimers({ advanceTimers: 1 });
        graph = new ReaderGraph(bookEntryLoader as never);
        bridge = graph.foliateReaderRepository;
        flutter = graph.flutter;
        mockSend = graph.flutterChannelDataSource.sendMock;
        mockRegister = graph.flutterChannelDataSource.registerMock;
    });

    afterEach(() => {
        document.getElementById('app')?.remove();
        sectionFrames.splice(0).forEach((frame) => frame.remove());
        jest.restoreAllMocks();
        jest.useRealTimers();
        resizeObservers.uninstall();
        tearDownLayout();
    });

    /** A blank section document in a frame of its own. */
    function createSectionDocument(): Document {
        const frame = document.createElement('iframe');
        document.body.appendChild(frame);
        sectionFrames.push(frame);
        return frame.contentDocument!;
    }

    /** Has the view in viewport load [doc], as foliate does when it puts a section in view. */
    function loadSectionInView(doc: Document): void {
        findActiveView().book = new FakeEmptyBook([new FakeBookSection('a.xhtml')]);
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        findActiveView().dispatchEvent(new CustomEvent('load', { detail: { doc, index: 0 } }));
        consoleError.mockRestore();
    }

    /** The active view relocates to [detail]. */
    function relocate(detail: Record<string, unknown>, view: any = findActiveView()): void {
        view.dispatchEvent(new CustomEvent('relocate', { detail: { cfi: 'epubcfi(/6/4)', fraction: 0.1, ...detail } }));
    }

    /** The `setState` messages' payloads. */
    function listStatesSent(): any[] {
        return listSentOf('setState').map((call) => call[1]);
    }

    describe('what the reader starts from', () => {
        it('registers the routes Flutter sends settings through, by name', () => {
            const routes = mockRegister.mock.calls.map((call: unknown[]) => call[0]);

            expect(routes).toEqual(expect.arrayContaining(['setJustified', 'setSpreadMode', 'setMaxInlineSize']));
        });

        it('defines the foliate view element when the page has not', () => {
            const define = jest.spyOn(customElements, 'define').mockImplementation(() => undefined);
            jest.spyOn(customElements, 'get').mockReturnValue(undefined);

            new ReaderGraph(bookEntryLoader as never);

            expect(define).toHaveBeenCalledWith('foliate-view', View);
        });

        it('leaves the foliate view element alone when the page defined it already', () => {
            const define = jest.spyOn(customElements, 'define').mockImplementation(() => undefined);
            jest.spyOn(customElements, 'get').mockReturnValue(class extends HTMLElement {});

            new ReaderGraph(bookEntryLoader as never);

            expect(define).not.toHaveBeenCalled();
        });

        it('has the page colour the theme sets already: setting "unset" redraws nothing', () => {
            const redraw = jest.spyOn(ReadingAidService.prototype, 'redrawReadings');

            flutter.sendSetFontColor('unset');

            expect(redraw).not.toHaveBeenCalled();
        });

        it('writes the text colour "unset" on a section loaded before Flutter set one', async () => {
            await flutter.sendMainAsync({});
            const doc = createSectionDocument();

            loadSectionInView(doc);

            expect(doc.documentElement.style.getPropertyValue('--reader-font-color')).toBe('unset');
            expect(doc.documentElement.style.getPropertyValue('--reader-theme-font-color')).toBe('unset');
        });

        it('reports the book as not at its end before any relocate says where the reader is', async () => {
            await flutter.sendMainAsync({});
            mockSend.mockClear();

            relocate({});

            expect(listStatesSent()).toHaveLength(1);
            expect(listStatesSent()[0].atEnd).toBe(false);
        });

        it('confirms the paint of an opening with no position under an empty CFI', async () => {
            await flutter.sendMainAsync({});

            expect(listSentOf('paintConfirmed')).toEqual([['paintConfirmed', { cfi: '' }]]);
        });
    });

    describe('opening a book', () => {
        it('tells ReadAloudService of the book, which sends its table of contents once', async () => {
            const opened = jest.spyOn(ReadAloudService.prototype, 'handleBookOpened');
            const toc = jest.spyOn(ReadAloudService.prototype, 'reportToc');

            await flutter.sendMainAsync({});

            expect(opened).toHaveBeenCalledTimes(1);
            expect(toc).toHaveBeenCalledTimes(1);
        });

        it('sends neither loadFailed nor navigationFailed for a book that opens at its start', async () => {
            await flutter.sendMainAsync({});

            expect(listSentOf('loadDone')).toHaveLength(1);
            expect(listSentOf('loadFailed')).toHaveLength(0);
            expect(listSentOf('navigationFailed')).toHaveLength(0);
        });

        it('sends no navigationFailed for a destination that resolves', async () => {
            await flutter.sendMainAsync({ destination: 'epubcfi(/6/4)' });

            expect(findActiveView().init).not.toHaveBeenCalled();
            expect(listSentOf('navigationFailed')).toHaveLength(0);
        });

        it('opens at the start and says so after loadDone when the destination resolves nowhere', async () => {
            findActiveView().resolveNavigation.mockReturnValue({ index: -1 });
            findActiveView().book = new FakeEmptyBook([new FakeBookSection('OEBPS/cover.xhtml')]);

            await flutter.sendMainAsync({ destination: 'epubcfi(/6/99)' });

            expect(findActiveView().init).toHaveBeenCalledWith({ showTextStart: true });
            expect(listSentOf('navigationFailed')).toEqual([['navigationFailed']]);
            const routes = mockSend.mock.calls.map((call: unknown[]) => call[0]);
            expect(routes.indexOf('navigationFailed')).toBeGreaterThan(routes.indexOf('loadDone'));
        });

        it('logs why an open failed and sends loadFailed', async () => {
            const cause = new Error('HTTP 422');
            bookEntryLoader.fetchListingAsync.mockRejectedValueOnce(cause);
            const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);

            await flutter.sendMainAsync({});

            expect(error).toHaveBeenCalledWith('[Main] FAILED to open book:', cause);
            expect(listSentOf('loadFailed')).toEqual([['loadFailed']]);
        });

        it('still sends loadDone when moving the start page to its column boundary fails', async () => {
            const cause = new Error('renderer torn down');
            mockRenderer.atStart = true;
            mockRenderer.scrollToAnchor.mockRejectedValue(cause);
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

            await flutter.sendMainAsync({});

            expect(warn).toHaveBeenCalledWith('[StartPageRealign] scrollToAnchor failed', cause);
            expect(listSentOf('loadDone')).toHaveLength(1);
            expect(listSentOf('loadFailed')).toHaveLength(0);
        });
    });

    describe('swipe gestures', () => {
        /** Puts a section in view and reports whether a `touchmove` inside it reaches the page's own listeners. */
        function hasTouchMoveReachedPage(doc: Document): boolean {
            const reached = jest.fn();
            doc.body.addEventListener('touchmove', reached);
            doc.body.dispatchEvent(new Event('touchmove', { bubbles: true, cancelable: true }));
            return reached.mock.calls.length > 0;
        }

        it('lets a swipe through while the book is opening', async () => {
            const doc = createSectionDocument();
            let reached = false;
            findActiveView().init.mockImplementation(async () => {
                loadSectionInView(doc);
                reached = hasTouchMoveReachedPage(doc);
            });

            await flutter.sendMainAsync({});

            expect(reached).toBe(true);
        });

        it('blocks a swipe once the book is open', async () => {
            await flutter.sendMainAsync({});
            const doc = createSectionDocument();
            loadSectionInView(doc);

            expect(hasTouchMoveReachedPage(doc)).toBe(false);
        });

        it('lets a swipe through when Flutter enables gestures, and blocks it again when it disables them', async () => {
            await flutter.sendMainAsync({});
            const doc = createSectionDocument();
            loadSectionInView(doc);

            flutter.sendSetGestureEnabled(true);
            expect(hasTouchMoveReachedPage(doc)).toBe(true);

            flutter.sendSetGestureEnabled(false);
            expect(hasTouchMoveReachedPage(doc)).toBe(false);
        });
    });

    describe('the scroll lock over a text selection', () => {
        let scrolled: ScrollPosition;
        let container: HTMLElement;

        /** A paginator `#container` whose scroll position is [scrolled]. */
        function attachContainer(): void {
            const host = originalCreateElement('div');
            const shadow = host.attachShadow({ mode: 'open' });
            container = originalCreateElement('div');
            container.id = 'container';
            Object.defineProperty(container, 'scrollLeft', {
                configurable: true,
                get: () => scrolled.left,
                set: (value: number) => { scrolled.left = value; },
            });
            Object.defineProperty(container, 'scrollTop', {
                configurable: true,
                get: () => scrolled.top,
                set: (value: number) => { scrolled.top = value; },
            });
            shadow.appendChild(container);
            mockRenderer.shadowRoot = shadow;
        }

        function selectTextIn(doc: Document, selected: boolean): void {
            doc.body.textContent = 'some text to select';
            const selection = doc.getSelection()!;
            selection.removeAllRanges();
            if (selected) {
                selection.selectAllChildren(doc.body);
            }
        }

        beforeEach(() => {
            scrolled = new ScrollPosition(10, 20);
            attachContainer();
        });

        it('listens to the container for passive scrolls', async () => {
            const listen = jest.spyOn(container, 'addEventListener');

            await flutter.sendMainAsync({});

            expect(listen).toHaveBeenCalledWith('scroll', expect.any(Function), { passive: true });
        });

        it('puts the container back where it was when a selection drag scrolls it', async () => {
            await flutter.sendMainAsync({});
            const doc = createSectionDocument();
            loadSectionInView(doc);
            selectTextIn(doc, true);
            scrolled = new ScrollPosition(50, 60);

            container.dispatchEvent(new Event('scroll'));

            expect(scrolled).toEqual({ left: 10, top: 20 });
        });

        it('leaves a scroll alone when no text is selected', async () => {
            await flutter.sendMainAsync({});
            const doc = createSectionDocument();
            loadSectionInView(doc);
            selectTextIn(doc, false);
            scrolled = { left: 50, top: 60 };

            container.dispatchEvent(new Event('scroll'));

            expect(scrolled).toEqual({ left: 50, top: 60 });
        });

        it('leaves a scroll alone while no section is in view', async () => {
            await flutter.sendMainAsync({});
            const errors: unknown[] = [];
            function handleError(event: ErrorEvent): void {
                errors.push(event.error);
                event.preventDefault();
            }
            window.addEventListener('error', handleError);
            scrolled = { left: 50, top: 60 };

            container.dispatchEvent(new Event('scroll'));
            window.removeEventListener('error', handleError);

            expect(errors).toEqual([]);
            expect(scrolled).toEqual({ left: 50, top: 60 });
        });

        it('locks the position the reader relocated to, not the one the book opened at', async () => {
            await flutter.sendMainAsync({});
            const doc = createSectionDocument();
            loadSectionInView(doc);
            selectTextIn(doc, true);
            scrolled = { left: 30, top: 40 };
            relocate({});
            scrolled = { left: 70, top: 80 };

            container.dispatchEvent(new Event('scroll'));

            expect(scrolled).toEqual({ left: 30, top: 40 });
        });

        it('takes no lock when the paginator has no container', async () => {
            mockRenderer.shadowRoot = originalCreateElement('div').attachShadow({ mode: 'open' });
            const doc = createSectionDocument();
            const listen = jest.spyOn(findActiveView(), 'addEventListener');

            await flutter.sendMainAsync({});
            loadSectionInView(doc);

            expect(listen.mock.calls.filter((call) => call[0] === 'relocate')).toHaveLength(1);
        });

        it('a relocate before the lock is attached changes nothing (private _onScrollLockRelocate)', () => {
            expect(() => (bridge as any)._onScrollLockRelocate()).not.toThrow();
            expect((bridge as any)._lockedLeft).toBe(0);
        });
    });

    describe('setState while turning pages', () => {
        const FIRST_SECTION = { current: 0, total: 3 };
        const MIDDLE_SECTION = { current: 1, total: 3 };
        const LAST_SECTION = { current: 2, total: 3 };

        /** The paginator reports [page] of [textPages] text pages (it counts two more for header and footer). */
        function paginateAt(page: number, textPages: number): void {
            Object.assign(mockRenderer, { page, pages: textPages + 2 });
        }

        async function openBookAsync(): Promise<void> {
            await flutter.sendMainAsync({});
            mockSend.mockClear();
        }

        it.each([
            ['the first page of the first section', FIRST_SECTION, 1, true],
            ['the second page of the first section', FIRST_SECTION, 2, false],
            ['the first page of a middle section', MIDDLE_SECTION, 1, false],
            ['the first page of the last section', LAST_SECTION, 1, false],
        ])('atStart on %s is %s', async (_name, section, page, atStart) => {
            await openBookAsync();
            paginateAt(page, 10);

            relocate({ section });

            expect(listStatesSent()[0].atStart).toBe(atStart);
        });

        it.each([
            ['the end of the last section', LAST_SECTION, 1, true],
            ['just short of the end of the last section', LAST_SECTION, 0.99, false],
            ['the end of a middle section', MIDDLE_SECTION, 1, false],
            ['the end of the first section', FIRST_SECTION, 1, false],
            ['the middle of the last section', LAST_SECTION, 0.5, false],
            ['the start of the last section', LAST_SECTION, 0, false],
        ])('atEnd at %s is %s', async (_name, section, fraction, atEnd) => {
            await openBookAsync();

            relocate({ section, fraction });

            expect(listStatesSent()[0].atEnd).toBe(atEnd);
        });

        it('a book of one section is at its start and its end on its only page', async () => {
            await openBookAsync();
            paginateAt(1, 1);

            relocate({ section: { current: 0, total: 1 }, fraction: 1 });

            expect(listStatesSent()[0]).toMatchObject({ atStart: true, atEnd: true });
        });

        it('keeps reporting the end of the book from a relocate that names no section', async () => {
            await openBookAsync();
            relocate({ section: LAST_SECTION, fraction: 1 });
            relocate({});

            expect(listStatesSent().map((state) => state.atEnd)).toEqual([true, true]);
        });

        describe('preloading the neighbours', () => {
            let preloadPrev: jest.SpyInstance;
            let preloadNext: jest.SpyInstance;

            beforeEach(() => {
                preloadPrev = jest.spyOn(FoliatePreloadDataSource.prototype, 'startPreloadPrevAsync')
                    .mockResolvedValue(undefined);
                preloadNext = jest.spyOn(FoliatePreloadDataSource.prototype, 'startPreloadNextAsync')
                    .mockResolvedValue(undefined);
            });

            it.each([
                [1, true], [5, true], [6, false],
            ])('from page %i of 12 asks for the previous section: %s', async (page, asks) => {
                await openBookAsync();
                paginateAt(page, 12);

                relocate({ section: MIDDLE_SECTION });

                expect(preloadPrev.mock.calls).toEqual(asks ? [[1]] : []);
            });

            it.each([
                [12, true], [7, true], [6, false], [1, false],
            ])('from page %i of 12 asks for the next section: %s', async (page, asks) => {
                await openBookAsync();
                paginateAt(page, 12);

                relocate({ section: MIDDLE_SECTION });

                expect(preloadNext.mock.calls).toEqual(asks ? [[1]] : []);
            });

            it('asks for neither neighbour from a relocate that names no section', async () => {
                await openBookAsync();
                paginateAt(1, 12);

                relocate({});

                expect(preloadPrev).not.toHaveBeenCalled();
                expect(preloadNext).not.toHaveBeenCalled();
            });

            it('warns, and carries on, when the previous section cannot be preloaded', async () => {
                const cause = new Error('no prev');
                preloadPrev.mockRejectedValue(cause);
                const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
                await openBookAsync();
                paginateAt(1, 12);

                relocate({ section: MIDDLE_SECTION });
                await Promise.resolve();

                expect(warn).toHaveBeenCalledWith('[Preload] window-edge prev trigger failed', cause);
                expect(listSentOf('setState')).toHaveLength(1);
            });

            it('warns, and carries on, when the next section cannot be preloaded', async () => {
                const cause = new Error('no next');
                preloadNext.mockRejectedValue(cause);
                const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
                await openBookAsync();
                paginateAt(12, 12);

                relocate({ section: MIDDLE_SECTION });
                await Promise.resolve();

                expect(warn).toHaveBeenCalledWith('[Preload] window-edge next trigger failed', cause);
                expect(listSentOf('setState')).toHaveLength(1);
            });
        });

        it('is not at the start of the book when a relocate names no section', async () => {
            await openBookAsync();
            paginateAt(1, 10);

            relocate({});

            expect(listStatesSent()[0].atStart).toBe(false);
        });

        it('restarts a running layout settle on a relocate, so layoutSettled goes after the last move', async () => {
            await openBookAsync();
            flutter.sendSetFontSize(20);

            jest.advanceTimersByTime(100);
            relocate({});
            await jest.advanceTimersByTimeAsync(100);

            expect(listSentOf('layoutSettled')).toHaveLength(0);

            await jest.advanceTimersByTimeAsync(160);

            expect(listSentOf('layoutSettled')).toHaveLength(1);
        });

        it('starts no layout settle from a relocate alone', async () => {
            await openBookAsync();

            relocate({});
            await jest.advanceTimersByTimeAsync(1000);

            expect(listSentOf('layoutSettled')).toHaveLength(0);
        });

        it('ignores a relocate of a view that is not the one in viewport', async () => {
            await openBookAsync();

            relocate({}, createdViews[1]);

            expect(listSentOf('setState')).toHaveLength(0);
        });

        it('lets the reading aid re-window the page after a relocate', async () => {
            const handlePageChanged = jest.spyOn(ReadingAidService.prototype, 'handlePageChanged');
            await openBookAsync();

            relocate({});

            expect(handlePageChanged).toHaveBeenCalledTimes(1);
        });

        it('reports an empty breadcrumb when the location is before the first table-of-contents entry', async () => {
            await openBookAsync();

            relocate({ tocItem: undefined });

            expect(listStatesSent()[0].breadcrumb).toBe('');
        });
    });

    describe('goto', () => {
        let log: jest.SpyInstance;

        beforeEach(() => {
            log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
        });

        it('fails on an empty destination without asking foliate', async () => {
            await expect(bridge.gotoAsync('')).resolves.toBe(false);

            expect(log).toHaveBeenCalledWith('[Goto] FAILED: empty destination');
            expect(findActiveView().resolveNavigation).not.toHaveBeenCalled();
        });

        it('logs the destination and the section foliate resolved it to', async () => {
            findActiveView().resolveNavigation.mockReturnValue({ index: 3 });

            await bridge.gotoAsync('epubcfi(/6/8)');

            expect(log).toHaveBeenCalledWith('[Goto] called, destination:', 'epubcfi(/6/8)');
            expect(log).toHaveBeenCalledWith('[Goto] resolveNavigation result:', { index: 3 });
            expect(log).toHaveBeenCalledWith('[Goto] calling view.goTo...');
            expect(log).toHaveBeenCalledWith('[Goto] SUCCESS via goTo');
        });

        it('logs a destination foliate resolved to nothing as null', async () => {
            findActiveView().resolveNavigation.mockReturnValue(null);

            await bridge.gotoAsync('nowhere.xhtml');

            expect(log).toHaveBeenCalledWith('[Goto] resolveNavigation result:', null);
            expect(log).toHaveBeenCalledWith('[Goto] FAILED: could not resolve destination');
        });

        it('takes a section foliate resolved to the sentinel -1 for unresolved and finds it by its file name', async () => {
            findActiveView().resolveNavigation.mockReturnValue({ index: -1 });
            findActiveView().book.sections = [new FakeBookSection('OEBPS/a.xhtml'), new FakeBookSection('OEBPS/b.xhtml')];

            await expect(bridge.gotoAsync('OEBPS/b.xhtml')).resolves.toBe(true);

            expect(findActiveView().goTo).toHaveBeenCalledTimes(1);
            expect(findActiveView().goTo).toHaveBeenCalledWith(1);
            expect(log).toHaveBeenCalledWith('[Goto] SUCCESS via section index fallback');
        });

        it('logs a jump to a progress fraction', async () => {
            findActiveView().resolveNavigation.mockReturnValue(null);

            await bridge.gotoAsync('0.25');

            expect(log).toHaveBeenCalledWith('[Goto] SUCCESS via goToFraction');
        });

        it('fails, logging the cause, when foliate throws', async () => {
            const cause = new Error('boom');
            findActiveView().goTo.mockRejectedValue(cause);

            await expect(bridge.gotoAsync('epubcfi(/6/4)')).resolves.toBe(false);

            expect(log).toHaveBeenCalledWith('[Goto] FAILED with error:', cause);
            expect(listSentOf('paintConfirmed')).toHaveLength(0);
        });

        it('logs the CFI a confirmed paint carries', async () => {
            await bridge.gotoAsync('epubcfi(/6/4)');

            expect(log).toHaveBeenCalledWith('[PaintConfirmed] sending, cfi:', '');
        });
    });

    describe('Flutter\'s layout settings', () => {
        let log: jest.SpyInstance;
        let warn: jest.SpyInstance;

        beforeEach(() => {
            log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
            warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        });

        it.each([
            ['spread', 2],
            ['single', 1],
        ])('logs the column count %s sets', (mode, count) => {
            // A first `single` is the mode the reader starts in.
            flutter.sendSetSpreadMode({ mode: 'spread' as never });
            log.mockClear();

            flutter.sendSetSpreadMode({ mode: mode as never });

            if (mode === 'spread') {
                expect(log).not.toHaveBeenCalled();
            } else {
                expect(log).toHaveBeenCalledWith(`[SpreadMode] setting max-column-count=${count}`);
            }
        });

        it('logs the spread column count', () => {
            flutter.sendSetSpreadMode({ mode: 'spread' as never });

            expect(log).toHaveBeenCalledWith('[SpreadMode] setting max-column-count=2');
        });

        it.each([
            [Number.NaN], [Number.POSITIVE_INFINITY], [0], [-1], [-720],
        ])('refuses %p pixels, warns and broadcasts nothing', (pixels) => {
            const broadcast = jest.spyOn(FoliatePreloadDataSource.prototype, 'broadcastMaxInlineSize');

            flutter.sendSetMaxInlineSize({ pixels });

            expect(warn).toHaveBeenCalledWith(`[MaxInlineSize] invalid pixels: ${pixels}`);
            expect(broadcast).not.toHaveBeenCalled();
        });

        it('takes a positive pixel size, broadcasts it and logs it', () => {
            const broadcast = jest.spyOn(FoliatePreloadDataSource.prototype, 'broadcastMaxInlineSize');

            flutter.sendSetMaxInlineSize({ pixels: 720 });

            expect(warn).not.toHaveBeenCalled();
            expect(broadcast).toHaveBeenCalledWith('720px');
            expect(log).toHaveBeenCalledWith('[MaxInlineSize] set max-inline-size=720');
        });

        it('takes the smallest size a pixel allows', () => {
            const broadcast = jest.spyOn(FoliatePreloadDataSource.prototype, 'broadcastMaxInlineSize');

            flutter.sendSetMaxInlineSize({ pixels: 0.5 });

            expect(broadcast).toHaveBeenCalledWith('0.5px');
        });
    });

    describe('the layout-settled message', () => {
        it('logs that it is sending, then sends it', async () => {
            const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);

            await graph.readerLayoutSettledService.onLayoutSettledAsync();

            expect(log).toHaveBeenCalledWith('[LayoutSettled] sending');
            expect(listSentOf('layoutSettled')).toEqual([['layoutSettled']]);
        });
    });

    describe('the paginator\'s column count', () => {
        /** What the paginator's shadow DOM holds; every part is there unless a test leaves it out. */
        class Parts {
            container: boolean = true;
            maxInlineSize: string = '720px';
            maxColumnCountSpread: string = '2';

            constructor(declared: Partial<Parts> = {}) {
                Object.assign(this, declared);
            }
        }

        function countColumnsOf({ container, maxInlineSize, maxColumnCountSpread }: Parts): number {
            const host = originalCreateElement('div');
            const shadow = host.attachShadow({ mode: 'open' });
            const top = originalCreateElement('div');
            top.id = 'top';
            top.style.setProperty('--_max-inline-size', maxInlineSize);
            top.style.setProperty('--_max-column-count-spread', maxColumnCountSpread);
            if (container) {
                const element = originalCreateElement('div');
                element.id = 'container';
                element.getBoundingClientRect = () => new DOMRect(0, 0, 1440, 0);
                top.appendChild(element);
            }
            shadow.appendChild(top);
            mockRenderer.shadowRoot = shadow;
            return bridge.getActualColumnCount();
        }

        it('is two columns when the container fits two and the cap allows them', () => {
            expect(countColumnsOf(new Parts())).toBe(2);
        });

        it('is one column without a container', () => {
            expect(countColumnsOf(new Parts({ container: false }))).toBe(1);
        });

        it('is one column without a column width', () => {
            expect(countColumnsOf(new Parts({ maxInlineSize: '' }))).toBe(1);
        });

        it('is one column without a spread cap', () => {
            expect(countColumnsOf(new Parts({ maxColumnCountSpread: '' }))).toBe(1);
        });
    });

    describe('which rects are on the visible page', () => {
        // The visible page spans [start - size, start) = [400, 800).
        function buildRect(left: number, top: number, width: number, height: number): DOMRect {
            return new DOMRect(left, top, width, height);
        }

        it.each([
            ['ends exactly where the page starts', buildRect(390, 0, 10, 10), false],
            ['ends a pixel inside the page', buildRect(391, 0, 10, 10), true],
            ['starts exactly where the page ends', buildRect(800, 0, 10, 10), false],
            ['starts a pixel before the page ends', buildRect(799, 0, 10, 10), true],
            ['has no width, inside the page', buildRect(500, 0, 0, 10), false],
            ['has a width and no height, inside the page', buildRect(500, 0, 10, 0), true],
        ])('a horizontal rect that %s is on the page: %s', (_name, subject, onPage) => {
            expect(bridge.isRectOnCurrentPage(subject)).toBe(onPage);
        });

        it.each([
            ['ends exactly where the page starts', buildRect(0, 390, 10, 10), false],
            ['ends a pixel inside the page', buildRect(0, 391, 10, 10), true],
            ['starts exactly where the page ends', buildRect(0, 800, 10, 10), false],
            ['starts a pixel before the page ends', buildRect(0, 799, 10, 10), true],
            ['has no height, inside the page', buildRect(0, 500, 10, 0), false],
            ['has a height and no width, inside the page', buildRect(0, 500, 0, 10), true],
            ['lies wholly before the page', buildRect(0, 100, 10, 10), false],
            ['lies wholly after the page', buildRect(0, 900, 10, 10), false],
        ])('a vertical-rl rect that %s is on the page: %s', (_name, subject, onPage) => {
            (bridge as any)._isVerticalRl = true;

            expect(bridge.isRectOnCurrentPage(subject)).toBe(onPage);
        });

        it('a text node on the page is on the page, one off it is not', () => {
            const doc = createSectionDocument();
            doc.body.textContent = 'text';
            const node = doc.body.firstChild!;
            const measured = jest.fn();
            // The section's own window has its own `Range`.
            (doc.defaultView as any).Range.prototype.getBoundingClientRect = measured;

            measured.mockReturnValue(buildRect(500, 0, 10, 10));
            expect(bridge.isNodeOnCurrentPage(node)).toBe(true);

            measured.mockReturnValue(buildRect(900, 0, 10, 10));
            expect(bridge.isNodeOnCurrentPage(node)).toBe(false);
        });

        it('a node is measured by a range around the node itself', () => {
            const doc = createSectionDocument();
            doc.body.append('before', doc.createElement('br'), 'text');
            const node = doc.body.lastChild!;
            const measuredRanges: Array<[Node, number, Node, number]> = [];
            (doc.defaultView as any).Range.prototype.getBoundingClientRect = function (this: Range): DOMRect {
                measuredRanges.push([this.startContainer, this.startOffset, this.endContainer, this.endOffset]);
                return buildRect(500, 0, 10, 10);
            };

            bridge.isNodeOnCurrentPage(node);

            expect(measuredRanges).toEqual([[doc.body, 2, doc.body, 3]]);
        });
    });

    describe('a page hidden from the screen', () => {
        it('confirms a paint at once, with no animation frame, while the page is hidden', async () => {
            await flutter.sendMainAsync({});
            mockSend.mockClear();
            jest.spyOn(document, 'hidden', 'get').mockReturnValue(true);
            const frame = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);

            await bridge.gotoAsync('epubcfi(/6/4)');

            expect(frame).not.toHaveBeenCalled();
            expect(listSentOf('paintConfirmed')).toHaveLength(1);
        });
    });

    describe('the writing mode', () => {
        it('reports a vertical-rl section to Flutter and answers isVerticalRl from it', async () => {
            await flutter.sendMainAsync({});
            mockSend.mockClear();
            const doc = createSectionDocument();
            doc.body.style.writingMode = 'vertical-rl';

            loadSectionInView(doc);

            expect(listSentOf('setWritingMode')).toEqual([['setWritingMode', { isVerticalRl: true }]]);
            expect(bridge.isVerticalRl).toBe(true);
        });

        it('is not vertical before any section says so', () => {
            expect(bridge.isVerticalRl).toBe(false);
        });
    });
});
