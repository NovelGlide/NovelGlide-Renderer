// Mock foliate-js view.js.
jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

// Mock the entry loader: the book-open service builds every book through it, and asks it
// which sections' documents were refused. Each test gets the loader stubbed in
// `beforeEach`, answering "none refused" unless the test says otherwise.
const mockRenderer = new FakeFoliateRenderer();

// `FoliatePreloadDataSource` creates 3 `<foliate-view>` instances per
// reader: active (first), prev (second), next (third). FoliateReaderRepositoryImpl handlers
// (`main`, `goto`, `prevPage`, `nextPage`, etc.) route through
// `coordinator.activeView`, which delegates to the FIRST slot. Tests must
// assert against that active slot specifically — `mockView` (kept for
// backward-compatible field-update / event-listener semantics) tracks
// the most recently created element, which is the `next` slot, not the
// active one.
//
// `createdViews` keeps every created `<foliate-view>` mock in creation
// order so each test can pick the right slot:
//
//   createdViews[0] = active slot (the one bridge handlers route to)
//   createdViews[1] = prev slot
//   createdViews[2] = next slot
//
// `mockView` is preserved as `createdViews[createdViews.length - 1]`
// (most recently created) for symmetry with how foliate's
// `customElements.define('foliate-view', ...)` would have observed
// element creation pre-coordinator. Tests that assert on the active
// view's bridge methods (open / goTo / next / prev / etc.) use
// `activeView()` instead.
let mockView: FakeFoliateViewElement;
const createdViews: FakeFoliateViewElement[] = [];

// Override document.createElement to return a real div with mock view methods.
const originalCreateElement = document.createElement.bind(document);
jest.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    if (tag === 'foliate-view') {
        const el = createFakeFoliateView(originalCreateElement, mockRenderer);
        el.setAttribute('data-testid', 'foliate-view');
        mockView = el;
        createdViews.push(el);
        return el;
    }
    return originalCreateElement(tag);
});

import { FoliatePictureLimitDataSource } from '@src/core/foliate/data/data_sources/FoliatePictureLimitDataSource';
import { FoliatePageMoveKindEnum } from '@src/core/foliate/domain/entities/FoliatePageMoveKindEnum';
import { FakeEmptyBook, FakeFoliateRenderer, createFakeFoliateView, type FakeFoliateViewElement } from '../support/FakeFoliateViewElement';
import { FakeBookSection } from '../support/FakeBookSection';
import * as fs from 'fs';
import * as path from 'path';

import type { FoliateReaderRepositoryImpl } from '@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { ColumnLayoutSpreadModeEnum } from '@src/features/column-layout/domain/entities/ColumnLayoutSpreadModeEnum';
import { ReaderLayoutSettledService } from '@src/features/reader/domain/services/ReaderLayoutSettledService';
import { FoliateChapterLoadFailureCauseEnum } from '@src/core/foliate/domain/entities/FoliateChapterLoadFailureCauseEnum';
import { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';
import { ReadAloudService } from '@src/features/read-aloud/domain/services/ReadAloudService';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { TextMarkService } from '@src/features/text-mark/domain/services/TextMarkService';
import { buildBookTextBlockDataSource } from '../support/CoreParts';
import { TextMarkLayerEnum } from '@src/features/text-mark/domain/entities/TextMarkLayerEnum';
import { TextMarkRangeEntity } from '@src/features/text-mark/domain/entities/TextMarkRangeEntity';
import { TextMarkStyleEnum } from '@src/features/text-mark/domain/entities/TextMarkStyleEnum';
import { FoliateGoToTargetEntity } from '@src/core/foliate/domain/entities/FoliateGoToTargetEntity';
import { FoliateVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateVoiceMoveEntity';
import { FakeFlutterChannelDataSource } from '../support/FakeFlutterChannelDataSource';
import { FlutterRouteCaller } from '../support/FlutterRouteCaller';
import { ReaderGraph } from '../support/ReaderGraph';
import { loadBookContentCss, loadBookLinkCss, removeCssComments } from '../support/BookContentCss';
import { readBridgeCodesOf } from '../support/BridgeCodes';
import { FakeOverlayer } from '../support/FakeOverlayer';
import { FakeLoadedContent } from '../support/FakeLoadedContent';
import { readTextsUnderDrawing } from '../support/NegativeDrawing';
import { FakeLaidOutRect, FakeLaidOutSize, FakeResizeObserverRegistry } from '../support/FakeResizeObserver';
import { layOut as layOutSection, tearDownLayout, type FakeSheet, FakeStyle, FakeLayoutOptions } from '../support/FakeLayout';
import { UNLINKED_BOOK } from '../support/LinkedBookFake';
import {
    CssRuleText,
    parseCssRules,
    findFootnoteRules,
    listFootnoteSelectors,
    listNoterefSelectors,
    findOpsPrefixOf,
    splitFootnoteBodySelector,
} from '../support/FootnoteCss';
import { SpyOverlayer } from '../support/SpyOverlayer';
import { firePointer } from '../support/FirePointer';
import { FakeBookEntryLoader } from '../support/FakeBookEntryLoader';
import type { ReadingPositionStateDto } from '@src/features/reading-position/data/data_transfer_objects/ReadingPositionStateDto';

// The parts the reader is built from; `beforeEach` builds a fresh graph, and these read its
// channel (what is sent and registered) and its blob registry (the bytes behind a `blob:` URL).
let graph: ReaderGraph;
let bookEntryLoader: FakeBookEntryLoader;
let mockSend: jest.Mock;
let mockRegister: jest.Mock;
let mockGet: jest.Mock;

/** The book the stubbed entry loader builds for every `openBookAsync()`. */
const loaderBook = new FakeEmptyBook();
const mockOpenBookAsync = jest.fn();
const mockChapterLoadFailureOf = jest.fn();

// Every book entry goes through the loader; a fetch reaching here is the book
// being read some other way, which the tests below assert never happens.
global.fetch = jest.fn() as jest.Mock;

/** The paginator of a view the test gives only a shadow root. */
class FakeShadowRenderer {
    constructor(readonly shadowRoot: ShadowRoot | null) {}
}

/** A shadow-root paginator that also lists the documents it holds: none. */
class FakeEmptyContentsShadowRenderer extends FakeShadowRenderer {
    getContents(): unknown[] {
        return [];
    }
}

/** A view whose only member is its paginator. */
class FakeShadowView {
    constructor(readonly renderer: FakeShadowRenderer) {}
}

/**
 * A chapter document whose laid-out size the test sets. Its size is what
 * `<html>` and `<body>` answer for every client, scroll, offset and
 * bounding-box size; a `ResizeObserver` hears of it only when the test
 * reports it.
 */
class FakeLaidOutChapter {
    readonly frame: HTMLIFrameElement;

    constructor(size: FakeLaidOutSize) {
        this.frame = document.createElement('iframe');
        document.body.appendChild(this.frame);
        this.resizeTo(size);
    }

    get doc(): Document {
        return this.frame.contentDocument!;
    }

    /** The document is laid out at [size] from now on. */
    resizeTo(size: FakeLaidOutSize): void {
        const rect = new FakeLaidOutRect(size);
        [this.doc.documentElement, this.doc.body].forEach((element) => {
            for (const name of ['clientWidth', 'scrollWidth', 'offsetWidth']) {
                Object.defineProperty(element, name, { configurable: true, value: size.inlineSize });
            }
            for (const name of ['clientHeight', 'scrollHeight', 'offsetHeight']) {
                Object.defineProperty(element, name, { configurable: true, value: size.blockSize });
            }
            element.getBoundingClientRect = () => rect;
        });
    }
}

/// The active view is the FIRST `<foliate-view>` the coordinator creates.
/// FoliateReaderRepositoryImpl methods (`open`, `goTo`, `goToFraction`, `next`, `prev`,
/// `init`, `resolveNavigation`) all route to this slot via
/// `coordinator.activeView` → `FoliateReaderRepositoryImpl.view` (a getter, not a field).
function findActiveView(): FakeFoliateViewElement {
    return createdViews[0];
}

describe('the reader behind Flutter\'s routes, driven through the bridge', () => {
    let flutter: FlutterRouteCaller;
    let bridge: FoliateReaderRepositoryImpl;
    const resizeObservers = new FakeResizeObserverRegistry();

    /** Lets every queued microtask and timer callback run. */
    function settle(): Promise<void> {
        return new Promise<void>(r => setTimeout(r, 0));
    }

    beforeEach(() => {
        jest.clearAllMocks();
        // The reader observes every chapter document it puts in view.
        resizeObservers.install();
        createdViews.length = 0;

        const app = document.createElement('div');
        app.id = 'app';
        document.body.appendChild(app);

        mockOpenBookAsync.mockResolvedValue(loaderBook);
        mockChapterLoadFailureOf.mockReturnValue(null);
        bookEntryLoader = new FakeBookEntryLoader(mockOpenBookAsync, mockChapterLoadFailureOf);

        // A layout change starts a 150 ms settle timer that sends
        // `layoutSettled` through the shared fake channel's `send`.
        // A real one left pending fires inside whichever case runs next and
        // adds a stray send to that case's count. Fake timers die with their
        // clock in afterEach; `advanceTimers` lets a case that never drives the
        // clock still see its frames and timeouts run.
        jest.useFakeTimers({ advanceTimers: 1 });

        graph = new ReaderGraph(bookEntryLoader as never);
        bridge = graph.foliateReaderRepository;
        flutter = graph.flutter;
        mockSend = graph.flutterChannelDataSource.sendMock;
        mockRegister = graph.flutterChannelDataSource.registerMock;
        mockGet = graph.foliateBlobDataSource.getMock;

        // Spy on addEventListener for every coordinator-created view so
        // tests can inspect listener registration on the active slot or
        // walk the full set when they need to.
        for (const v of createdViews) {
            if (!jest.isMockFunction(v.addEventListener)) {
                jest.spyOn(v, 'addEventListener');
            }
        }
    });

    afterEach(() => {
        const app = document.getElementById('app');
        if (app) {
            document.body.removeChild(app);
        }
        sectionFrames.splice(0).forEach((frame) => frame.remove());
        jest.useRealTimers();
        resizeObservers.uninstall();
    });

    /** The frames of the section documents a case made, removed after it. */
    const sectionFrames: HTMLIFrameElement[] = [];

    /** A blank section document in a frame of its own, styled by [bookCss] as the book's own stylesheet. */
    function createSectionDocument(bookCss: string | null = null): Document {
        const frame = document.createElement('iframe');
        document.body.appendChild(frame);
        sectionFrames.push(frame);
        const doc = frame.contentDocument;
        if (doc === null) {
            throw new Error('the section frame holds no document');
        }
        if (bookCss !== null) {
            const style = doc.createElement('style');
            style.textContent = bookCss;
            doc.head.appendChild(style);
        }
        return doc;
    }

    /** Has the view in viewport load [doc], as foliate does when it puts a section in view. */
    function loadSectionInView(doc: Document): void {
        findActiveView().book = new FakeEmptyBook([new FakeBookSection('a.xhtml')]);
        // The stubbed paginator has no shadow root holding `#container`, which
        // the reader reports as an error each time a section is put in view.
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        findActiveView().dispatchEvent(new CustomEvent('load', { detail: { doc, index: 0 } }));
        consoleErrorSpy.mockRestore();
    }

    /** The stylesheet text last handed to the sections' paginators. */
    function readLastHandedCss(): string {
        const { calls } = mockRenderer.setStyles.mock;
        expect(calls.length).toBeGreaterThan(0);
        const handedCss: unknown = calls[calls.length - 1][0];
        expect(typeof handedCss).toBe('string');
        return handedCss as string;
    }

    /** Opens the book, puts a section in view and returns the stylesheet text the sections were handed. */
    async function openBookAndReadHandedCss(): Promise<string> {
        await flutter.sendMainAsync({});
        loadSectionInView(createSectionDocument());
        return readLastHandedCss();
    }

    describe('startup', () => {
        it('should register communication routes', () => {
            const routes = graph.flutter.listRegisteredRoutes();

            expect(routes).toContain('main');
            expect(routes).toContain('prevPage');
            expect(routes).toContain('nextPage');
            expect(routes).toContain('goto');
            expect(routes).toContain('setFontColor');
            expect(routes).toContain('setFontSize');
            expect(routes).toContain('setLineHeightScale');
        });

        // The page colour is there for the negative mark alone, so it is the
        // text-mark service's (CLAUDE.md §Services).
        describe('the page colour is not the reader\'s', () => {
            it('leaves Flutter\'s page colour route to the text-mark service', () => {
                const channel = new FakeFlutterChannelDataSource();
                graph.buildRouteServices(channel);
                const routes = channel.registerMock.mock.calls.map((call: unknown[]) => call[0]);

                expect(routes).not.toContain('setPageColor');
            });

            it('holds no page colour of its own', () => {
                for (const service of graph.buildRouteServices(new FakeFlutterChannelDataSource())) {
                    expect(['pageColor', '_pageColor', 'setPageColor'].filter((member) => member in service)).toEqual([]);
                }
            });
        });
    });

    describe('BookOpenService opens the book', () => {
        it('should send loadDone after initialization', async () => {
            await flutter.sendMainAsync({ destination: null });

            expect(mockSend).toHaveBeenCalledWith('loadDone');
        });

        it('opens the active slot with the book the entry loader builds, '
            + 'never fetching the book itself', async () => {
            await flutter.sendMainAsync({});

            // FoliateReaderRepositoryImpl handlers route through `coordinator.activeView`,
            // which is the first slot the coordinator created.
            expect(findActiveView().open).toHaveBeenCalledWith(loaderBook);
            expect(global.fetch).not.toHaveBeenCalled();
        });

        it('hands the preload slots an opener that builds the book over the '
            + 'same entry loader', async () => {
            const setBookOpener = jest.spyOn(FoliatePreloadDataSource.prototype, 'setBookOpener');
            try {
                await flutter.sendMainAsync({});

                expect(setBookOpener).toHaveBeenCalledTimes(1);
                const openBookAsync = setBookOpener.mock.calls[0][0];
                mockOpenBookAsync.mockClear();
                await expect(openBookAsync()).resolves.toBe(loaderBook);
                expect(mockOpenBookAsync).toHaveBeenCalledTimes(1);
            } finally {
                setBookOpener.mockRestore();
            }
        });

        it('sends loadFailed when the entry listing cannot be fetched', async () => {
            bookEntryLoader.fetchListingAsync.mockRejectedValueOnce(new Error('HTTP 422'));

            await flutter.sendMainAsync({});

            expect(mockSend).toHaveBeenCalledWith('loadFailed');
            expect(mockSend).not.toHaveBeenCalledWith('loadDone');
            expect(findActiveView().open).not.toHaveBeenCalled();
        });

        it('should register relocate and load event listeners on every '
            + 'coordinator slot (active, prev, next) — listeners filter on '
            + 'the active view internally, but registration is per-view via '
            + '`coordinator.addSlotCreatedListener`', async () => {
            await flutter.sendMainAsync({});

            // FoliateReaderRepositoryImpl registers `_onSlotCreated` for
            // every slot via `addSlotCreatedListener`. Each existing slot gets
            // the listener invoked once at registration time, attaching
            // `relocate` + `load` listeners. Walk every created view
            // and verify both event types are listened on it.
            for (const v of createdViews) {
                const eventTypes = v.addEventListener.mock.calls.map(
                    (call: any[]) => call[0]
                );
                expect(eventTypes).toContain('relocate');
                expect(eventTypes).toContain('load');
            }
        });

        it('[#53] limits the pictures of a section foliate has just laid out, '
            + 'in any slot, but not on a fixed-layout page', async () => {
            const watchPictures = jest.spyOn(
                FoliatePictureLimitDataSource.prototype,
                'watchPictures',
            ).mockImplementation(() => undefined);
            await flutter.sendMainAsync({});

            for (const v of createdViews) {
                v.dispatchEvent(new CustomEvent('create-overlay', { detail: { index: 0 } }));
                expect(watchPictures).toHaveBeenLastCalledWith(v.renderer);
            }
            watchPictures.mockClear();
            createdViews[0].isFixedLayout = true;
            createdViews[0].dispatchEvent(new CustomEvent('create-overlay', { detail: { index: 0 } }));

            expect(watchPictures).not.toHaveBeenCalled();
            watchPictures.mockRestore();
        });

        it('should navigate to destination on the active slot when '
            + 'provided', async () => {
            await flutter.sendMainAsync({ destination: 'epubcfi(/6/4)' });

            expect(findActiveView().goTo).toHaveBeenCalledWith('epubcfi(/6/4)');
        });

        it('should init the active slot with showTextStart when no '
            + 'destination', async () => {
            await flutter.sendMainAsync({});

            expect(findActiveView().init).toHaveBeenCalledWith({
                showTextStart: true,
            });
        });
    });

    describe('chapter load failures', () => {
        const SECTION = 'OEBPS/第二章.xhtml';

        function listSentRoutes(): string[] {
            return mockSend.mock.calls.map((call: any[]) => call[0]);
        }

        /**
         * Fires `load` on [view] for its book's section 1, as foliate does
         * when a view shows a section — and as the coordinator replays it on
         * the slot it promotes to active.
         */
        function fireSectionLoad(view: any, index = 1): void {
            view.dispatchEvent(new CustomEvent('load', {
                detail: { doc: createSectionDocument(), index },
            }));
        }

        function listChapterLoadFailedSends(): unknown[][] {
            return mockSend.mock.calls
                .filter((call: any[]) => call[0] === 'chapterLoadFailed');
        }

        beforeEach(() => {
            for (const view of createdViews) {
                view.book = new FakeEmptyBook([new FakeBookSection('OEBPS/第一章.xhtml'), new FakeBookSection(SECTION)]);
            }
        });

        it('tells Flutter the cause when the active view shows a section whose '
            + 'document was refused', async () => {
            await flutter.sendMainAsync({});
            mockChapterLoadFailureOf.mockReturnValue(FoliateChapterLoadFailureCauseEnum.TooLarge);

            fireSectionLoad(findActiveView());

            expect(mockChapterLoadFailureOf).toHaveBeenCalledWith(findActiveView().book, SECTION);
            expect(mockSend).toHaveBeenCalledWith('chapterLoadFailed', { cause: 'tooLarge' });
        });

        it('says nothing when the section shown loaded', async () => {
            await flutter.sendMainAsync({});

            fireSectionLoad(findActiveView());

            expect(mockChapterLoadFailureOf).toHaveBeenCalledWith(findActiveView().book, SECTION);
            expect(listSentRoutes()).not.toContain('chapterLoadFailed');
        });

        it('says nothing while a refused section only sits in a preload slot — '
            + 'nothing of it is on screen', async () => {
            await flutter.sendMainAsync({});
            mockChapterLoadFailureOf.mockReturnValue(FoliateChapterLoadFailureCauseEnum.Damaged);

            fireSectionLoad(createdViews[2]);

            expect(listSentRoutes()).not.toContain('chapterLoadFailed');
        });

        it('holds the opening chapter\'s refusal until after loadDone, and '
            + 'sends it once', async () => {
            mockChapterLoadFailureOf.mockReturnValue(FoliateChapterLoadFailureCauseEnum.UnsupportedCompression);
            findActiveView().init.mockImplementationOnce(async () => {
                fireSectionLoad(findActiveView());
            });

            await flutter.sendMainAsync({});

            const routes = listSentRoutes();
            expect(routes.filter((r) => r === 'chapterLoadFailed')).toHaveLength(1);
            expect(routes.indexOf('chapterLoadFailed')).toBeGreaterThan(routes.indexOf('loadDone'));
            expect(mockSend).toHaveBeenCalledWith(
                'chapterLoadFailed',
                { cause: 'unsupportedCompression' },
            );
        });

        it('tells each refused chapter once: going back to one says nothing '
            + 'more', async () => {
            await flutter.sendMainAsync({});
            mockChapterLoadFailureOf.mockReturnValueOnce(FoliateChapterLoadFailureCauseEnum.Damaged).mockReturnValueOnce(FoliateChapterLoadFailureCauseEnum.TooLarge)
                .mockReturnValue(FoliateChapterLoadFailureCauseEnum.Damaged);

            fireSectionLoad(findActiveView());
            fireSectionLoad(findActiveView(), 0);
            fireSectionLoad(findActiveView());
            fireSectionLoad(findActiveView(), 0);

            expect(listChapterLoadFailedSends()).toEqual([
                ['chapterLoadFailed', { cause: 'damaged' }],
                ['chapterLoadFailed', { cause: 'tooLarge' }],
            ]);
        });

        it('counts the opening chapter told at loadDone as told', async () => {
            mockChapterLoadFailureOf.mockReturnValue(FoliateChapterLoadFailureCauseEnum.Unreadable);
            findActiveView().init.mockImplementationOnce(async () => {
                fireSectionLoad(findActiveView());
            });
            await flutter.sendMainAsync({});

            fireSectionLoad(findActiveView());

            expect(listChapterLoadFailedSends()).toEqual([
                ['chapterLoadFailed', { cause: 'unreadable' }],
            ]);
        });

        it('tells a refused chapter that was once shown loaded', async () => {
            await flutter.sendMainAsync({});
            fireSectionLoad(findActiveView());
            mockChapterLoadFailureOf.mockReturnValue(FoliateChapterLoadFailureCauseEnum.TooLarge);

            fireSectionLoad(findActiveView());

            expect(listChapterLoadFailedSends()).toEqual([
                ['chapterLoadFailed', { cause: 'tooLarge' }],
            ]);
        });

        it('drops a held refusal when the book fails to open — the full-page '
            + 'error says it', async () => {
            mockChapterLoadFailureOf.mockReturnValue(FoliateChapterLoadFailureCauseEnum.Damaged);
            findActiveView().init.mockImplementationOnce(async () => {
                fireSectionLoad(findActiveView());
                throw new Error('open failed');
            });

            await flutter.sendMainAsync({});

            expect(listSentRoutes()).toContain('loadFailed');
            expect(listSentRoutes()).not.toContain('chapterLoadFailed');
        });
    });

    describe('gotoAsync', () => {
        it('should call view.goTo on the active slot with CFI '
            + 'destination', async () => {
            await bridge.gotoAsync('epubcfi(/6/4)', FoliatePageMoveKindEnum.Jump);

            expect(findActiveView().goTo).toHaveBeenCalledWith('epubcfi(/6/4)');
        });

        it('should call goToFraction on the active slot with numeric '
            + 'string', async () => {
            // foliate resolves no chapter from a bare number.
            findActiveView().resolveNavigation.mockReturnValue(null);

            const result = await bridge.gotoAsync('0.5', FoliatePageMoveKindEnum.Jump);

            expect(result).toBe(true);
            expect(findActiveView().goToFraction).toHaveBeenCalledWith(0.5);
            expect(mockSend).toHaveBeenCalledWith('navigationLanded', expect.anything());
        });

        it('should read a bare whole number as a progress fraction', async () => {
            findActiveView().resolveNavigation.mockReturnValue(null);

            await bridge.gotoAsync('1', FoliatePageMoveKindEnum.Jump);

            expect(findActiveView().goToFraction).toHaveBeenCalledWith(1);
        });

        it.each(['1.xhtml', 'x.5'])(
            'should fail on %s, which names no chapter and is not a bare number',
            async (destination) => {
                findActiveView().resolveNavigation.mockReturnValue(null);
                findActiveView().book.sections = [new FakeBookSection('OEBPS/cover.xhtml')];

                const result = await bridge.gotoAsync(destination, FoliatePageMoveKindEnum.Jump);

                expect(result).toBe(false);
                expect(findActiveView().goToFraction).not.toHaveBeenCalled();
            },
        );

        it('should go to a chapter whose file name starts with digits, not '
            + 'read it as a progress fraction', async () => {
            // parseFloat reads `001.xhtml` as 1 — the end of the book.
            const result = await bridge.gotoAsync('001.xhtml', FoliatePageMoveKindEnum.Jump);

            expect(result).toBe(true);
            expect(findActiveView().goToFraction).not.toHaveBeenCalled();
            expect(findActiveView().goTo).toHaveBeenCalledWith('001.xhtml');
        });

        it('should reach a digit-led file name foliate cannot resolve through '
            + 'the section fallback', async () => {
            findActiveView().resolveNavigation.mockReturnValue(null);
            findActiveView().book.sections = [
                new FakeBookSection('OEBPS/cover.xhtml'),
                new FakeBookSection('OEBPS/1-intro.xhtml'),
            ];

            const result = await bridge.gotoAsync('1-intro.xhtml', FoliatePageMoveKindEnum.Jump);

            expect(result).toBe(true);
            expect(findActiveView().goToFraction).not.toHaveBeenCalled();
            expect(findActiveView().goTo).toHaveBeenCalledWith(1);
        });

        it('should read a bare leading-dot number as a progress fraction',
            async () => {
                findActiveView().resolveNavigation.mockReturnValue(null);

                await bridge.gotoAsync('.25', FoliatePageMoveKindEnum.Jump);

                expect(findActiveView().goToFraction).toHaveBeenCalledWith(0.25);
            });

        it('should go to a chapter whose file name is a bare number, not read '
            + 'it as a progress fraction', async () => {
            findActiveView().resolveNavigation.mockReturnValue(null);
            findActiveView().book.sections = [
                new FakeBookSection('cover.xhtml'),
                new FakeBookSection('001'),
            ];

            const result = await bridge.gotoAsync('001', FoliatePageMoveKindEnum.Jump);

            expect(result).toBe(true);
            expect(findActiveView().goToFraction).not.toHaveBeenCalled();
            expect(findActiveView().goTo).toHaveBeenCalledWith(1);
        });

        it('should still hand foliate a CFI whose element id carries a bare '
            + '`%`, which foliate resolves without decoding', async () => {
            const result = await bridge.gotoAsync('epubcfi(/6/4!/4[p50%]/2)', FoliatePageMoveKindEnum.Jump);

            expect(result).toBe(true);
            expect(findActiveView().resolveNavigation)
                .toHaveBeenCalledWith('epubcfi(/6/4!/4[p50%]/2)');
            expect(findActiveView().goTo).toHaveBeenCalledWith('epubcfi(/6/4!/4[p50%]/2)');
        });

        it('should reach a file name foliate cannot decode without handing it '
            + 'to foliate, which would log the name to the host', async () => {
            // foliate's section id went through decodeURI once: the book's
            // `100%25.xhtml` is `100%.xhtml` here.
            findActiveView().book.sections = [
                new FakeBookSection('OEBPS/cover.xhtml'),
                new FakeBookSection('OEBPS/100%.xhtml'),
            ];

            const result = await bridge.gotoAsync('100%.xhtml', FoliatePageMoveKindEnum.Jump);

            expect(result).toBe(true);
            expect(findActiveView().resolveNavigation).not.toHaveBeenCalled();
            expect(findActiveView().goTo).toHaveBeenCalledWith(1);
        });

        it('should do nothing with empty destination', async () => {
            await bridge.gotoAsync('', FoliatePageMoveKindEnum.Jump);

            expect(findActiveView().goTo).not.toHaveBeenCalled();
            expect(findActiveView().goToFraction).not.toHaveBeenCalled();
        });

        it('should reach the section a decoded Dart file name names when '
            + 'foliate cannot resolve it', async () => {
            // foliate keeps `%26` / `%23` / `%3F` in its section id; Dart
            // sends the name decoded and relative to the package document.
            findActiveView().resolveNavigation.mockReturnValue(null);
            findActiveView().book.sections = [
                new FakeBookSection('OEBPS/cover.xhtml'),
                new FakeBookSection('OEBPS/a%26b%23c%3Fd.xhtml'),
            ];

            const result = await bridge.gotoAsync('a&b#c?d.xhtml', FoliatePageMoveKindEnum.Jump);

            expect(result).toBe(true);
            expect(findActiveView().goTo).toHaveBeenCalledWith(1);
        });

        it('a link is not matched by file name, and resolves as not reached', async () => {
            findActiveView().resolveNavigation.mockReturnValue(null);
            findActiveView().book.sections = [new FakeBookSection('OEBPS/cover.xhtml')];

            await expect(bridge.gotoAsync('cover.xhtml', FoliatePageMoveKindEnum.LinkJump)).resolves.toBe(false);

            expect(findActiveView().goTo).not.toHaveBeenCalled();
        });

        it('should fail when no section carries the file name', async () => {
            findActiveView().resolveNavigation.mockReturnValue(null);
            findActiveView().book.sections = [new FakeBookSection('OEBPS/cover.xhtml')];

            const result = await bridge.gotoAsync('missing.xhtml', FoliatePageMoveKindEnum.Jump);

            expect(result).toBe(false);
            expect(findActiveView().goTo).not.toHaveBeenCalled();
        });
    });

    describe('setState chapterIdentifier', () => {
        it('should report the TOC entry as a decoded file name without its '
            + 'fragment, and an entry that links nowhere as empty', async () => {
            // BookOpenService, opening the book, attaches the relocate listener to every slot.
            await flutter.sendMainAsync({});
            mockSend.mockClear();
            function relocate(tocItem: unknown): void {
                findActiveView().dispatchEvent(new CustomEvent('relocate', {
                    detail: { cfi: 'epubcfi(/6/4)', fraction: 0.1, tocItem },
                }));
            }
            function listReported(): unknown[] {
                return mockSend.mock.calls
                    .filter((c: unknown[]) => c[0] === 'setState')
                    .map((c: unknown[]) => (c[1] as ReadingPositionStateDto).chapterIdentifier);
            }

            relocate({ label: 'Q & A', href: 'OEBPS/q%26a%23b.xhtml#part-2' });
            relocate({ label: 'Heading only', href: null });
            // A location before the first TOC entry carries no tocItem at all.
            relocate(undefined);

            expect(listReported()).toEqual(['OEBPS/q&a#b.xhtml', '', '']);
        });
    });

    describe('read-aloud and narration marks', () => {
        // A section frame with no read-aloud mark drawn in it keeps no
        // background of its own: the transparent WebView shows the page
        // Flutter paints, so a theme change leaves no seam.
        describe('the background of a section frame with no mark', () => {
            it('a section loaded in view, or by a preload slot, with no read-aloud mark: '
                + 'its frame has no inline background', async () => {
                await flutter.sendMainAsync({});
                const inView = createSectionDocument();
                const preloaded = createSectionDocument();

                loadSectionInView(inView);
                createdViews[1].dispatchEvent(new CustomEvent('load', { detail: { doc: preloaded, index: 0 } }));

                expect([inView, preloaded].map((doc) => (doc.defaultView!.frameElement as HTMLElement)
                    .style.getPropertyValue('background-color'))).toEqual(['', '']);
            });
        });

        // The mark rules are in a stylesheet file of their own; the reader hands
        // the sections the file's compiled text itself, as webpack (here jest's
        // sass transform) hands it over.
        describe('the book-content stylesheet', () => {
            /** The book-content stylesheet as written. */
            function readBookContentSass(): string {
                return fs.readFileSync(path.join(__dirname, '../../src/sass/book-content.sass'), 'utf8');
            }

            it('turns iOS text autosizing off, so the font size is the one set (gotcha #38)', async () => {
                const css = await openBookAndReadHandedCss();

                expect(css).toMatch(/html\s*\{[^}]*-webkit-text-size-adjust: 100% !important;/);
                expect(css).toMatch(/html\s*\{[^}]*[^-]text-size-adjust: 100% !important;/);
            });

            it('writes no colour of its own', () => {
                const sass = readBookContentSass();

                expect(sass).not.toMatch(/#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i);
            });

            // The read-aloud mark is the negative on foliate's overlayer, the
            // same on every engine; the stylesheet paints none
            // of it.
            it('has no ::highlight() rule for the read-aloud layer, in the file or in what the '
                + 'sections are handed', async () => {
                const css = await openBookAndReadHandedCss();

                expect(readBookContentSass()).not.toContain('::highlight(ng-read-aloud)');
                expect(css).toContain(loadBookContentCss());
                expect(css).not.toMatch(/::highlight\(ng-read-aloud\)/);
            });

            it('has no rule for a class or an attribute of the read-aloud layer, '
                + 'and no narration colour variable', async () => {
                const css = await openBookAndReadHandedCss();

                // The selectors only: a comment may say what the rules are not.
                expect(parseCssRules(css).map((rule) => rule.selector).filter((selector) => /ng-read-aloud/.test(selector)))
                    .toEqual([]);
                expect(css).not.toContain('--narration-highlight');
            });

            describe('every rule of the book\'s documents in the stylesheet', () => {
                /** What the compiled stylesheet declares for [selector], over every rule that selector is in, sorted. */
                function findCssDeclarations(selector: string): string[] {
                    return parseCssRules(loadBookContentCss())
                        .filter((rule) => rule.selector === selector)
                        .flatMap((rule) => rule.declarations.split(';'))
                        .map((declaration) => declaration.trim())
                        .filter((declaration) => declaration !== '')
                        .sort();
                }

                /** The reader's multiple, no less than 1, of the book's line height or of [floor] when that is more. */
                function buildLineHeightFloorDeclaration(floor: string): string {
                    return `line-height: calc(max(var(--reader-book-line-height), ${floor}) `
                        + '* max(var(--reader-line-scale), 1) * var(--reader-reading-room)) !important';
                }

                const LINE_HEIGHT_DECLARATION = 'line-height: calc(var(--reader-book-line-height) '
                    + '* var(--reader-line-scale)) !important';
                const OFFSET_LINE_HEIGHT_DECLARATION = buildLineHeightFloorDeclaration('2em + var(--reader-ruby-offset)');

                const LINK_SELECTOR = 'a:where(:not([data-reader-book-color])):where(:not([data-reader-book-color] *))';
                const JUSTIFIED_DECLARATIONS = [
                    'text-align: justify !important',
                    'hyphens: auto !important',
                    '-webkit-hyphens: auto !important',
                ];

                it.each<[string, string[]]>([
                    // Of no weight, so any rule of the book's wins.
                    [':where(html)', [
                        '--reader-book-line-height: 1.5em', '--reader-font-scale: 1', '--reader-reading-room: 1',
                    ]],
                    ['sup', ['--reader-reading-room: 0']],
                    ['sub', ['--reader-reading-room: 0']],
                    ['body *', [LINE_HEIGHT_DECLARATION]],
                    [':where(html:not(.reader-book-color)) body', ['color: var(--reader-font-color) !important']],
                    ['body', [
                        'font-size: var(--reader-font-size) !important',
                        LINE_HEIGHT_DECLARATION,
                        // WebKit's own initial value, over foliate's on the root (gotcha #52).
                        '-webkit-line-box-contain: block inline replaced !important',
                    ]],
                    ['html.reader-close-lines:not(.reader-reading-aid):not(.reader-reading-aid-zhuyin):not(.reader-ruby) body', [
                        '-webkit-line-box-contain: block glyphs replaced !important',
                    ]],
                    ['html.reader-reading-aid body', [buildLineHeightFloorDeclaration('2em')]],
                    ['html.reader-reading-aid body *', [buildLineHeightFloorDeclaration('2em')]],
                    ['html.reader-reading-aid-zhuyin', ['--reader-zhuyin-character-scale: 1.65']],
                    ['html.reader-reading-aid.reader-ruby-offset body', [OFFSET_LINE_HEIGHT_DECLARATION]],
                    ['html.reader-reading-aid.reader-ruby-offset body *', [OFFSET_LINE_HEIGHT_DECLARATION]],
                    ['html.reader-reading-aid-zhuyin body', [
                        buildLineHeightFloorDeclaration('1.8em'),
                        'letter-spacing: 0.65em !important',
                    ]],
                    ['html.reader-reading-aid-zhuyin body *', [
                        buildLineHeightFloorDeclaration('1.8em'),
                        'letter-spacing: 0.65em !important',
                    ]],
                    ['html.reader-ruby body', [buildLineHeightFloorDeclaration('2em')]],
                    ['html.reader-ruby body *', [buildLineHeightFloorDeclaration('2em')]],
                    ['html.reader-ruby.reader-ruby-offset body', [OFFSET_LINE_HEIGHT_DECLARATION]],
                    ['html.reader-ruby.reader-ruby-offset body *', [OFFSET_LINE_HEIGHT_DECLARATION]],
                    // Only for WebKit, as the test of -webkit-line-box-contain below checks.
                    ['html.reader-ruby:not(.reader-ruby-offset) body rt', [
                        'padding-bottom: max(0em, var(--reader-ruby-shift))',
                        'margin-bottom: min(0em, var(--reader-ruby-shift))',
                        'margin-top: -2em',
                    ]],
                    ['html.reader-ruby.reader-ruby-offset body rt', [
                        'margin-right: -2em',
                        'padding-left: max(0em, var(--reader-ruby-shift))',
                        'margin-left: min(0em, var(--reader-ruby-shift))',
                    ]],
                    ['html.reader-ruby.reader-ruby-offset:not(.reader-reading-aid) body', [
                        'position: relative',
                        'right: calc(var(--reader-ruby-offset) / 2)',
                    ]],
                    ['html:lang(zh)', [
                        '--reader-ruby-offset: 0em !important',
                    ]],
                    ['html', ['-webkit-text-size-adjust: 100% !important', 'text-size-adjust: 100% !important']],
                    ['rt', [
                        'font-size: 0.5em',
                        'user-select: none',
                    ]],
                    [':where([data-reader-book-color])', ['color: var(--reader-book-font-color)']],
                    // jsdom resolves no `inherit`, so only these rows hold what a link's colour is.
                    [LINK_SELECTOR, ['color: inherit !important']],
                    [':where([data-reader-book-color] a:not([data-reader-book-color]))', ['color: inherit']],
                    ['html.reader-justified p', JUSTIFIED_DECLARATIONS],
                    ['html.reader-justified li', JUSTIFIED_DECLARATIONS],
                    ['html.reader-justified blockquote', JUSTIFIED_DECLARATIONS],
                    ['html.reader-justified dd', JUSTIFIED_DECLARATIONS],
                    ['math.reader-formula[data-reader-shrunk]', [
                        '--reader-formula-room: clamp(0px, calc((100vh - var(--reader-formula-height)) / 2), 19px)',
                        'border: 0 solid transparent !important',
                        'border-width: var(--reader-formula-room) 0 !important',
                        'background-clip: padding-box !important',
                        '-webkit-mask-origin: padding-box',
                        '-webkit-mask-clip: padding-box',
                    ]],
                    ['math.reader-formula[data-reader-shrunk="horizontal"]', [
                        'vertical-align: calc(var(--reader-formula-depth) - var(--reader-formula-room)) !important',
                    ]],
                    ['table[data-reader-shrunk="horizontal"]::before', [
                        'content: "" !important',
                        'display: table-caption !important',
                        'position: static !important',
                        'float: none !important',
                        'height: 19px !important',
                        'margin: 0 !important',
                        'padding: 0 !important',
                        'border: 0 !important',
                        'break-inside: avoid !important',
                        'caption-side: top !important',
                        'break-after: avoid !important',
                    ]],
                    ['table[data-reader-shrunk="horizontal"]::after', [
                        'content: "" !important',
                        'display: table-caption !important',
                        'position: static !important',
                        'float: none !important',
                        'height: 19px !important',
                        'margin: 0 !important',
                        'padding: 0 !important',
                        'border: 0 !important',
                        'break-inside: avoid !important',
                        'caption-side: bottom !important',
                        'break-before: avoid !important',
                    ]],
                    ['table[data-reader-shrunk="vertical"]', [
                        'margin-top: 19px !important',
                        'margin-bottom: 19px !important',
                    ]],
                ])('gives %s exactly its rules, the font size, line height and colour from the variables',
                    (selector, declarations) => {
                        expect(findCssDeclarations(selector)).toEqual([...declarations].sort());
                    });

                it('keeps a drawn formula off the math font, which WebKit is slow to prepare at each new size', () => {
                    expect(findCssDeclarations('math.reader-formula')).toContain('font-family: sans-serif !important');
                });

                it('wraps a code listing at the page\'s edge and keeps its own line breaks and spaces', () => {
                    for (const selector of ['pre', 'pre code']) {
                        expect(findCssDeclarations(selector)).toEqual(['white-space: pre-wrap !important']);
                    }
                });

                // A generated box would inherit the length of its element otherwise.
                it.each(['::before', '::after'])('a %s takes every line height the text takes', (pseudo) => {
                    const textSelectors = parseCssRules(loadBookContentCss())
                        .filter(({ selector, declarations }) => (
                            /body \*$/.test(selector) && declarations.includes('line-height')
                        ))
                        .map(({ selector }) => selector);

                    expect(textSelectors.length).toBeGreaterThan(5);
                    for (const selector of textSelectors) {
                        expect(findCssDeclarations(`${selector}${pseudo}`))
                            .toEqual(findCssDeclarations(selector).filter((declaration) => declaration.startsWith('line-height')));
                    }
                });

                it('has no rule for ::first-letter, which splits the text of every paragraph it matches', () => {
                    expect(removeCssComments(loadBookContentCss())).not.toContain('first-letter');
                });

                it('writes no font size, line height or colour of its own outside rt, a and a '
                    + 'ruby on WebKit, no length in px or pt but for the room of a badge, and no fallback', () => {
                    const ownValueSelectors = [
                        'rt', LINK_SELECTOR, ':where([data-reader-book-color] a:not([data-reader-book-color]))',
                        'html.reader-ruby.reader-ruby body rt', 'html.reader-ruby.reader-ruby body ruby',
                    ];
                    const propertyVariablesMap = new Map<string, string[]>([
                        ['font-size', ['var(--reader-font-size)']],
                        ['line-height', ['var(--reader-line-scale)']],
                        ['color', ['var(--reader-font-color)', 'var(--reader-book-font-color)']],
                    ]);
                    // A badge is as large at any font size.
                    const declarations = parseCssRules(loadBookContentCss())
                        .filter((rule) => !rule.selector.includes('[data-reader-shrunk'))
                        .flatMap((rule) => rule.declarations.split(';'))
                        .map((declaration) => declaration.trim());
                    const literalDeclarations = parseCssRules(loadBookContentCss())
                        .filter((rule) => !ownValueSelectors.includes(rule.selector))
                        .flatMap((rule) => rule.declarations.split(';'))
                        .filter((declaration) => {
                            const [property, value] = declaration.split(':').map((part) => part.trim());
                            const variables = propertyVariablesMap.get(property);
                            return variables !== undefined && !variables.some((variable) => value.includes(variable));
                        });
                    const pixelDeclarations = declarations.filter((declaration) => /\d(px|pt)\b/.test(declaration));

                    expect(literalDeclarations).toEqual([]);
                    expect(loadBookContentCss()).not.toMatch(/var\(--reader-[\w-]+\s*,/);
                    expect(pixelDeclarations).toEqual([]);
                });

                it('the line height of a reading outweighs the one of the text around it, in vertical text too', () => {
                    /** How many classes and how many elements [selector] names: enough to rank these selectors. */
                    function countSelectorParts(selector: string): [number, number] {
                        return [selector.match(/\./g)?.length ?? 0, selector.match(/(?:^|\s)[a-z]+/g)?.length ?? 0];
                    }
                    const [readingRule] = parseCssRules(loadBookContentCss()).filter(({ selector, declarations }) => (
                        / rt$/.test(selector) && declarations.includes('line-height: 1.2 !important')
                    ));
                    const [readingClasses, readingElements] = countSelectorParts(readingRule.selector);
                    const [textClasses, textElements] = countSelectorParts('html.reader-ruby.reader-ruby-offset body *');

                    expect(readingClasses).toBe(textClasses);
                    expect(readingElements).toBeGreaterThan(textElements);
                });

                it('takes the line height of a ruby and the room of its rt away only where '
                    + 'the engine knows -webkit-line-box-contain, which Chromium does not', () => {
                    const css = removeCssComments(loadBookContentCss());
                    const [webKitRules] = css.match(
                        /@supports \(-webkit-line-box-contain: inline\)\s*\{(?:[^{}]*\{[^{}]*\})*\s*\}/,
                    )!;

                    expect(webKitRules).toMatch(/html\.reader-ruby\.reader-ruby body ruby\s*\{\s*line-height: 1 !important/);
                    expect(webKitRules).toMatch(/html\.reader-ruby:not\(\.reader-ruby-offset\) body rt\s*\{\s*margin-top: -2em/);
                    expect(css.replace(webKitRules, '')).not.toMatch(/body ruby|margin-top: -2em|margin-bottom: min/);
                });

                it('opens with the OPS namespace declaration and hides footnote content', () => {
                    const css = removeCssComments(loadBookContentCss()).trimStart();
                    const footnoteRules = findFootnoteRules(css);

                    expect(css.startsWith('@namespace')).toBe(true);
                    expect(() => findOpsPrefixOf(`${css.split(';')[0]};`)).not.toThrow();
                    expect(footnoteRules.length).toBeGreaterThan(0);
                    for (const rule of footnoteRules) {
                        expect(rule.declarations).toBe('display: none !important;');
                    }
                });

                it('the sections are handed the two stylesheet files\' texts and nothing else', async () => {
                    const css = await openBookAndReadHandedCss();

                    expect(css.startsWith(loadBookContentCss())).toBe(true);
                    expect(css.slice(loadBookContentCss().length).trim()).toBe(loadBookLinkCss().trim());
                });

                it('a font size, line height or colour change hands the sections nothing, '
                    + 'and a section put in view later is handed the same text', async () => {
                    const handedCss = await openBookAndReadHandedCss();
                    const handedCount = mockRenderer.setStyles.mock.calls.length;

                    flutter.sendSetFontSize(21);
                    flutter.sendSetLineHeightScale(1.9);
                    flutter.sendSetFontColor('rgb(10, 20, 30)');

                    expect(mockRenderer.setStyles.mock.calls).toHaveLength(handedCount);
                    loadSectionInView(createSectionDocument());
                    expect(readLastHandedCss()).toBe(handedCss);
                });
            });
        });

        describe('a pressed link', () => {
            /** The declarations of every rule the pressed link's stylesheet has for [selector]. */
            function findLinkDeclarations(selector: string): string {
                return parseCssRules(loadBookLinkCss())
                    .filter((rule) => rule.selector === selector)
                    .map((rule) => rule.declarations)
                    .join(' ');
            }

            it('the sections are handed the book content\'s rules first, so its @namespace precedes '
                + 'every rule, and the link\'s rules with them', async () => {
                const css = await openBookAndReadHandedCss();

                expect(css.startsWith(loadBookContentCss())).toBe(true);
                expect(removeCssComments(css).trimStart().startsWith('@namespace')).toBe(true);
                expect(css).toContain(loadBookLinkCss());
            });

            it.each(['a[href]', 'a[href] *'])('turns the system\'s tap highlight off on %s', (selector) => {
                expect(findLinkDeclarations(selector)).toMatch(/-webkit-tap-highlight-color: transparent !important/);
            });

            it('shades the background of a pressed link', () => {
                expect(findLinkDeclarations('a[href]:active')).toMatch(/(^|[ ;])background(-color)?:/);
            });

            it.each([
                'a[href]:active img',
                'a[href]:active svg',
                'svg a[href]:active',
            ])('changes the opacity of %s, where a background cannot be seen', (selector) => {
                expect(findLinkDeclarations(selector)).toMatch(/(^|[ ;])opacity:/);
            });
        });

        describe('marks over the text', () => {
            /** The section the sentence is in. */
            const SENTENCE_SECTION_INDEX = 2;

            afterEach(tearDownLayout);

            /**
             * 丁戊己。 of section [SENTENCE_SECTION_INDEX], found in whichever of its
             * documents it is asked in.
             */
            function createSentenceRange(): TextMarkRangeEntity {
                function resolveStartInDocument(doc: Document): Range {
                    const range = doc.createRange();
                    range.setStart(doc.querySelector('#a')!.firstChild!, 4);
                    return range;
                }
                function resolveEndInDocument(doc: Document): Range {
                    const range = doc.createRange();
                    range.setStart(doc.querySelector('#a')!.firstChild!, 8);
                    return range;
                }
                return new TextMarkRangeEntity(SENTENCE_SECTION_INDEX, resolveStartInDocument, resolveEndInDocument);
            }

            /** The text each mark of [content]'s overlayer inverts, read under its drawing as foliate draws it. */
            function readOverlayerTexts(content: FakeLoadedContent<FakeOverlayer>): string[] {
                return content.overlayer.marks.map((mark) => readTextsUnderDrawing(
                    content.doc,
                    () => mark.draw(mark.range.getClientRects(), mark.options),
                ).join(''));
            }

            /** A document of section [SENTENCE_SECTION_INDEX] with text flowing, and an overlayer. */
            function createOverlayerContent(): FakeLoadedContent<FakeOverlayer> {
                const { doc } = layOutSection('<p id="a">甲乙丙。丁戊己。庚辛。</p>', {}, FakeLayoutOptions.buildFlowingText());
                return new FakeLoadedContent(doc, SENTENCE_SECTION_INDEX, new FakeOverlayer());
            }

            /** The text-mark service the reader draws marks through. */
            function findTextMarkService(): TextMarkService {
                return graph.textMarkService;
            }

            it('a page change shows the sentence in a document of its section loaded since it was marked',
                async () => {
                    await flutter.sendMainAsync({});
                    const content = createOverlayerContent();
                    const loadedContents: FakeLoadedContent<FakeOverlayer>[] = [content];
                    jest.spyOn(bridge, 'getAllLoadedContents').mockImplementation(() => loadedContents as any);
                    findTextMarkService()
                        .setLayerRanges(TextMarkLayerEnum.ReadAloud, [createSentenceRange()], TextMarkStyleEnum.Negative);

                    const reloaded = createOverlayerContent();
                    loadedContents.push(reloaded);
                    findActiveView().dispatchEvent(new CustomEvent('relocate', {
                        detail: { cfi: 'epubcfi(/6/4)', fraction: 0.1 },
                    }));

                    expect([content, reloaded].map(readOverlayerTexts)).toEqual([['丁戊己。'], ['丁戊己。']]);
                });

            it('a page change finds the sentence only in a document loaded since, and repaints none drawn',
                async () => {
                    await flutter.sendMainAsync({});
                    const content = createOverlayerContent();
                    const loadedContents: FakeLoadedContent<FakeOverlayer>[] = [content];
                    jest.spyOn(bridge, 'getAllLoadedContents').mockImplementation(() => loadedContents as any);
                    const sentenceRange = createSentenceRange();
                    const resolvedDocuments: Document[] = [];
                    function resolveStartInDocument(doc: Document): Range {
                        resolvedDocuments.push(doc);
                        return sentenceRange.resolveStartInDocument(doc);
                    }
                    findTextMarkService().setLayerRanges(
                        TextMarkLayerEnum.ReadAloud,
                        [new TextMarkRangeEntity(
                            SENTENCE_SECTION_INDEX,
                            resolveStartInDocument,
                            sentenceRange.resolveEndInDocument,
                        )],
                        TextMarkStyleEnum.Negative,
                    );
                    const resolutionCountAfterSet = resolvedDocuments.length;
                    content.overlayer.add.mockClear();

                    const reloaded = createOverlayerContent();
                    loadedContents.push(reloaded);
                    findActiveView().dispatchEvent(new CustomEvent('relocate', {
                        detail: { cfi: 'epubcfi(/6/4)', fraction: 0.1 },
                    }));
                    const resolutionCountAfterFirstMove = resolvedDocuments.length;
                    findActiveView().dispatchEvent(new CustomEvent('relocate', {
                        detail: { cfi: 'epubcfi(/6/4)', fraction: 0.2 },
                    }));

                    expect([content, reloaded].map(readOverlayerTexts)).toEqual([['丁戊己。'], ['丁戊己。']]);
                    expect(resolvedDocuments.slice(resolutionCountAfterSet).every((doc) => doc === reloaded.doc))
                        .toBe(true);
                    expect(resolutionCountAfterFirstMove).toBeGreaterThan(resolutionCountAfterSet);
                    expect(resolvedDocuments).toHaveLength(resolutionCountAfterFirstMove);
                    expect(content.overlayer.add).not.toHaveBeenCalled();
                });

            it('a new font colour draws the mark again, as the colour behind it is chosen from it; the same one does not',
                async () => {
                    await flutter.sendMainAsync({});
                    const content = createOverlayerContent();
                    jest.spyOn(bridge, 'getAllLoadedContents').mockImplementation(() => [content] as any);
                    findTextMarkService().setLayerRanges(
                        TextMarkLayerEnum.ReadAloud,
                        [createSentenceRange()],
                        TextMarkStyleEnum.Negative,
                    );
                    content.overlayer.add.mockClear();
                    content.overlayer.remove.mockClear();

                    flutter.sendSetFontColor('rgba(221.0, 221.0, 221.0, 1.0)');
                    flutter.sendSetFontColor('rgba(221.0, 221.0, 221.0, 1.0)');

                    expect(content.overlayer.add).toHaveBeenCalledTimes(1);
                    expect(readOverlayerTexts(content)).toEqual(['丁戊己。']);
                });
        });
    });

    // content the book marks as a footnote is not shown on the
    // page and takes no room; endnotes, page breaks and pull quotes stay as
    // they are. jsdom drops every rule holding a namespaced `epub|type`
    // selector, so its cascade says nothing about these rules: the tests read
    // the stylesheet the reader hands each section as text
    // (`support/FootnoteCss.ts`). That the rules hide what they name in
    // Chromium and WebKit is a device check.
    describe('content stylesheet — footnote bodies', () => {
        let handedCss = '';

        beforeEach(async () => {
            handedCss = await openBookAndReadHandedCss();
        });

        /** The prefix the stylesheet's first statement binds the OPS namespace to; throws if it binds none. */
        function findPrefixOf(css: string): string {
            const firstStatement = removeCssComments(css).trimStart().split(';')[0];
            return findOpsPrefixOf(`${firstStatement};`);
        }

        /** The stylesheet's one footnote rule whose selector matches on [target]. */
        function findRuleOn(css: string, target: string): CssRuleText {
            const rules = findFootnoteRules(css)
                .filter((rule) => splitFootnoteBodySelector(rule.selector).target === target);
            expect(rules).toHaveLength(1);
            return rules[0];
        }

        function expectEveryNoterefLeftOut(rule: CssRuleText, prefix: string): void {
            const { excluded } = splitFootnoteBodySelector(rule.selector);
            expect([...excluded].sort()).toEqual(Object.values(listNoterefSelectors(prefix)).sort());
        }

        it('the stylesheet opens with the OPS namespace declaration, ahead of every rule', () => {
            expect(() => findPrefixOf(handedCss)).not.toThrow();
            expect(handedCss.match(/@namespace/g)).toHaveLength(1);
        });

        it('the namespaced footnote rule uses the declared prefix and leaves out every noteref form', () => {
            const prefix = findPrefixOf(handedCss);
            const rule = findRuleOn(handedCss, listFootnoteSelectors(prefix).namespaced);

            expectEveryNoterefLeftOut(rule, prefix);
            expect(rule.declarations).toBe('display: none !important;');
        });

        it('every namespaced selector in the stylesheet uses the declared prefix', () => {
            const prefix = findPrefixOf(handedCss);
            const used = Array.from(handedCss.matchAll(/\[([\w-]*)\|/g), (m) => m[1]);

            expect(used.length).toBeGreaterThan(0);
            expect(new Set(used)).toEqual(new Set([prefix]));
        });

        it('the plain epub:type footnote rule leaves out every noteref form', () => {
            const prefix = findPrefixOf(handedCss);
            const rule = findRuleOn(handedCss, listFootnoteSelectors(prefix).plain);

            expectEveryNoterefLeftOut(rule, prefix);
            expect(rule.declarations).toBe('display: none !important;');
        });

        it('the role="doc-footnote" rule leaves out every noteref form', () => {
            const prefix = findPrefixOf(handedCss);
            const rule = findRuleOn(handedCss, listFootnoteSelectors(prefix).role);

            expectEveryNoterefLeftOut(rule, prefix);
            expect(rule.declarations).toBe('display: none !important;');
        });

        it('every footnote rule leaves out a noteref written any of the three ways', () => {
            const prefix = findPrefixOf(handedCss);
            const rules = findFootnoteRules(handedCss);

            expect(rules).toHaveLength(3);
            for (const rule of rules) {
                expectEveryNoterefLeftOut(rule, prefix);
            }
        });

        it('one rule per footnote form, on the attribute alone, each display: none !important', () => {
            const prefix = findPrefixOf(handedCss);
            const rules = findFootnoteRules(handedCss);

            // No element name in a selector: a <div epub:type="footnote">
            // holding the target paragraph is hidden as an <aside> is.
            expect(rules.map((rule) => splitFootnoteBodySelector(rule.selector).target).sort())
                .toEqual(Object.values(listFootnoteSelectors(prefix)).sort());
            for (const rule of rules) {
                expect(rule.declarations).toBe('display: none !important;');
            }
        });

        it('the footnote rules name no footnotes container and no value but footnote and noteref', () => {
            const values = findFootnoteRules(handedCss)
                .flatMap((rule) => Array.from(rule.selector.matchAll(/~="([^"]*)"/g), (m) => m[1]));

            expect(new Set(values)).toEqual(new Set(['footnote', 'doc-footnote', 'noteref', 'doc-noteref']));
        });

        it('the stylesheet gives endnotes, page breaks and pull quotes no style of their own', () => {
            expect(handedCss).not.toMatch(/endnote|rearnote|pagebreak|pullquote/);
        });
    });

    describe('the reader\'s font size, line height and font colour on each document', () => {
        const FONT_COLOR = 'rgb(10, 20, 30)';
        // The background image is written out: jsdom computes one no rule sets
        // as '' where a browser gives 'none'.
        const OWN_BACKGROUND_CSS = 'body { background-color: rgb(250, 240, 230); background-image: none; }';
        const READER_VARIABLES = ['--reader-font-size', '--reader-line-scale', '--reader-font-color'];

        /** Every `layoutSettled` message sent to Flutter. */
        function findLayoutSettledCalls(): unknown[][] {
            return mockSend.mock.calls.filter((call: unknown[]) => call[0] === 'layoutSettled');
        }

        /** The value of the CSS variable [name] in the inline style of [doc]'s root. */
        function readRootVariable(doc: Document, name: string): string {
            return doc.documentElement.style.getPropertyValue(name);
        }

        /** Has foliate report [docs] as the loaded section documents, a section each. */
        function reportLoadedDocuments(docs: readonly Document[]): void {
            mockRenderer.getContents.mockReturnValue(docs.map((doc, index) => ({ doc, index })));
        }

        /** Has a preloading slot, not the view in viewport, load [doc]. */
        function loadSectionInPreloadSlot(doc: Document): void {
            createdViews[1].dispatchEvent(new CustomEvent('load', { detail: { doc, index: 0 } }));
        }

        /** How many times [round] reads the computed style of [doc]'s body. */
        function countBodyStyleReads(doc: Document, round: () => void): number {
            const sectionWindow = doc.defaultView;
            if (sectionWindow === null) {
                throw new Error('the section document has no window');
            }
            const getComputedStyleSpy = jest.spyOn(sectionWindow, 'getComputedStyle');
            round();
            const bodyStyleReadCount = getComputedStyleSpy.mock.calls
                .filter(([element]) => element === doc.body).length;
            getComputedStyleSpy.mockRestore();
            return bodyStyleReadCount;
        }

        beforeEach(async () => {
            await flutter.sendMainAsync({});
            mockSend.mockClear();
            jest.useFakeTimers();
        });

        afterEach(() => {
            mockRenderer.getContents.mockReturnValue([]);
        });

        it.each<[string, string, string, () => void]>([
            ['setFontSize', '--reader-font-size', '21px', () => flutter.sendSetFontSize(21)],
            ['setLineHeightScale', '--reader-line-scale', '1.9', () => flutter.sendSetLineHeightScale(1.9)],
            ['setFontColor', '--reader-font-color', FONT_COLOR, () => flutter.sendSetFontColor(FONT_COLOR)],
        ])('%s puts %s: %s on the root of every loaded document', (_name, variable, value, change) => {
            const docs = [createSectionDocument(), createSectionDocument()];
            reportLoadedDocuments(docs);

            change();

            expect(docs.map((doc) => readRootVariable(doc, variable))).toEqual([value, value]);
        });

        it('a section in view with a background of its own keeps its own text colour after a colour change',
            () => {
                const doc = createSectionDocument(OWN_BACKGROUND_CSS);
                reportLoadedDocuments([doc]);
                loadSectionInView(doc);

                flutter.sendSetFontColor(FONT_COLOR);

                expect(readRootVariable(doc, '--reader-font-color')).toBe('inherit');
            });

        it('a section with a background of its own, put in view after a colour change, keeps its own text colour',
            () => {
                flutter.sendSetFontColor(FONT_COLOR);
                const doc = createSectionDocument(OWN_BACKGROUND_CSS);
                reportLoadedDocuments([doc]);

                loadSectionInView(doc);

                expect(readRootVariable(doc, '--reader-font-color')).toBe('inherit');
            });

        // Whether the book paints a background is the alpha of its colour, the one
        // test of a fully transparent colour the read-aloud mark shares: red,
        // green and blue do not matter.
        it.each([
            ['rgba(0, 0, 0, 0)', FONT_COLOR],
            ['rgba(200, 0, 0, 0)', FONT_COLOR],
            ['rgba(200, 0, 0, 0.5)', 'inherit'],
            ['rgb(200, 0, 0)', 'inherit'],
        ])('a section in view with a background of %s has --reader-font-color %s', (background, expected) => {
            const doc = createSectionDocument(`body { background-color: ${background}; background-image: none; }`);
            reportLoadedDocuments([doc]);
            loadSectionInView(doc);

            flutter.sendSetFontColor(FONT_COLOR);

            expect(readRootVariable(doc, '--reader-font-color')).toBe(expected);
        });

        // foliate paints the page with the root's background where the body has none.
        it.each([
            ['the root alone', 'html { background-color: rgb(250, 240, 230); background-image: none; }'
                + 'body { background-image: none; }', 'inherit'],
            ['the root, with an image', 'html { background: rgb(250, 240, 230) url("paper.png"); }'
                + 'body { background-image: none; }', FONT_COLOR],
            ['the root, under an image on the body', 'html { background-color: rgb(250, 240, 230); background-image: none; }'
                + 'body { background-image: url("paper.png"); }', FONT_COLOR],
        ])('a section in view with its background on %s has the right text colour', (_name, bookCss, expected) => {
            const doc = createSectionDocument(bookCss);
            reportLoadedDocuments([doc]);
            loadSectionInView(doc);

            flutter.sendSetFontColor(FONT_COLOR);

            expect(readRootVariable(doc, '--reader-font-color')).toBe(expected);
        });

        it('the text colour the book gives its body holds only while the section in view has a background of its own', () => {
            const bodyCss = 'body { color: rgb(250, 250, 210); }';
            const plainDoc = createSectionDocument(bodyCss);
            const paintedDoc = createSectionDocument(`${OWN_BACKGROUND_CSS} ${bodyCss}`);
            for (const doc of [plainDoc, paintedDoc]) {
                const style = doc.createElement('style');
                style.textContent = loadBookContentCss();
                doc.head.append(style);
            }
            reportLoadedDocuments([plainDoc, paintedDoc]);
            const readBodyColor = (doc: Document): string => doc.defaultView!.getComputedStyle(doc.body).color;

            flutter.sendSetFontColor(FONT_COLOR);
            loadSectionInView(paintedDoc);
            expect(readBodyColor(paintedDoc)).toBe('rgb(250, 250, 210)');

            loadSectionInView(plainDoc);
            // jsdom leaves the variable as written.
            expect(readBodyColor(plainDoc)).toBe('var(--reader-font-color)');
        });

        describe('the text of an element with a background of its own', () => {
            const BOOK_CSS = 'body { color: rgb(60, 20, 10); } .box { background-color: rgb(208, 204, 230); }';

            /** A section with [bookCss] and [bodyHtml], under the reader's stylesheet, loaded in view. */
            function loadSectionWithBox(bookCss: string, bodyHtml: string): Document {
                const doc = createSectionDocument(bookCss);
                doc.body.innerHTML = bodyHtml;
                const style = doc.createElement('style');
                style.textContent = loadBookContentCss();
                doc.head.append(style);
                reportLoadedDocuments([doc]);
                flutter.sendSetFontColor(FONT_COLOR);
                loadSectionInView(doc);
                return doc;
            }

            /** The colour of [selector]'s text; jsdom leaves a variable as written. */
            function readTextColor(doc: Document, selector: string): string {
                return doc.defaultView!.getComputedStyle(doc.querySelector(selector)!).color;
            }

            it('is the one the book gives its body, and the reader\'s outside it', () => {
                const doc = loadSectionWithBox(BOOK_CSS, '<p id="out">a</p><div class="box"><p id="in">b</p></div>');

                expect(readRootVariable(doc, '--reader-book-font-color')).toBe('rgb(60, 20, 10)');
                expect(readTextColor(doc, '#in')).toBe('var(--reader-book-font-color)');
                expect(readTextColor(doc, '#out')).toBe('var(--reader-font-color)');
            });

            it('stays the book\'s when the reader\'s colour changes', () => {
                const doc = loadSectionWithBox(BOOK_CSS, '<div class="box"><p id="in">b</p></div>');

                flutter.sendSetFontColor('rgb(200, 200, 200)');

                expect(readRootVariable(doc, '--reader-book-font-color')).toBe('rgb(60, 20, 10)');
                expect(readTextColor(doc, '#in')).toBe('var(--reader-book-font-color)');
            });

            it.each([
                ['an element the book gives a colour of its own', '.box { color: rgb(0, 0, 200); }', 'rgb(0, 0, 200)'],
                ['an element in one the book gives a colour of its own', 'section { color: rgb(0, 0, 200); }',
                    'rgb(0, 0, 200)'],
                ['a background the page shows through', '.box { background-color: rgba(0, 0, 0, 0.05); }',
                    'var(--reader-font-color)'],
                ['no background', '.box { background-color: transparent; }', 'var(--reader-font-color)'],
            ])('is as without the rule for %s', (_name, css, expected) => {
                const doc = loadSectionWithBox(`${BOOK_CSS} ${css}`, '<section><div class="box">b</div></section>');

                expect(readTextColor(doc, '.box')).toBe(expected);
            });
        });

        it('a section a preloading slot loads while the section in view has a background of its own '
            + 'keeps its own text colour', () => {
            flutter.sendSetFontColor(FONT_COLOR);
            const viewDoc = createSectionDocument(OWN_BACKGROUND_CSS);
            reportLoadedDocuments([viewDoc]);
            loadSectionInView(viewDoc);
            const preloadedDoc = createSectionDocument();

            loadSectionInPreloadSlot(preloadedDoc);

            expect(readRootVariable(preloadedDoc, '--reader-font-color')).toBe('inherit');
        });

        it.each<[string, () => void]>([
            ['setFontSize', () => flutter.sendSetFontSize(21)],
            ['setLineHeightScale', () => flutter.sendSetLineHeightScale(1.9)],
        ])('after %s every loaded document keeps its own text colour while the section in view has '
            + 'a background of its own', (_name, change) => {
            flutter.sendSetFontColor(FONT_COLOR);
            const viewDoc = createSectionDocument(OWN_BACKGROUND_CSS);
            const docs = [viewDoc, createSectionDocument()];
            reportLoadedDocuments(docs);
            loadSectionInView(viewDoc);

            change();

            expect(docs.map((doc) => readRootVariable(doc, '--reader-font-color'))).toEqual(['inherit', 'inherit']);
        });

        it.each<[string, () => void]>([
            ['setFontSize', () => flutter.sendSetFontSize(21)],
            ['setLineHeightScale', () => flutter.sendSetLineHeightScale(1.9)],
        ])('%s reads no body style: the text colour judged when the section came into view still holds', (_name, change) => {
            const viewDoc = createSectionDocument(OWN_BACKGROUND_CSS);
            reportLoadedDocuments([viewDoc, createSectionDocument(), createSectionDocument()]);
            loadSectionInView(viewDoc);

            expect(countBodyStyleReads(viewDoc, change)).toBe(0);
            expect(readRootVariable(viewDoc, '--reader-font-color')).toBe('inherit');
        });

        it.each<[string, () => void]>([
            ['setFontColor', () => flutter.sendSetFontColor(FONT_COLOR)],
        ])('%s with three loaded documents reads the style of the body in view once', (_name, change) => {
            const viewDoc = createSectionDocument(OWN_BACKGROUND_CSS);
            reportLoadedDocuments([viewDoc, createSectionDocument(), createSectionDocument()]);
            loadSectionInView(viewDoc);

            expect(countBodyStyleReads(viewDoc, change)).toBe(1);
        });

        // Putting a section in view also reads the body's writing mode, so the
        // count is held against a round with one loaded document.
        it('a section put in view reads the style of its body as often with three loaded documents as with one',
            () => {
                const loneViewDoc = createSectionDocument(OWN_BACKGROUND_CSS);
                reportLoadedDocuments([loneViewDoc]);
                const loneBodyStyleReadCount = countBodyStyleReads(loneViewDoc, () => loadSectionInView(loneViewDoc));
                const viewDoc = createSectionDocument(OWN_BACKGROUND_CSS);
                reportLoadedDocuments([viewDoc, createSectionDocument(), createSectionDocument()]);

                const bodyStyleReadCount = countBodyStyleReads(viewDoc, () => loadSectionInView(viewDoc));

                expect(bodyStyleReadCount).toBe(loneBodyStyleReadCount);
            });

        it('a section in view with no background of its own takes the reader\'s colour', () => {
            const doc = createSectionDocument();
            reportLoadedDocuments([doc]);
            loadSectionInView(doc);

            flutter.sendSetFontColor(FONT_COLOR);

            expect(readRootVariable(doc, '--reader-font-color')).toBe(FONT_COLOR);
        });

        it.each([
            ['no background colour and no image', 'body { background-image: none; }'],
            ['a background colour and an image',
                'body { background-color: rgb(250, 240, 230); background-image: url("paper.png"); }'],
        ])('a section in view with %s takes the reader\'s colour', (_name, bookCss) => {
            const doc = createSectionDocument(bookCss);
            reportLoadedDocuments([doc]);
            loadSectionInView(doc);

            flutter.sendSetFontColor(FONT_COLOR);

            expect(readRootVariable(doc, '--reader-font-color')).toBe(FONT_COLOR);
        });

        it.each<[string, (doc: Document) => void]>([
            ['the view in viewport', loadSectionInView],
            ['a preloading slot', loadSectionInPreloadSlot],
        ])('a section %s loads after the changes has the three current values once its load is handled',
            (_name, loadSection) => {
                flutter.sendSetFontSize(21);
                flutter.sendSetLineHeightScale(1.9);
                flutter.sendSetFontColor(FONT_COLOR);
                const doc = createSectionDocument();
                reportLoadedDocuments([doc]);

                loadSection(doc);

                expect(READER_VARIABLES.map((variable) => readRootVariable(doc, variable)))
                    .toEqual(['21px', '1.9', FONT_COLOR]);
            });

        it.each<[string, () => void]>([
            ['setFontSize', () => flutter.sendSetFontSize(21)],
            ['setLineHeightScale', () => flutter.sendSetLineHeightScale(1.9)],
            ['setFontColor', () => flutter.sendSetFontColor(FONT_COLOR)],
        ])('%s sent again with the value it has writes nothing', (_name, change) => {
            const doc = createSectionDocument();
            reportLoadedDocuments([doc]);
            change();
            // Anything that wrote the variables again would put a value back over these.
            for (const variable of READER_VARIABLES) {
                doc.documentElement.style.setProperty(variable, 'untouched');
            }

            change();

            expect(READER_VARIABLES.map((variable) => readRootVariable(doc, variable)))
                .toEqual(['untouched', 'untouched', 'untouched']);
        });

        it.each<[string, string, string, () => void]>([
            ['setFontSize', '--reader-font-size', '23px', () => flutter.sendSetFontSize(23)],
            ['setLineHeightScale', '--reader-line-scale', '2.2', () => flutter.sendSetLineHeightScale(2.2)],
        ])('%s puts %s: %s on the loaded documents at once and sends layoutSettled once, after the layout stopped',
            async (_name, variable, value, change) => {
                const doc = createSectionDocument();
                reportLoadedDocuments([doc]);

                change();

                expect(readRootVariable(doc, variable)).toBe(value);
                await jest.advanceTimersByTimeAsync(100);
                expect(findLayoutSettledCalls()).toHaveLength(0);
                await jest.advanceTimersByTimeAsync(500);
                expect(findLayoutSettledCalls()).toHaveLength(1);
                expect(mockSend).toHaveBeenCalledWith('layoutSettled');
            });

    });

    describe('turnPageBackwardAsync', () => {
        it('serializes a concurrent page move instead of dropping it — one '
            + 'prev() runs at a time, and the second still runs (the cross-'
            + 'section swap path is skipped because the prev slot is IDLE, '
            + 'not READY)', async () => {
            // One resolver per call, so each navigation can be released on its
            // own and the second cannot borrow the first's completion.
            const resolvers: Array<() => void> = [];
            findActiveView().prev.mockImplementation(() => new Promise<void>(r => {
                resolvers.push(r);
            }));

            const first = bridge.turnPageBackwardAsync();
            const second = bridge.turnPageBackwardAsync();

            // Drain microtasks: both callers have reached the mutex, but only
            // the holder may be inside prev(). Two here would mean the moves ran
            // concurrently — the state foliate's own `#display` cannot survive.
            await new Promise<void>(r => setTimeout(r, 0));
            expect(findActiveView().prev).toHaveBeenCalledTimes(1);

            // Releasing the holder hands the lock to the queued caller rather
            // than discarding it.
            resolvers[0]();
            await first;
            await new Promise<void>(r => setTimeout(r, 0));
            expect(findActiveView().prev).toHaveBeenCalledTimes(2);

            resolvers[1]();
            await second;
        });
    });

    // Gotcha #8: foliate lays out min(--_max-column-count-spread,
    // ceil(containerWidth / --_max-inline-size)) columns.
    describe('_getActualColumnCount', () => {
        function countColumnsAt(containerWidth: number, maxColumnCountSpread: number): number {
            const host = document.createElement('div');
            const shadow = host.attachShadow({ mode: 'open' });
            const top = document.createElement('div');
            top.id = 'top';
            top.style.setProperty('--_max-inline-size', '720px');
            top.style.setProperty('--_max-column-count-spread', String(maxColumnCountSpread));
            const container = document.createElement('div');
            container.id = 'container';
            container.getBoundingClientRect = () => new DOMRect(0, 0, containerWidth, 0);
            top.appendChild(container);
            shadow.appendChild(top);
            Object.defineProperty(bridge, 'view', {
                configurable: true,
                get: () => new FakeShadowView(new FakeShadowRenderer(shadow)),
            });
            return bridge.getActualColumnCount();
        }

        // Literal counts: Flutter reads this value as `setState.actualColumnCount`.
        it.each([
            [1440, 2, 2],
            [700, 2, 1],
            [1440, 1, 1],
        ])('a %d px container with a spread cap of %d lays out %d column(s)', (width, cap, count) => {
            expect(countColumnsAt(width, cap)).toBe(count);
        });
    });

    // Flutter reads this value as `setState.canSpread`: whether the container
    // could fit two columns of --_max-inline-size, whatever the spread cap.
    describe('canRenderSpread', () => {
        /** What the paginator's shadow DOM holds; every part is there unless a test leaves it out. */
        class SpreadLayout {
            shadow: boolean = true;
            top: boolean = true;
            container: boolean = true;
            maxInlineSize: string = '720px';
            containerWidth: number = 1440;
            /** The width our foliate fork keeps for a file it caps at one column; null when none is capped. */
            uncappedSize: number | null = null;
            /** Whether the file in view is capped, when the paginator keeps an uncapped width. */
            isCapped: boolean = true;

            constructor(declared: Partial<SpreadLayout> = {}) {
                Object.assign(this, declared);
            }
        }

        function canRenderSpreadWith({
            shadow, top, container, maxInlineSize, containerWidth, uncappedSize, isCapped,
        }: SpreadLayout): boolean | null {
            const host = document.createElement('div');
            const shadowRoot = host.attachShadow({ mode: 'open' });
            const topElement = document.createElement('div');
            if (top) {
                topElement.id = 'top';
            }
            topElement.style.setProperty('--_max-inline-size', maxInlineSize);
            if (uncappedSize !== null && isCapped) {
                // A file capped at one column: the container shrank to it.
                topElement.style.setProperty('--_max-column-count-spread', '1');
            }
            if (container) {
                const containerElement = document.createElement('div');
                containerElement.id = 'container';
                containerElement.getBoundingClientRect = () => new DOMRect(0, 0, containerWidth, 0);
                topElement.appendChild(containerElement);
            }
            shadowRoot.appendChild(topElement);
            Object.defineProperty(bridge, 'view', {
                configurable: true,
                get: () => new FakeShadowView(Object.assign(
                    new FakeShadowRenderer(shadow ? shadowRoot : null),
                    uncappedSize === null ? {} : { uncappedSize },
                )),
            });
            return bridge.canRenderSpread;
        }

        // 720 px wide columns. 700 and 720 also tell `/` from `*`: their
        // product would always reach two columns.
        it.each([
            ['exactly two column widths', 1440, true],
            ['just under two column widths (ceil rounds up)', 1439, true],
            ['exactly one column width', 720, false],
            ['under one column width', 700, false],
        ])('a container of %s (%d px) can render a spread: %s', (_, width, canSpread) => {
            expect(canRenderSpreadWith(new SpreadLayout({ containerWidth: width }))).toBe(canSpread);
        });

        it.each([
            ['room for two', 1440, true],
            ['room for one', 720, false],
        ])('a file capped at one column reads the room the container had before the cap: %s', (_, uncappedSize, canSpread) => {
            expect(canRenderSpreadWith(new SpreadLayout({ containerWidth: 720, uncappedSize }))).toBe(canSpread);
        });

        it('a file not capped reads the container itself, whatever width the paginator kept', () => {
            expect(canRenderSpreadWith(new SpreadLayout({ containerWidth: 720, uncappedSize: 1440, isCapped: false })))
                .toBe(false);
        });

        it.each([
            ['the shadow DOM', new SpreadLayout({ shadow: false }), '[CanRenderSpread] shadow DOM not ready'],
            ['#top', new SpreadLayout({ top: false }), '[CanRenderSpread] #top not found'],
            ['#container', new SpreadLayout({ container: false }),
                '[CanRenderSpread] container or --_max-inline-size not ready'],
            ['--_max-inline-size', new SpreadLayout({ maxInlineSize: '' }),
                '[CanRenderSpread] container or --_max-inline-size not ready'],
        ])('is not known yet without %s', (_, layout: SpreadLayout, warning) => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

            expect(canRenderSpreadWith(layout)).toBeNull();
            expect(warn).toHaveBeenCalledWith(warning);

            warn.mockRestore();
        });
    });

    describe('gotoAsync to a voice\'s section', () => {
        it('a turn asked while an earlier turn is still landing waits '
            + 'for it, so the reader is left where the later turn goes', async () => {
            const landed: number[] = [];
            const resolvers: Array<() => void> = [];
            mockRenderer.goTo.mockImplementation(
                (target: FoliateGoToTargetEntity) => new Promise<void>(r => {
                    resolvers.push(() => {
                        landed.push(target.index);
                        r();
                    });
                }),
            );

            const first = bridge.gotoAsync({ index: 2 }, FoliatePageMoveKindEnum.FollowVoice);
            const second = bridge.gotoAsync({ index: 1 }, FoliatePageMoveKindEnum.FollowVoice);
            await settle();
            expect(mockRenderer.goTo).toHaveBeenCalledTimes(1);

            resolvers[0]();
            await first;
            await settle();
            expect(mockRenderer.goTo).toHaveBeenCalledTimes(2);
            resolvers[1]();
            await second;

            expect(landed).toEqual([2, 1]);
        });

        it('a turn asked while a reading-order page move is in flight '
            + 'starts only once that move has landed', async () => {
            let releaseMove: () => void = () => undefined;
            findActiveView().next = jest.fn(() => new Promise<void>(r => {
                releaseMove = r;
            }));
            mockRenderer.goTo.mockResolvedValue(undefined);

            const move = bridge.turnPageForwardAsync();
            const turn = bridge.gotoAsync({ index: 1 }, FoliatePageMoveKindEnum.FollowVoice);
            await settle();
            expect(mockRenderer.goTo).not.toHaveBeenCalled();

            releaseMove();
            await move;
            await turn;

            expect(mockRenderer.goTo).toHaveBeenCalledWith({ index: 1 });
        });

        it('a turn to a section a preload slot holds swaps that slot in and lays nothing out', async () => {
            const anchor = (doc: Document): Range => doc.createRange();
            const swap = jest.spyOn(graph.foliatePreloadDataSource, 'swapToSectionAsync').mockResolvedValue(true);

            await expect(bridge.gotoAsync({ index: 1, anchor }, FoliatePageMoveKindEnum.FollowVoice)).resolves.toBe(true);

            expect(swap).toHaveBeenCalledWith(1, anchor);
            expect(mockRenderer.goTo).not.toHaveBeenCalled();
        });

        it('a turn to a section no slot holds lays it out', async () => {
            jest.spyOn(graph.foliatePreloadDataSource, 'swapToSectionAsync').mockResolvedValue(false);
            mockRenderer.goTo.mockResolvedValue(undefined);
            const target = { index: 1, anchor: (doc: Document): Range => doc.createRange() };

            await expect(bridge.gotoAsync(target, FoliatePageMoveKindEnum.FollowVoice)).resolves.toBe(true);

            expect(mockRenderer.goTo).toHaveBeenCalledWith(target);
        });

        it('a turn, which has no place to reach, resolves as reached', async () => {
            findActiveView().next = jest.fn().mockResolvedValue(undefined);

            const move = (bridge as any)._movePageAsync(FoliatePageMoveKindEnum.TurnForward, null);

            await expect(move).resolves.toBe(true);
        });

        it('a turn that fails to land still lets the next page move run',
            async () => {
                mockRenderer.goTo.mockRejectedValueOnce(new Error('no section'));
                findActiveView().next = jest.fn().mockResolvedValue(undefined);

                await expect(bridge.gotoAsync({ index: 9 }, FoliatePageMoveKindEnum.FollowVoice)).rejects.toThrow('no section');
                await bridge.turnPageForwardAsync();

                expect(findActiveView().next).toHaveBeenCalledTimes(1);
            });

        // A turn not landed yet counts
        // as having turned away, so the voices ask whether one is on its way.
        it('a page move is on its way from the moment it is asked for until it lands', async () => {
            let land: () => void = () => undefined;
            mockRenderer.goTo.mockImplementation(() => new Promise<void>(r => { land = r; }));
            expect(bridge.isPageMoving).toBe(false);

            const turn = bridge.gotoAsync({ index: 1 }, FoliatePageMoveKindEnum.FollowVoice);
            await settle();
            expect(bridge.isPageMoving).toBe(true);

            land();
            await turn;
            expect(bridge.isPageMoving).toBe(false);
        });
    });

    // The voices move the view
    // through the bridge only, one move at a time, the later taking over.
    describe('followVoiceAsync', () => {
        const voice = {};

        function moveOf(index: number): FoliateVoiceMoveEntity {
            return new FoliateVoiceMoveEntity(voice, new FoliateGoToTargetEntity(index, null));
        }

        /** Every `goTo` stays on its way until the returned function lands the oldest one. */
        function holdTurns(): () => void {
            const landings: Array<() => void> = [];
            mockRenderer.goTo.mockImplementation(
                () => new Promise<void>(r => { landings.push(r); }),
            );
            return () => landings.shift()!();
        }

        it('a move of a voice turns the view to its target and, once the view is there, resolves true', async () => {
            mockRenderer.goTo.mockResolvedValue(undefined);

            await expect(bridge.followVoiceAsync(moveOf(2))).resolves.toBe(true);

            expect(mockRenderer.goTo).toHaveBeenCalledTimes(1);
            expect(mockRenderer.goTo).toHaveBeenCalledWith({ index: 2, anchor: null });
        });

        it('the view is not settled while a voice\'s move is on its way, and is once it has landed', async () => {
            expect(bridge.isViewSettled).toBe(true);
            const land = holdTurns();

            const follow = bridge.followVoiceAsync(moveOf(2));
            await settle();
            expect(bridge.isViewSettled).toBe(false);

            land();
            await follow;
            expect(bridge.isViewSettled).toBe(true);
        });

        it('the view is not settled while the reader\'s own page move is on its way', async () => {
            let landReaderMove: () => void = () => undefined;
            findActiveView().next = jest.fn(() => new Promise<void>(r => { landReaderMove = r; }));

            const readerMove = bridge.turnPageForwardAsync();
            await settle();
            expect(bridge.isViewSettled).toBe(false);

            landReaderMove();
            await readerMove;
            expect(bridge.isViewSettled).toBe(true);
        });

        it('the voice stops while a move of its waits behind one on its way: the waiting move never starts, and the view is settled once the one on its way lands', async () => {
            const land = holdTurns();
            const onItsWay = bridge.followVoiceAsync(moveOf(2));
            const waiting = bridge.followVoiceAsync(moveOf(3));
            await settle();

            bridge.stopFollowingVoice(voice);
            land();

            await expect(onItsWay).resolves.toBe(false);
            await expect(waiting).resolves.toBe(false);
            expect(mockRenderer.goTo).toHaveBeenCalledTimes(1);
            expect(bridge.isViewSettled).toBe(true);
        });
    });

    // Regression suite for Gotcha #13: a cover/first-page CFI that resolves to
    // an empty-start Range (no client rects) causes foliate's scrollToAnchor to
    // no-op, leaving the restored page ~29px off-center on a real device.
    // _realignStartPageAfterRestoreAsync, called at the end of BookOpenService opening the book, fixes
    // this by re-anchoring to fraction 0 when renderer.atStart is true.
    //
    // Decision table  restore-path × atStart → scrollToAnchor(0) called?
    //   restore succeeds + atStart=true  → YES  (case 1 — the core regression)
    //   restore succeeds + atStart=false → NO   (case 2 — mid-book guard)
    //   init-fallback   + atStart=true  → YES  (case 3 — equivalence partition)
    describe('realignStartPageAfterRestore', () => {
        it(
            // Technique: decision-table (restore succeeds × atStart=true) —
            // the primary regression cell: scrollToAnchor(0) must be called
            // exactly once after a successful destination restore when the
            // renderer reports atStart.  Mutation pins: removing the
            // _realignStartPageAfterRestoreAsync() call, dropping the atStart
            // guard, or passing a non-zero anchor fraction all go red here.
            '[decision-table] restore succeeds + atStart=true → '
            + 'scrollToAnchor(0) called exactly once',
            async () => {
                // Arrange: atStart=true simulates a cover/first-page CFI that
                // resolves to a rect-less range (the real failure scenario).
                mockRenderer.atStart = true;
                // resolveNavigation returns { index: 0 } by default, so
                // gotoAsync('epubcfi(/6/2!/4/2,,/2)') resolves to true.

                await flutter.sendMainAsync({ destination: 'epubcfi(/6/2!/4/2,,/2)' });

                // scrollToAnchor must be called with the fraction 0 (not a
                // Range, not any other number) to snap to the exact column
                // boundary via the rect-free code path.
                expect(mockRenderer.scrollToAnchor).toHaveBeenCalledTimes(1);
                expect(mockRenderer.scrollToAnchor).toHaveBeenCalledWith(0);
            },
        );

        it(
            // Technique: decision-table (restore succeeds × atStart=false) —
            // mutation pin: if the atStart guard were removed,
            // scrollToAnchor(0) would fire here and this case goes red,
            // proving the guard is load-bearing (a mid-book CFI is already
            // positioned correctly and must not be repositioned to 0).
            '[decision-table / mutation-pin] restore succeeds + atStart=false → '
            + 'scrollToAnchor NOT called',
            async () => {
                // Arrange: atStart=false simulates a mid-book restore whose
                // CFI has real client rects and was already correctly positioned
                // by foliate's scrollToAnchor(range).
                mockRenderer.atStart = false;

                await flutter.sendMainAsync({ destination: 'epubcfi(/6/10!/4/2/1:0)' });

                expect(mockRenderer.scrollToAnchor).not.toHaveBeenCalled();
            },
        );

        it(
            // Technique: equivalence partition on the other branch of BookOpenService opening the book
            // (no destination → view.init() fallback).  The realignment check
            // is reached regardless of which branch ran — atStart=true must
            // still trigger scrollToAnchor(0) on the init path.
            '[equivalence-partition] init-fallback path + atStart=true → '
            + 'scrollToAnchor(0) called exactly once',
            async () => {
                // Arrange: no destination → BookOpenService falls into init() branch.
                mockRenderer.atStart = true;

                // With no destination, the book opens at its start.
                await flutter.sendMainAsync({ destination: null });

                expect(mockRenderer.scrollToAnchor).toHaveBeenCalledTimes(1);
                expect(mockRenderer.scrollToAnchor).toHaveBeenCalledWith(0);
            },
        );

        it('a goto after the book opened realigns nothing', async () => {
            await flutter.sendMainAsync({ destination: null });
            mockRenderer.atStart = true;
            mockRenderer.scrollToAnchor.mockClear();

            await bridge.gotoAsync('epubcfi(/6/2!/4/2,,/2)', FoliatePageMoveKindEnum.Jump);

            expect(mockRenderer.scrollToAnchor).not.toHaveBeenCalled();
        });
    });

    // Regression suite for Gotcha #12: `preserveAspectRatio="none"` on
    // inline <svg>/<image> causes non-uniform stretch because object-fit is
    // inert on an inline SVG. _normalizeSvgAspectRatio rewrites "none" →
    // "xMidYMid meet" in the once-per-doc _onLoad block.
    describe('normalizeSvgAspectRatio', () => {
        // Helper: fire the load hook on the first coordinator slot (mockView),
        // which is the slot whose addEventListener calls we can walk.
        async function fireLoadWithDoc(mockDoc: Document): Promise<void> {
            await flutter.sendMainAsync({});
            const loadCall = mockView.addEventListener.mock.calls.find(
                (call: any[]) => call[0] === 'load'
            );
            const loadHandler: (e: object) => void = loadCall[1];
            loadHandler({ detail: { doc: mockDoc, index: 0 } });
        }

        it(
            // EP: <svg> with preserveAspectRatio="none" — target partition for
            // the bug. Technique: equivalence partitioning (the "normalize"
            // class of the value axis) × element-type axis (<svg>).
            'rewrites preserveAspectRatio="none" on <svg> to "xMidYMid meet"',
            async () => {
                const mockDoc = createSectionDocument();
                const svg = mockDoc.createElementNS(
                    'http://www.w3.org/2000/svg', 'svg'
                );
                svg.setAttribute('preserveAspectRatio', 'none');
                mockDoc.body.appendChild(svg);

                await fireLoadWithDoc(mockDoc);

                expect(svg.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
            }
        );

        it(
            // EP: SVG <image> with preserveAspectRatio="none" — exercises the
            // second _resetNoneAspectRatio call (getElementsByTagName('image')).
            // Technique: equivalence partitioning × element-type axis (<image>).
            'rewrites preserveAspectRatio="none" on SVG <image> to "xMidYMid meet"',
            async () => {
                const mockDoc = createSectionDocument();
                // A standalone <image> with no parent <svg> is sufficient —
                // getElementsByTagName('image') finds it regardless.
                const image = mockDoc.createElementNS(
                    'http://www.w3.org/2000/svg', 'image'
                );
                image.setAttribute('preserveAspectRatio', 'none');
                mockDoc.body.appendChild(image);

                await fireLoadWithDoc(mockDoc);

                expect(image.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
            }
        );

        it(
            // EP: non-"none" value — the "leave untouched" partition.
            // Technique: equivalence partitioning (correct-value class).
            'leaves preserveAspectRatio="xMidYMid slice" on <svg> untouched',
            async () => {
                const mockDoc = createSectionDocument();
                const svg = mockDoc.createElementNS(
                    'http://www.w3.org/2000/svg', 'svg'
                );
                svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
                mockDoc.body.appendChild(svg);

                await fireLoadWithDoc(mockDoc);

                expect(svg.getAttribute('preserveAspectRatio')).toBe('xMidYMid slice');
            }
        );

        it(
            // FMEA: absent attribute — the null-check path (`par !== null`
            // must short-circuit without throwing or writing the attribute).
            // Technique: error guessing / FMEA (missing-attribute failure class).
            'does not crash or add preserveAspectRatio when attribute is absent on <svg>',
            async () => {
                const mockDoc = createSectionDocument();
                const svg = mockDoc.createElementNS(
                    'http://www.w3.org/2000/svg', 'svg'
                );
                // Deliberately no setAttribute call.
                mockDoc.body.appendChild(svg);

                await fireLoadWithDoc(mockDoc);

                expect(svg.getAttribute('preserveAspectRatio')).toBeNull();
            }
        );

        it(
            // Boundary value: whitespace-padded lowercase "  none  " —
            // the predicate is `par.trim() === 'none'` (case-sensitive), so
            // trim() must fire and this must still normalize. Technique:
            // boundary value analysis on the trim() path of the predicate.
            'rewrites preserveAspectRatio="  none  " (whitespace-padded lowercase) on <svg>',
            async () => {
                const mockDoc = createSectionDocument();
                const svg = mockDoc.createElementNS(
                    'http://www.w3.org/2000/svg', 'svg'
                );
                svg.setAttribute('preserveAspectRatio', '  none  ');
                mockDoc.body.appendChild(svg);

                await fireLoadWithDoc(mockDoc);

                expect(svg.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
            }
        );

        it(
            // EP + case-sensitivity: "NONE" in uppercase — SVG
            // preserveAspectRatio is case-sensitive per spec; only the exact
            // lowercase "none" distorts the image. An uppercase "NONE" is an
            // invalid SVG value → the browser falls back to the default
            // xMidYMid meet, so no rewrite is needed or correct.
            // Technique: equivalence partitioning (invalid/non-"none" class)
            // × case-sensitivity boundary.
            'leaves preserveAspectRatio="NONE" (uppercase) on <svg> untouched',
            async () => {
                const mockDoc = createSectionDocument();
                const svg = mockDoc.createElementNS(
                    'http://www.w3.org/2000/svg', 'svg'
                );
                svg.setAttribute('preserveAspectRatio', 'NONE');
                mockDoc.body.appendChild(svg);

                await fireLoadWithDoc(mockDoc);

                expect(svg.getAttribute('preserveAspectRatio')).toBe('NONE');
            }
        );
    });

    describe('image tap (via ImageTapService)', () => {
        // Fire the once-per-doc 'load' hook with a mock doc, the same way the
        // rest of the suite drives per-doc handlers.
        async function fireLoad(mockDoc: Document): Promise<void> {
            await flutter.sendMainAsync({});
            const loadCall = mockView.addEventListener.mock.calls.find(
                (call: any[]) => call[0] === 'load'
            );
            (loadCall[1] as (e: object) => void)({
                detail: { doc: mockDoc, index: 0 },
            });
        }

        // Flush the registry → Blob → FileReader chain: a read started after it
        // ends after it, however many timers a read takes.
        async function flush(): Promise<void> {
            await new Promise((resolve) => { setTimeout(resolve, 0); });
            await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onloadend = resolve;
                reader.readAsDataURL(new Blob(['z']));
            });
        }

        function tap(el: Element): void {
            firePointer(el, 'pointerdown', 5, 5);
            firePointer(el, 'pointerup', 6, 6);
        }

        it(
            // EP: both raster forms — HTML <img> and SVG <image> — must get the
            // pointer listeners. Technique: equivalence partitioning over the
            // element-type axis.
            'attaches pointerdown + pointerup to <img> and SVG <image>',
            async () => {
                const mockDoc = createSectionDocument();
                const img = mockDoc.createElement('img');
                const svgImage = mockDoc.createElementNS(
                    'http://www.w3.org/2000/svg', 'image'
                );
                mockDoc.body.appendChild(img);
                mockDoc.body.appendChild(svgImage);

                const imgSpy = jest.spyOn(img, 'addEventListener');
                const svgSpy = jest.spyOn(svgImage, 'addEventListener');
                await fireLoad(mockDoc);

                expect(imgSpy.mock.calls.map((c) => c[0])).toEqual(
                    expect.arrayContaining(['pointerdown', 'pointerup'])
                );
                expect(svgSpy.mock.calls.map((c) => c[0])).toEqual(
                    expect.arrayContaining(['pointerdown', 'pointerup'])
                );
            }
        );

        it(
            // EP: a stationary tap on an <img> ships the captured bytes as a data
            // URL. Technique: equivalence partitioning (the "tap" gesture class).
            'sends imageClick with the captured image on an <img> tap',
            async () => {
                const mockDoc = createSectionDocument();
                const img = mockDoc.createElement('img');
                Object.defineProperty(img, 'currentSrc', {
                    value: 'blob:test-img', configurable: true,
                });
                mockDoc.body.appendChild(img);

                await fireLoad(mockDoc);
                mockSend.mockClear();
                mockGet.mockReturnValueOnce(
                    new Blob(['x'], { type: 'image/png' })
                );

                tap(img);
                await flush();

                expect(mockGet).toHaveBeenCalledWith('blob:test-img');
                expect(mockSend).toHaveBeenCalledWith('imageClick', {
                    src: expect.stringContaining('data:image/png;base64,'),
                });
            }
        );

        it(
            // Regression: the reported bug — tapping a calibre SVG <image>
            // cover must open the viewer (href resolved → read from the blob
            // registry → sent; CSP #15 forbids fetch(blob:)).
            'sends imageClick on an SVG <image> tap (calibre cover)',
            async () => {
                const mockDoc = createSectionDocument();
                const svgImage = mockDoc.createElementNS(
                    'http://www.w3.org/2000/svg', 'image'
                );
                svgImage.setAttribute('href', 'blob:test-cover');
                mockDoc.body.appendChild(svgImage);

                await fireLoad(mockDoc);
                mockSend.mockClear();
                mockGet.mockReturnValueOnce(
                    new Blob(['y'], { type: 'image/jpeg' })
                );

                tap(svgImage);
                await flush();

                expect(mockGet).toHaveBeenCalledWith('blob:test-cover');
                expect(mockSend).toHaveBeenCalledWith('imageClick', {
                    src: expect.stringContaining('data:image/jpeg;base64,'),
                });
            }
        );

        it(
            // BVA: a swipe (pointerup far from pointerdown) must NOT open the
            // viewer — the page-turn-over-image case. Technique: boundary value
            // analysis on the movement threshold.
            'does not send imageClick when the pointer moved (swipe)',
            async () => {
                const mockDoc = createSectionDocument();
                const img = mockDoc.createElement('img');
                Object.defineProperty(img, 'currentSrc', {
                    value: 'blob:test-img', configurable: true,
                });
                mockDoc.body.appendChild(img);

                await fireLoad(mockDoc);
                mockSend.mockClear();
                mockGet.mockClear();

                firePointer(img, 'pointerdown', 0, 0);
                firePointer(img, 'pointerup', 80, 80);
                await flush();

                expect(mockGet).not.toHaveBeenCalled();
                expect(mockSend).not.toHaveBeenCalledWith(
                    'imageClick', expect.anything()
                );
            }
        );

        it(
            // FMEA: a pointercancel (a swipe the browser took over) forgets the
            // pointerdown, so a pointerup after it opens nothing.
            'does not send imageClick for a pointerup after a pointercancel',
            async () => {
                const mockDoc = createSectionDocument();
                const img = mockDoc.createElement('img');
                Object.defineProperty(img, 'currentSrc', {
                    value: 'blob:test-img', configurable: true,
                });
                mockDoc.body.appendChild(img);

                await fireLoad(mockDoc);
                mockSend.mockClear();
                mockGet.mockClear();

                firePointer(img, 'pointerdown', 5, 5);
                firePointer(img, 'pointercancel', 5, 5);
                firePointer(img, 'pointerup', 5, 5);
                await flush();

                expect(mockGet).not.toHaveBeenCalled();
                expect(mockSend).not.toHaveBeenCalledWith(
                    'imageClick', expect.anything()
                );
            }
        );

        it(
            // A pointerup is the end of one tap: a second pointerup with no new
            // pointerdown has no origin and opens nothing.
            'opens the image once for a tap, and not again for a pointerup that follows it',
            async () => {
                const mockDoc = createSectionDocument();
                const img = mockDoc.createElement('img');
                Object.defineProperty(img, 'currentSrc', {
                    value: 'blob:test-img', configurable: true,
                });
                mockDoc.body.appendChild(img);

                await fireLoad(mockDoc);
                mockSend.mockClear();
                mockGet.mockClear();
                mockGet.mockReturnValueOnce(new Blob(['x'], { type: 'image/png' }));

                tap(img);
                await flush();
                firePointer(img, 'pointerup', 6, 6);
                await flush();

                expect(mockGet).toHaveBeenCalledTimes(1);
                expect(mockSend.mock.calls.filter((c: unknown[]) => c[0] === 'imageClick')).toHaveLength(1);
            }
        );

        it(
            // FMEA: an image with no resolvable source no-ops (no fetch, no
            // send, no throw). Technique: error guessing / missing-source.
            'does not send imageClick when the image has no source',
            async () => {
                const mockDoc = createSectionDocument();
                const svgImage = mockDoc.createElementNS(
                    'http://www.w3.org/2000/svg', 'image'
                );
                mockDoc.body.appendChild(svgImage);

                await fireLoad(mockDoc);
                mockSend.mockClear();
                mockGet.mockClear();
                (global.fetch as jest.Mock).mockClear();

                tap(svgImage);
                await flush();

                expect(mockGet).not.toHaveBeenCalled();
                expect(global.fetch).not.toHaveBeenCalled();
                expect(mockSend).not.toHaveBeenCalledWith(
                    'imageClick', expect.anything()
                );
            }
        );

        it(
            // FMEA: a blob: src missing from the registry (revoked / non-foliate
            // URL) drops the tap with a warning — never a silent no-op, never a
            // CSP-blocked fetch(blob:). Technique: error guessing on the miss path.
            'does not send imageClick when the blob: URL is not registered',
            async () => {
                const mockDoc = createSectionDocument();
                const img = mockDoc.createElement('img');
                Object.defineProperty(img, 'currentSrc', {
                    value: 'blob:unregistered', configurable: true,
                });
                mockDoc.body.appendChild(img);

                await fireLoad(mockDoc);
                mockSend.mockClear();
                mockGet.mockReturnValueOnce(undefined);
                const warnSpy = jest
                    .spyOn(console, 'warn')
                    .mockImplementation(() => {});

                tap(img);
                await flush();

                expect(mockGet).toHaveBeenCalledWith('blob:unregistered');
                expect(global.fetch).not.toHaveBeenCalledWith('blob:unregistered');
                expect(mockSend).not.toHaveBeenCalledWith(
                    'imageClick', expect.anything()
                );
                expect(warnSpy).toHaveBeenCalled();

                warnSpy.mockRestore();
            }
        );
    });

    /// The `layoutSettled` producer.
    ///
    /// A `ResizeObserver` on `#container` is what tells Flutter a viewport
    /// change finished re-columnizing, so every cached page-turn screenshot
    /// can be replaced. It is deliberately NOT `navigationLanded`: that channel
    /// means "a navigation is over", and a resize is the opposite instruction
    /// to the cache, so the two travel on separate routes.
    ///
    /// These cases pin the string `'layoutSettled'` at its only producer —
    /// the consumer side of the same string lives in the consumer's code.
    /// The signal is sent once, after the layout stopped changing: the
    /// container really changed size, or a setter that re-lays out changed.
    describe('layoutSettled (container ResizeObserver)', () => {
        let container: HTMLElement;

        function attachContainer(): void {
            container = document.createElement('div');
            container.id = 'container';
            const host = document.createElement('div');
            const shadow = host.attachShadow({ mode: 'open' });
            shadow.appendChild(container);
            (bridge as any)._view = undefined;
            Object.defineProperty(bridge, 'view', {
                configurable: true,
                get: () => new FakeShadowView(new FakeEmptyContentsShadowRenderer(shadow)),
            });
        }

        /** The observer fires with the size the container has now. */
        function resizeTo(width: number, height: number): void {
            Object.defineProperty(container, 'clientWidth', { configurable: true, value: width });
            Object.defineProperty(container, 'clientHeight', { configurable: true, value: height });
            const size = new FakeLaidOutSize(width, height);
            container.getBoundingClientRect = () => new FakeLaidOutRect(size) as DOMRect;
            const observers = resizeObservers.observers;
            observers[observers.length - 1].reportSizeIn(document, size);
        }

        function relocate(): void {
            findActiveView().dispatchEvent(new CustomEvent('relocate', {
                detail: { cfi: 'epubcfi(/6/4)', fraction: 0.1 },
            }));
        }

        function layoutSettledCalls(): unknown[][] {
            return mockSend.mock.calls.filter((c: unknown[]) => c[0] === 'layoutSettled');
        }

        beforeEach(async () => {
            // BookOpenService, opening the book, puts the `relocate` listener on every slot.
            await flutter.sendMainAsync({});
            resizeObservers.forgetObservers();
            mockSend.mockClear();
            jest.useFakeTimers();
        });

        it(
            '[Boundary]: a burst of resizes sends '
            + 'layoutSettled exactly once — the observer fires per animation '
            + 'frame while a divider is dragged, and one reseed per gesture is '
            + 'the point of the debounce',
            async () => {
                attachContainer();
                (bridge as any)._observeContainer();
                expect(resizeObservers.observers).toHaveLength(1);
                // The first callback only records the size.
                resizeTo(400, 800);

                for (let i = 1; i <= 12; i++) {
                    resizeTo(400 + i * 10, 800);
                    jest.advanceTimersByTime(20);
                }
                expect(layoutSettledCalls()).toHaveLength(0);

                await jest.advanceTimersByTimeAsync(500);

                expect(layoutSettledCalls()).toHaveLength(1);
                expect(mockSend).toHaveBeenCalledWith('layoutSettled');
            }
        );

        it(
            '[State transition]: re-observing disconnects the '
            + 'previous observer but the settle timer is not the observer\'s — '
            + 'a second `_onLoad` neither drops a queued send nor sends twice',
            async () => {
                attachContainer();
                (bridge as any)._observeContainer();
                resizeTo(400, 800);
                resizeTo(500, 800);

                (bridge as any)._observeContainer();

                expect(resizeObservers.observers[0].disconnectCount).toBe(1);
                expect(resizeObservers.observers).toHaveLength(2);

                await jest.advanceTimersByTimeAsync(500);
                expect(layoutSettledCalls()).toHaveLength(1);
            }
        );

        it(
            '[FMEA-lite]: an unreachable #container is reported as '
            + 'an Error and installs no observer — resize reseeding is dead '
            + 'from then on, so it must be reported as an error rather than a warning',
            async () => {
                const errorSpy = jest
                    .spyOn(console, 'error')
                    .mockImplementation(() => undefined);
                const host = document.createElement('div');
                const shadow = host.attachShadow({ mode: 'open' });
                Object.defineProperty(bridge, 'view', {
                    configurable: true,
                    get: () => new FakeShadowView(new FakeShadowRenderer(shadow)),
                });

                (bridge as any)._observeContainer();

                expect(resizeObservers.observers).toHaveLength(0);
                expect(errorSpy).toHaveBeenCalledWith(expect.any(Error));

                errorSpy.mockRestore();
            }
        );

        it(
            'the container really changing size sends layoutSettled once, '
            + 'after the layout stopped',
            async () => {
                attachContainer();
                (bridge as any)._observeContainer();
                resizeTo(400, 800);

                resizeTo(800, 400);

                await jest.advanceTimersByTimeAsync(100);
                expect(layoutSettledCalls()).toHaveLength(0);
                await jest.advanceTimersByTimeAsync(500);
                expect(layoutSettledCalls()).toHaveLength(1);
            }
        );

        it(
            'the first callback of an observer only records the size — '
            + 'opening a book sends no layoutSettled',
            async () => {
                attachContainer();
                (bridge as any)._observeContainer();

                resizeTo(400, 800);

                await jest.advanceTimersByTimeAsync(1000);
                expect(layoutSettledCalls()).toHaveLength(0);
            }
        );

        it(
            'only the height changing (a horizontal split dragged up or '
            + 'down) sends layoutSettled once',
            async () => {
                attachContainer();
                (bridge as any)._observeContainer();
                resizeTo(400, 800);

                resizeTo(400, 600);

                await jest.advanceTimersByTimeAsync(500);
                expect(layoutSettledCalls()).toHaveLength(1);
            }
        );

        it(
            'a callback with the size already recorded sends nothing',
            async () => {
                attachContainer();
                (bridge as any)._observeContainer();
                resizeTo(400, 800);

                resizeTo(400, 800);

                await jest.advanceTimersByTimeAsync(1000);
                expect(layoutSettledCalls()).toHaveLength(0);
            }
        );

        it(
            'a relocate while the timer runs pushes the send back',
            async () => {
                attachContainer();
                (bridge as any)._observeContainer();
                resizeTo(400, 800);
                resizeTo(800, 400);

                await jest.advanceTimersByTimeAsync(100);
                relocate();
                await jest.advanceTimersByTimeAsync(100);
                // 200 ms after the resize: without the push it would be sent.
                expect(layoutSettledCalls()).toHaveLength(0);

                await jest.advanceTimersByTimeAsync(500);
                expect(layoutSettledCalls()).toHaveLength(1);
            }
        );

        it(
            'a relocate with no timer running (a page turn) sends nothing',
            async () => {
                attachContainer();
                (bridge as any)._observeContainer();
                resizeTo(400, 800);

                relocate();

                await jest.advanceTimersByTimeAsync(1000);
                expect(layoutSettledCalls()).toHaveLength(0);
            }
        );
    });

    // Every setter that re-lays the pages out starts the same settle timer;
    // the setters that only repaint (colours) or change nothing do not.
    describe('layoutSettled (setters)', () => {
        let broadcastColumnCount: jest.SpyInstance;
        let frame: HTMLIFrameElement;

        function layoutSettledCalls(): unknown[][] {
            return mockSend.mock.calls.filter((c: unknown[]) => c[0] === 'layoutSettled');
        }

        /** The order in which the `layoutSettled` message was sent; 0 when it was not. */
        function findLayoutSettledSendOrder(): number {
            const at = mockSend.mock.calls.findIndex((c: unknown[]) => c[0] === 'layoutSettled');
            return at < 0 ? 0 : mockSend.mock.invocationCallOrder[at];
        }

        function relocate(): void {
            findActiveView().dispatchEvent(new CustomEvent('relocate', {
                detail: { cfi: 'epubcfi(/6/4)', fraction: 0.1 },
            }));
        }

        /** The `load` event the active view fires when a chapter is put in. */
        function loadActive(): void {
            findActiveView().book = new FakeEmptyBook([new FakeBookSection('a.xhtml')]);
            frame = document.createElement('iframe');
            document.body.appendChild(frame);
            findActiveView().dispatchEvent(new CustomEvent('load', {
                detail: { doc: frame.contentDocument, index: 0 },
            }));
        }

        beforeEach(async () => {
            // The stubbed paginator keeps the attributes it is given.
            const attributes = new Map<string, string>();
            mockRenderer.getAttribute = jest.fn((k: string) => attributes.get(k) ?? null);
            mockRenderer.render = jest.fn();
            mockRenderer.setAttribute.mockImplementation((k: string, v: string) => { attributes.set(k, v); });
            broadcastColumnCount = jest
                .spyOn(FoliatePreloadDataSource.prototype, 'broadcastColumnCount')
                .mockImplementation(() => undefined);
            jest.spyOn(console, 'error').mockImplementation(() => undefined);
            await flutter.sendMainAsync({});
            mockSend.mockClear();
            jest.useFakeTimers();
        });

        afterEach(() => {
            broadcastColumnCount.mockRestore();
            delete mockRenderer.getAttribute;
            delete mockRenderer.render;
            mockRenderer.setAttribute.mockReset();
            (console.error as jest.Mock).mockRestore();
            frame?.remove();
        });

        async function waitUntilSettledAsync(): Promise<void> {
            await jest.advanceTimersByTimeAsync(500);
        }

        it.each<[string, () => void]>([
            ['setFontSize', () => flutter.sendSetFontSize(23)],
            ['setLineHeightScale', () => flutter.sendSetLineHeightScale(2.2)],
            ['setJustified', () => flutter.sendSetJustified(true)],
            ['setSpreadMode', () => flutter.sendSetSpreadMode({ mode: 'spread' })],
            ['setMaxInlineSize', () => flutter.sendSetMaxInlineSize({ pixels: 640 })],
        ])('%s changing its value sends layoutSettled once, after the layout stopped',
            async (_name, change) => {
                change();

                await jest.advanceTimersByTimeAsync(100);
                expect(layoutSettledCalls()).toHaveLength(0);
                await waitUntilSettledAsync();
                expect(layoutSettledCalls()).toHaveLength(1);
                expect(mockSend).toHaveBeenCalledWith('layoutSettled');
            }
        );

        it('a run of changes sends one layoutSettled, after the last',
            async () => {
                for (let size = 20; size < 32; size++) {
                    flutter.sendSetFontSize(size);
                    await jest.advanceTimersByTimeAsync(30);
                }
                expect(layoutSettledCalls()).toHaveLength(0);

                await waitUntilSettledAsync();

                expect(layoutSettledCalls()).toHaveLength(1);
            }
        );
        it.each<[string, () => void]>([
            ['setFontSize', () => flutter.sendSetFontSize(23)],
            ['setLineHeightScale', () => flutter.sendSetLineHeightScale(2.2)],
            ['setJustified', () => flutter.sendSetJustified(true)],
            ['setSpreadMode', () => flutter.sendSetSpreadMode({ mode: 'spread' })],
            ['setMaxInlineSize', () => flutter.sendSetMaxInlineSize({ pixels: 640 })],
        ])('%s sent again with the value it has sends nothing',
            async (_name, change) => {
                change();
                await waitUntilSettledAsync();
                mockSend.mockClear();

                change();

                await waitUntilSettledAsync();
                expect(layoutSettledCalls()).toHaveLength(0);
            }
        );

        it('setMaxInlineSize changing its value puts the new max-inline-size '
            + 'on the loaded renderer and lays it out again',
            () => {
                flutter.sendSetMaxInlineSize({ pixels: 640 });

                expect(mockRenderer.getAttribute('max-inline-size')).toBe('640px');
                expect(mockRenderer.render).toHaveBeenCalled();

                mockRenderer.render!.mockClear();
                flutter.sendSetMaxInlineSize({ pixels: 800 });

                expect(mockRenderer.getAttribute('max-inline-size')).toBe('800px');
                expect(mockRenderer.render).toHaveBeenCalled();
            }
        );

        it('setMaxInlineSize sent again with the value it has does not '
            + 'write the attribute or lay out again',
            () => {
                flutter.sendSetMaxInlineSize({ pixels: 640 });
                // Anything that rewrote it would put 640 back.
                mockRenderer.setAttribute('max-inline-size', 'untouched');
                mockRenderer.setAttribute.mockClear();
                mockRenderer.render!.mockClear();

                flutter.sendSetMaxInlineSize({ pixels: 640 });

                expect(mockRenderer.setAttribute).not.toHaveBeenCalled();
                expect(mockRenderer.render).not.toHaveBeenCalled();
                expect(mockRenderer.getAttribute('max-inline-size')).toBe('untouched');
            }
        );

        it('a page turn (relocate with no timer running) sends nothing',
            async () => {
                relocate();

                await waitUntilSettledAsync();
                expect(layoutSettledCalls()).toHaveLength(0);
            }
        );

        it('a page turn after a settle was sent sends nothing more',
            async () => {
                flutter.sendSetFontSize(23);
                await waitUntilSettledAsync();
                expect(layoutSettledCalls()).toHaveLength(1);

                relocate();

                await waitUntilSettledAsync();
                expect(layoutSettledCalls()).toHaveLength(1);
            }
        );

        it('a relocate while the timer runs pushes the send back',
            async () => {
                flutter.sendSetFontSize(23);
                await jest.advanceTimersByTimeAsync(100);
                relocate();
                await jest.advanceTimersByTimeAsync(100);
                expect(layoutSettledCalls()).toHaveLength(0);

                await waitUntilSettledAsync();

                expect(layoutSettledCalls()).toHaveLength(1);
            }
        );

        it('a chapter change (the active view loads) sends nothing',
            async () => {
                loadActive();

                await waitUntilSettledAsync();
                expect(layoutSettledCalls()).toHaveLength(0);
            }
        );

        it('the settle timer is not cleared by an active load — a font '
            + 'size change followed within 150 ms by a load still sends',
            async () => {
                flutter.sendSetFontSize(23);
                await jest.advanceTimersByTimeAsync(50);

                loadActive();

                await waitUntilSettledAsync();
                expect(layoutSettledCalls()).toHaveLength(1);
            }
        );

        it('setFontColor sends nothing',
            async () => {
                flutter.sendSetFontColor('rgba(10, 20, 30, 1)');

                await waitUntilSettledAsync();
                expect(layoutSettledCalls()).toHaveLength(0);
            }
        );

        describe('the page colour pushed to the text-mark service', () => {
            afterEach(() => {
                document.documentElement.style.removeProperty('--reader-page-color');
            });

            it('a page colour Flutter pushes sends nothing: nothing is laid out again',
                async () => {
                    graph.textMarkService;
                    const call = [...mockRegister.mock.calls].reverse()
                        .find((c: unknown[]) => c[0] === 'setPageColor');

                    (call![1] as (data: unknown) => void)('rgba(18.0, 18.0, 18.0, 1.0)');

                    await waitUntilSettledAsync();
                    expect(layoutSettledCalls()).toHaveLength(0);
                }
            );
        });

        // Flutter sends settings before `main`, when the view exists but
        // foliate has not set its renderer yet (it does in `open`).
        describe('before the view has a renderer', () => {
            beforeEach(() => {
                delete findActiveView().renderer;
            });

            afterEach(() => {
                findActiveView().renderer = mockRenderer;
            });

            it.each<[string, () => void]>([
                ['setFontSize', () => flutter.sendSetFontSize(23)],
                ['setLineHeightScale', () => flutter.sendSetLineHeightScale(2.2)],
                ['setJustified', () => flutter.sendSetJustified(true)],
                ['setSpreadMode', () => flutter.sendSetSpreadMode({ mode: 'spread' })],
                ['setMaxInlineSize', () => flutter.sendSetMaxInlineSize({ pixels: 640 })],
            ])('%s starts no settle timer', async (_name, change) => {
                change();

                await waitUntilSettledAsync();
                expect(layoutSettledCalls()).toHaveLength(0);
            });

            it.each<[string, () => void]>([
                ['setFontSize', () => flutter.sendSetFontSize(23)],
                ['setLineHeightScale', () => flutter.sendSetLineHeightScale(2.2)],
                ['setJustified', () => flutter.sendSetJustified(true)],
            ])('%s does not pause the reading aid', (_name, change) => {
                const pause = jest.spyOn(ReadingAidService.prototype, 'handleBaseStyleChanging');

                change();

                expect(pause).not.toHaveBeenCalled();
                pause.mockRestore();
            });
        });

        it('setFontSize, setLineHeightScale and setJustified with the same value do not '
            + 'pause the reading aid',
            async () => {
                flutter.sendSetFontSize(23);
                flutter.sendSetLineHeightScale(2.2);
                flutter.sendSetJustified(true);
                await waitUntilSettledAsync();
                const pause = jest.spyOn(ReadingAidService.prototype, 'handleBaseStyleChanging');

                flutter.sendSetFontSize(23);
                flutter.sendSetLineHeightScale(2.2);
                flutter.sendSetJustified(true);

                expect(pause).not.toHaveBeenCalled();
                pause.mockRestore();
            }
        );

        // Read-aloud follows a relayout before Flutter is told the
        // layout settled, so the page-turn screenshot is taken of the page
        // the sentence was brought back to.
        describe('read-aloud on a settled layout', () => {
            /** Lets queued microtasks run without moving the fake clock, so no frame passes. */
            async function flushMicrotasksAsync(): Promise<void> {
                for (let i = 0; i < 20; i++) {
                    await Promise.resolve();
                }
            }

            /** What [settling] rejects with; null when it resolves. */
            async function readRejectionAsync(settling: Promise<void>): Promise<unknown> {
                try {
                    await settling;
                    return null;
                } catch (error) {
                    return error;
                }
            }

            let handleLayoutSettled: jest.SpyInstance;
            let forgetJudgements: jest.SpyInstance;
            let remeasure: jest.SpyInstance;

            afterEach(() => {
                handleLayoutSettled?.mockRestore();
                forgetJudgements?.mockRestore();
                remeasure?.mockRestore();
                tearDownLayout();
            });

            it('the reading aid, then the read text forgotten, then the highlight measured again, '
                + 'and layoutSettled sent last',
                async () => {
                    handleLayoutSettled = jest.spyOn(ReadingAidService.prototype, 'handleLayoutSettled');
                    forgetJudgements = jest.spyOn(graph.bookTextDocumentRepository, 'forgetJudgements');
                    remeasure = jest.spyOn(ReadAloudService.prototype, 'remeasureAsync');

                    flutter.sendSetFontSize(23);
                    await waitUntilSettledAsync();

                    expect(layoutSettledCalls()).toHaveLength(1);
                    const orders = [handleLayoutSettled, forgetJudgements, remeasure]
                        .map((spy) => spy.mock.invocationCallOrder);
                    expect(orders.map((order) => order.length)).toEqual([1, 1, 1]);
                    const sequence = [...orders.map((order) => order[0]), findLayoutSettledSendOrder()];
                    expect(sequence).toEqual([...sequence].sort((a, b) => a - b));
                }
            );

            it('layoutSettled waits for the highlight to be measured again',
                async () => {
                    let release: () => void = () => undefined;
                    remeasure = jest.spyOn(ReadAloudService.prototype, 'remeasureAsync')
                        .mockReturnValue(new Promise<void>((resolve) => { release = resolve; }));

                    flutter.sendSetFontSize(23);
                    await waitUntilSettledAsync();
                    expect(remeasure).toHaveBeenCalledTimes(1);
                    expect(layoutSettledCalls()).toHaveLength(0);

                    release();
                    await flushMicrotasksAsync();
                    expect(layoutSettledCalls()).toHaveLength(1);
                }
            );

            // The page-turn screenshot is taken again only on layoutSettled,
            // so a failed measurement must not leave the old one in use. The
            // failure is a program error: the settle rejects with it as it
            // was, for FlutterLogDataSource to report as an unhandled rejection, and is
            // not turned into a device-only warning.
            it('a highlight measurement that fails still sends layoutSettled, '
                + 'and the settle rejects with the failure as it was',
                async () => {
                    const failure = new TypeError('a bug of our own');
                    remeasure = jest.spyOn(ReadAloudService.prototype, 'remeasureAsync')
                        .mockRejectedValue(failure);
                    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
                    const outcomes: Promise<unknown>[] = [];
                    const sendAsync = (ReaderLayoutSettledService.prototype as any).onLayoutSettledAsync;
                    // The timer drops the settle's promise, so its outcome is
                    // read off it here, as soon as it is made.
                    const send = jest.spyOn(ReaderLayoutSettledService.prototype as any, 'onLayoutSettledAsync')
                        .mockImplementation(function (this: ReaderLayoutSettledService): Promise<void> {
                            const settling: Promise<void> = sendAsync.call(this);
                            outcomes.push(readRejectionAsync(settling));
                            return settling;
                        });

                    try {
                        flutter.sendSetFontSize(23);
                        await waitUntilSettledAsync();

                        expect(layoutSettledCalls()).toHaveLength(1);
                        expect(await Promise.all(outcomes)).toEqual([failure]);
                        expect(warn).not.toHaveBeenCalledWith(expect.anything(), failure);
                    } finally {
                        send.mockRestore();
                        warn.mockRestore();
                    }
                }
            );

            it('the read text is judged again on the new layout', async () => {
                const local: FakeSheet = { late: new FakeStyle() };
                const { doc } = layOutSection('<p>kept</p><p class="late">later hidden</p>', local);
                const blockReader = buildBookTextBlockDataSource();
                async function readAsync(): Promise<string[]> {
                    const blocks = await graph.bookTextDocumentRepository.listBlocksAsync(doc, UNLINKED_BOOK, 0);
                    return blocks.map((block) => blockReader.readBlock(block).text);
                }
                expect(await readAsync()).toEqual(['kept', 'later hidden']);

                // A new style hides the second paragraph; until the layout
                // settles the reader keeps the judgement it had.
                local.late.display = 'none';
                expect(await readAsync()).toEqual(['kept', 'later hidden']);

                flutter.sendSetFontSize(23);
                await waitUntilSettledAsync();

                expect(await readAsync()).toEqual(['kept']);
            });
        });

        // A chapter's layout can change after it is put in view without the
        // container changing size or any setter being sent: web fonts coming
        // in reflow it, so a sentence read aloud can move to another page.
        // That change settles like any other. The order is foliate's
        // (paginator.js `View.load`): `load` is sent from `afterLoad` while
        // the frame is still `display: none`, so the document is not laid
        // out yet; `render()` lays it out in the same task, right after; the
        // fonts re-expand it later (`doc.fonts.ready.then(expand)`). Laying a
        // chapter out after its load is no change of layout, so a chapter
        // load alone never costs a page-turn screenshot or brings read-aloud
        // back to its sentence.
        describe('a chapter whose layout changes after it is put in view', () => {
            const notLaidOut = new FakeLaidOutSize(0, 0);
            const staleColumns = new FakeLaidOutSize(500, 900);
            const laidOut = new FakeLaidOutSize(600, 900);
            const reflowed = new FakeLaidOutSize(1200, 900);
            const reflowedTaller = new FakeLaidOutSize(600, 1000);
            let chapters: FakeLaidOutChapter[];
            let handleLayoutSettled: jest.SpyInstance | null = null;
            let forgetJudgements: jest.SpyInstance | null = null;
            let remeasure: jest.SpyInstance | null = null;

            /**
             * The active view loads a chapter at [sizeAtLoad], foliate lays it
             * out at [laidOut] in the same task, and the observers watching it
             * get their first report a frame later, at that size.
             */
            async function loadChapterAsync(sizeAtLoad: FakeLaidOutSize = notLaidOut): Promise<FakeLaidOutChapter> {
                const chapter = new FakeLaidOutChapter(sizeAtLoad);
                chapters.push(chapter);
                findActiveView().book = new FakeEmptyBook([new FakeBookSection('a.xhtml'), new FakeBookSection('b.xhtml')]);
                findActiveView().dispatchEvent(new CustomEvent('load', {
                    detail: { doc: chapter.doc, index: chapters.length - 1 },
                }));
                chapter.resizeTo(laidOut);
                await jest.advanceTimersByTimeAsync(16);
                resizeObservers.reportSizeIn(chapter.doc, laidOut);
                await jest.advanceTimersByTimeAsync(0);
                return chapter;
            }

            /** [chapter] is laid out again at [size] and the observers watching it hear of it. */
            async function relayOutAsync(chapter: FakeLaidOutChapter, size: FakeLaidOutSize): Promise<void> {
                chapter.resizeTo(size);
                resizeObservers.reportSizeIn(chapter.doc, size);
                await jest.advanceTimersByTimeAsync(0);
            }

            beforeEach(() => {
                chapters = [];
            });

            afterEach(() => {
                chapters.forEach((chapter) => chapter.frame.remove());
                handleLayoutSettled?.mockRestore();
                forgetJudgements?.mockRestore();
                remeasure?.mockRestore();
                handleLayoutSettled = null;
                forgetJudgements = null;
                remeasure = null;
            });

            it('a chapter loaded before it is laid out, then laid out and first reported '
                + 'at that size, sends nothing',
                async () => {
                    await loadChapterAsync();

                    await waitUntilSettledAsync();
                    await waitUntilSettledAsync();
                    expect(layoutSettledCalls()).toHaveLength(0);
                }
            );

            // A preload slot taken into view is sent a `load` again and laid
            // out again at once when its columns were laid out at a stale width.
            it('a preloaded chapter taken into view and laid out again right after its load '
                + 'sends nothing',
                async () => {
                    await loadChapterAsync(staleColumns);

                    await waitUntilSettledAsync();
                    await waitUntilSettledAsync();
                    expect(layoutSettledCalls()).toHaveLength(0);
                }
            );

            it('fonts coming in later and changing the chapter\'s width send '
                + 'layoutSettled once, after the layout stopped',
                async () => {
                    const chapter = await loadChapterAsync();
                    await waitUntilSettledAsync();
                    expect(layoutSettledCalls()).toHaveLength(0);

                    await relayOutAsync(chapter, reflowed);

                    await jest.advanceTimersByTimeAsync(100);
                    expect(layoutSettledCalls()).toHaveLength(0);
                    await waitUntilSettledAsync();
                    expect(layoutSettledCalls()).toHaveLength(1);
                    expect(mockSend).toHaveBeenCalledWith('layoutSettled');

                    await waitUntilSettledAsync();
                    expect(layoutSettledCalls()).toHaveLength(1);
                }
            );

            it('fonts coming in later and changing only the chapter\'s height send '
                + 'layoutSettled once',
                async () => {
                    const chapter = await loadChapterAsync();
                    await waitUntilSettledAsync();

                    await relayOutAsync(chapter, reflowedTaller);

                    await waitUntilSettledAsync();
                    expect(layoutSettledCalls()).toHaveLength(1);
                }
            );

            it('the change runs the reading aid, then the read text forgotten, then the '
                + 'highlight measured again, and sends layoutSettled last',
                async () => {
                    const chapter = await loadChapterAsync();
                    await waitUntilSettledAsync();
                    handleLayoutSettled = jest.spyOn(ReadingAidService.prototype, 'handleLayoutSettled');
                    forgetJudgements = jest.spyOn(graph.bookTextDocumentRepository, 'forgetJudgements');
                    remeasure = jest.spyOn(ReadAloudService.prototype, 'remeasureAsync');

                    await relayOutAsync(chapter, reflowed);
                    await waitUntilSettledAsync();

                    expect(layoutSettledCalls()).toHaveLength(1);
                    const orders = [handleLayoutSettled, forgetJudgements, remeasure]
                        .map((spy) => spy.mock.invocationCallOrder);
                    expect(orders.map((order) => order.length)).toEqual([1, 1, 1]);
                    const sequence = [...orders.map((order) => order[0]), findLayoutSettledSendOrder()];
                    expect(sequence).toEqual([...sequence].sort((a, b) => a - b));
                }
            );

            it('a later report at the size already recorded sends nothing',
                async () => {
                    const chapter = await loadChapterAsync();

                    await relayOutAsync(chapter, laidOut);

                    await waitUntilSettledAsync();
                    expect(layoutSettledCalls()).toHaveLength(0);
                }
            );

            it('two changes of the chapter within 150 ms send layoutSettled once',
                async () => {
                    const chapter = await loadChapterAsync();
                    await waitUntilSettledAsync();

                    await relayOutAsync(chapter, reflowed);
                    await jest.advanceTimersByTimeAsync(60);
                    await relayOutAsync(chapter, reflowedTaller);

                    await waitUntilSettledAsync();
                    expect(layoutSettledCalls()).toHaveLength(1);
                }
            );

            it('a change of the chapter while the settle timer runs pushes the send back, '
                + 'and still sends once',
                async () => {
                    const chapter = await loadChapterAsync();
                    flutter.sendSetFontSize(23);
                    await jest.advanceTimersByTimeAsync(100);

                    await relayOutAsync(chapter, reflowed);
                    await jest.advanceTimersByTimeAsync(140);
                    // 240 ms after the font size: without the push it would be sent by now.
                    expect(layoutSettledCalls()).toHaveLength(0);

                    await waitUntilSettledAsync();
                    expect(layoutSettledCalls()).toHaveLength(1);
                }
            );

            it('a change of a chapter no longer in view sends nothing; '
                + 'one of the chapter in view still sends',
                async () => {
                    const left = await loadChapterAsync();
                    const inView = await loadChapterAsync();
                    await waitUntilSettledAsync();

                    await relayOutAsync(left, reflowed);
                    await waitUntilSettledAsync();
                    expect(layoutSettledCalls()).toHaveLength(0);

                    await relayOutAsync(inView, reflowed);
                    await waitUntilSettledAsync();
                    expect(layoutSettledCalls()).toHaveLength(1);
                }
            );
        });
    });

    // `setSpreadMode` lays out two columns for 'spread' and one for anything
    // else, so a mode string the two sides stopped agreeing on would show a
    // single column with no error on either side. Each mode the host sends
    // (`test/fixtures/reader_bridge_codes/codes.json`) is sent here and read back as the column
    // count broadcast to the paginators.
    describe('setSpreadMode — the modes Dart sends (shared fixture)', () => {
        const { sent, neverSent } = readBridgeCodesOf('SpreadMode');
        const columnCountOfMode: Record<string, number> = {
            single: 1,
            spread: 2,
        };
        let broadcastColumnCount: jest.SpyInstance;

        function setSpreadMode(mode: string): void {
            flutter.sendSetSpreadMode({ mode: mode as ColumnLayoutSpreadModeEnum });
        }

        beforeEach(() => {
            // The stubbed paginator cannot re-lay out, so the broadcast is
            // observed and not run.
            broadcastColumnCount = jest
                .spyOn(FoliatePreloadDataSource.prototype, 'broadcastColumnCount')
                .mockImplementation(() => undefined);
        });

        afterEach(() => {
            broadcastColumnCount.mockRestore();
        });

        it('has a column count for every mode Dart sends, and for no other', () => {
            expect(neverSent).toEqual([]);
            expect(Object.keys(columnCountOfMode).sort()).toEqual([...sent].sort());
        });

        it.each(sent)('mode "%s" lays out its own column count', (code) => {
            // Start from the other mode so that sending `code` is a change; a
            // mode already in effect is dropped before any layout.
            const other = sent.find((mode) => mode !== code);
            setSpreadMode(other as string);
            broadcastColumnCount.mockClear();

            setSpreadMode(code);

            expect(broadcastColumnCount).toHaveBeenCalledTimes(1);
            expect(broadcastColumnCount).toHaveBeenCalledWith(columnCountOfMode[code]);
        });

        it('a mode it does not know is single: a reader already in single lays out nothing', () => {
            setSpreadMode('single');
            broadcastColumnCount.mockClear();

            setSpreadMode('triple');

            expect(broadcastColumnCount).not.toHaveBeenCalled();
        });
    });

    describe('page geometry of a rect', () => {
        // The visible page spans [start - size, start) in content space.
        function buildRect(left: number, top: number, size = 10): DOMRect {
            return new DOMRect(left, top, size, size);
        }

        beforeEach(() => {
            Object.assign(mockRenderer, { start: 800, size: 400 });
        });

        it.each([
            [399, -1], [400, 0], [799, 0], [800, 1], [1199, 1], [1200, 2],
        ])('a rect starting at %i lies on page %i', (left, page) => {
            expect(bridge.findPageIndexOfRect(buildRect(left, 0))).toBe(page);
        });

        it('measures vertical-rl layouts along the top edge', () => {
            (bridge as any)._isVerticalRl = true;

            expect(bridge.findPageIndexOfRect(buildRect(0, 800))).toBe(1);
            expect(bridge.findPageIndexOfRect(buildRect(800, 0))).toBe(-1);
        });

        it.each([[0], [-400], [Number.NaN], [undefined]])(
            'a layout with page size %p puts every rect on the visible page',
            (size) => {
                Object.assign(mockRenderer, { size });

                expect(bridge.findPageIndexOfRect(buildRect(5000, 0))).toBe(0);
                expect(bridge.findPageIndexOfRect(buildRect(-5000, 0))).toBe(0);
            },
        );

        it('a rect with no finite position lies on the visible page', () => {
            expect(bridge.findPageIndexOfRect(buildRect(Number.POSITIVE_INFINITY, 0))).toBe(0);
            expect(bridge.findPageIndexOfRect(buildRect(Number.NaN, 0))).toBe(0);
        });

        describe('the pages a range is on', () => {
            /** A range of the document the view holds, whose boxes are [rects]. */
            function buildRange(rects: DOMRect[]): Range {
                const doc = document.implementation.createHTMLDocument('');
                (bridge as any)._documentViews.set(doc, bridge.view);
                const range = doc.createRange();
                range.selectNodeContents(doc.body);
                range.getClientRects = () => rects as unknown as DOMRectList;
                return range;
            }

            beforeEach(() => {
                Object.assign(mockRenderer, { sideProp: 'width', getAttribute: jest.fn(() => 'ltr') });
            });

            it.each([
                { name: 'at the start of the chapter', rects: [buildRect(0, 0)], pages: [1] },
                { name: 'on the page in view', rects: [buildRect(400, 0), buildRect(790, 0)], pages: [2] },
                { name: 'over a page end', rects: [buildRect(700, 0), buildRect(800, 0)], pages: [2, 3] },
                { name: 'with one box over a page end', rects: [buildRect(795, 0)], pages: [2, 3] },
                { name: 'far from the page in view', rects: [buildRect(4000, 0)], pages: [11] },
                { name: 'with no box', rects: [], pages: [] },
            ])('$name: $pages', ({ rects, pages }) => {
                expect(bridge.listPagesOfRange(buildRange(rects))).toEqual(pages);
            });

            it('are counted down the page in vertical text', () => {
                Object.assign(mockRenderer, { sideProp: 'height' });

                expect(bridge.listPagesOfRange(buildRange([buildRect(900, 100), buildRect(0, 400)]))).toEqual([1, 2]);
            });

            it('are not told for text that runs right to left', () => {
                Object.assign(mockRenderer, {
                    getAttribute: jest.fn((name: string) => (name === 'dir' ? 'rtl' : null)),
                });

                expect(bridge.listPagesOfRange(buildRange([buildRect(0, 0)]))).toBeNull();
            });

            it('are not told for a fixed-layout page', () => {
                jest.replaceProperty(bridge.view, 'isFixedLayout', true);

                expect(bridge.listPagesOfRange(buildRange([buildRect(0, 0)]))).toBeNull();
            });

            it('are not told before the first layout, nor for a document in no view', () => {
                const range = buildRange([buildRect(0, 0)]);
                const strayDocument = document.implementation.createHTMLDocument('');
                const strayRange = strayDocument.createRange();
                strayRange.selectNodeContents(strayDocument.body);
                Object.assign(mockRenderer, { size: 0 });

                expect(bridge.listPagesOfRange(range)).toBeNull();
                expect(bridge.listPagesOfRange(strayRange)).toBeNull();
            });
        });

        it('isRectOnCurrentPage: overlapping the visible column is on the page', () => {
            expect(bridge.isRectOnCurrentPage(buildRect(790, 0))).toBe(true);
            expect(bridge.isRectOnCurrentPage(buildRect(800, 0))).toBe(false);
            expect(bridge.isRectOnCurrentPage(buildRect(391, 0))).toBe(true);
            expect(bridge.isRectOnCurrentPage(buildRect(389, 0, 10))).toBe(false);
            expect(bridge.isRectOnCurrentPage(buildRect(500, 0, 0))).toBe(false);
        });

        it('isRectOnCurrentPage: vertical-rl overlaps along the top edge', () => {
            (bridge as any)._isVerticalRl = true;

            expect(bridge.isRectOnCurrentPage(buildRect(0, 500))).toBe(true);
            expect(bridge.isRectOnCurrentPage(buildRect(500, 900))).toBe(false);
        });
    });

    // The reading aid's part in a layout change, driven through the real bridge
    // route (`setReadingAid`) and the once-per-doc `load` hook. The spacing
    // classes themselves are pinned in `ReadingAidService.spacing.test.ts`.
    describe('the reading aid and layout changes', () => {
        let frame: HTMLIFrameElement;
        let doc: Document;
        let getComputedStyleSpy: jest.Mock;

        /** Build a doc with a real window whose style read is observable. */
        function makeDoc(writingMode: string): void {
            frame = document.createElement('iframe');
            document.body.appendChild(frame);
            doc = frame.contentDocument as Document;
            getComputedStyleSpy = jest.fn().mockReturnValue({ writingMode, getPropertyValue: () => '' });
            (frame.contentWindow as any).getComputedStyle = getComputedStyleSpy;
        }

        async function fireLoad(target: Document): Promise<void> {
            await flutter.sendMainAsync({});
            const loadCall = mockView.addEventListener.mock.calls.find(
                (call: any[]) => call[0] === 'load'
            );
            (loadCall[1] as (e: object) => void)({
                detail: { doc: target, index: 0 },
            });
        }

        /** Send the `setReadingAid` bridge message the Flutter side sends. */
        function sendReadingAid(data: object): void {
            const call = [...mockRegister.mock.calls].reverse().find(
                (c: any[]) => c[0] === 'setReadingAid'
            );
            (call![1] as (d: object) => void)(data);
        }

        beforeEach(() => {
            mockRenderer.getContents.mockReturnValue([]);
        });

        afterEach(() => {
            mockRenderer.getContents.mockReturnValue([]);
            frame?.remove();
        });

        // The reading aid's part in a layout change: spacing mode decides the
        // settle signal; the redraw waits for the settle point; a colour
        // change repaints at once and never pauses the aid.
        describe('layoutSettled and the reading aid', () => {
            function layoutSettledCalls(): unknown[][] {
                return mockSend.mock.calls.filter((c: unknown[]) => c[0] === 'layoutSettled');
            }

            let overlayer: SpyOverlayer;

            /** Aid on for a doc of the given writing mode, then settled. */
            async function startAid(writingMode: string, zhReadingMode: string): Promise<void> {
                makeDoc(writingMode);
                await fireLoad(doc);
                graph.readingAidService;
                overlayer = new SpyOverlayer();
                mockRenderer.getContents.mockReturnValue([{ doc, index: 0, overlayer }]);
                jest.useFakeTimers();
                sendReadingAid({ enabled: true, zhReadingMode, language: 'chinese' });
                await jest.advanceTimersByTimeAsync(1000);
                mockSend.mockClear();
            }

            it('a layout change that pauses nothing draws nothing again '
                + 'while the aid is on',
                async () => {
                    await startAid('horizontal-tb', 'hanyuPinyin');
                    const service = graph.readingAidService as any;
                    const draw = jest.spyOn(service, '_drawVisible');

                    // As when late web fonts lay the chapter out again.
                    graph.foliateReaderRepository.startLayoutSettleTimer();
                    await jest.advanceTimersByTimeAsync(1000);

                    expect(layoutSettledCalls()).toHaveLength(1);
                    expect(draw).not.toHaveBeenCalled();
                }
            );

            it('setJustified moves the characters: the readings are drawn again '
                + 'once, when the layout settles',
                async () => {
                    await startAid('horizontal-tb', 'hanyuPinyin');
                    const service = graph.readingAidService as any;
                    const draw = jest.spyOn(service, '_drawVisible');

                    flutter.sendSetJustified(true);
                    expect(draw).not.toHaveBeenCalled();
                    await jest.advanceTimersByTimeAsync(1000);

                    expect(layoutSettledCalls()).toHaveLength(1);
                    expect(draw).toHaveBeenCalledTimes(1);
                }
            );

            it('setFontColor does not pause the aid: it repaints the '
                + 'current page and never goes through handleBaseStyleChanging',
                async () => {
                    await startAid('horizontal-tb', 'hanyuPinyin');
                    const service = graph.readingAidService;
                    const pause = jest.spyOn(service, 'handleBaseStyleChanging');
                    const draw = jest.spyOn(service as any, '_drawVisible')
                        .mockImplementation(() => undefined);

                    flutter.sendSetFontColor('rgba(10, 20, 30, 1)');
                    await jest.advanceTimersByTimeAsync(0);
                    await jest.advanceTimersByTimeAsync(20);

                    expect(pause).not.toHaveBeenCalled();
                    expect((service as any)._isSuspended).toBe(false);
                    expect(draw).toHaveBeenCalled();
                    expect(layoutSettledCalls()).toHaveLength(0);
                    draw.mockRestore();
                }
            );

            it('setFontColor clears every slot\'s readings and forgets '
                + 'the pages already drawn',
                async () => {
                    await startAid('horizontal-tb', 'hanyuPinyin');
                    const service = graph.readingAidService as any;
                    jest.spyOn(service, '_drawVisible').mockImplementation(() => undefined);
                    const preloaded = document.implementation.createHTMLDocument('preloaded');
                    service._pageKeyByDoc.set(preloaded, 'page-3');
                    service._drawRecordByDoc.set(preloaded, { keys: ['reading:0'], aboveReadingMap: new Map() });
                    const allSlots = jest.spyOn(bridge, 'getAllLoadedContents');

                    flutter.sendSetFontColor('rgba(10, 20, 30, 1)');
                    await jest.advanceTimersByTimeAsync(20);

                    expect(allSlots).toHaveBeenCalled();
                    expect(service._pageKeyByDoc.has(preloaded)).toBe(false);
                    expect(service._drawRecordByDoc.has(preloaded)).toBe(false);
                }
            );

            it('turning back to a preloaded chapter after a colour change '
                + 'draws its readings again',
                async () => {
                    await startAid('horizontal-tb', 'hanyuPinyin');
                    const service = graph.readingAidService as any;
                    const annotate = jest.spyOn(service, '_annotateDocAsync')
                        .mockResolvedValue(undefined);
                    const preloaded = document.implementation.createHTMLDocument('preloaded');
                    mockRenderer.getContents.mockReturnValue([
                        { doc, index: 0, overlayer },
                        { doc: preloaded, index: 1, overlayer },
                    ]);
                    service.annotateActive(bridge.view, preloaded);
                    expect(annotate).toHaveBeenCalledTimes(1);
                    service.annotateActive(bridge.view, preloaded);
                    // Drawn once for this page: the repeat is skipped.
                    expect(annotate).toHaveBeenCalledTimes(1);

                    flutter.sendSetFontColor('rgba(10, 20, 30, 1)');
                    await jest.advanceTimersByTimeAsync(100);
                    annotate.mockClear();
                    service.annotateActive(bridge.view, preloaded);

                    expect(annotate).toHaveBeenCalledWith(preloaded, overlayer, expect.anything());
                }
            );

            it('a font size change redraws the readings at the settle '
                + 'point, not on a timer of the aid\'s own',
                async () => {
                    await startAid('horizontal-tb', 'hanyuPinyin');
                    const service = graph.readingAidService as any;
                    const draw = jest.spyOn(service, '_drawVisible')
                        .mockImplementation(() => undefined);
                    flutter.sendSetFontSize(27);

                    // The old own timer fired at 200 ms; the settle point is
                    // 150 ms plus two frames, so look just before the frames.
                    await jest.advanceTimersByTimeAsync(149);
                    expect(draw).not.toHaveBeenCalled();
                    expect(layoutSettledCalls()).toHaveLength(0);

                    await jest.advanceTimersByTimeAsync(500);

                    expect(layoutSettledCalls()).toHaveLength(1);
                    expect(draw).toHaveBeenCalled();
                }
            );

            it('a line height change keeps the readings paused until the '
                + 'settle point',
                async () => {
                    await startAid('horizontal-tb', 'hanyuPinyin');
                    const service = graph.readingAidService as any;

                    flutter.sendSetLineHeightScale(2.4);

                    expect(service._isSuspended).toBe(true);
                    await jest.advanceTimersByTimeAsync(500);
                    expect(service._isSuspended).toBe(false);
                }
            );
        });
    });
});
