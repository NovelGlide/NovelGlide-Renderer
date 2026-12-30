import {
    FakeEmptyBook, FakeFoliateRenderer, createFakeFoliateView, type FakeFoliateViewElement,
} from './FakeFoliateViewElement';
import { FakeBookSection } from './FakeBookSection';
import { FakeLaidOutSize, FakeResizeObserverRegistry } from './FakeResizeObserver';
import { FakeBookEntryLoader } from './FakeBookEntryLoader';
import { ReaderGraph } from './ReaderGraph';
import { tearDownLayout } from './FakeLayout';

/** The book the entry loader opens in a `ReaderPage`: no table of contents and no sections. */
const EMPTY_BOOK = new FakeEmptyBook();

/**
 * A page of the reader over stand-in foliate views: a `ReaderGraph` whose three
 * slots are `div`s carrying the view's methods as mocks, over one shared
 * stand-in paginator, and the entry loader answering "no chapter refused". The
 * test file mocks `@foliate/view.js` (`jest.mock` is hoisted per file), calls [setUp] in `beforeEach` and
 * [tearDown] in `afterEach`, then drives Flutter's routes through
 * `graph.flutter` and foliate's events through [activeView].
 */
export class ReaderPage {
    /** The paginator every stand-in view shares. */
    readonly renderer = new FakeFoliateRenderer();

    /** Every `<foliate-view>` the reader created: active, previous, next. */
    readonly views: FakeFoliateViewElement[] = [];

    readonly openBookAsync = jest.fn();

    readonly findChapterLoadFailure = jest.fn();

    readonly hasUnreachableSection = jest.fn();

    private readonly _resizeObservers = new FakeResizeObserverRegistry();

    private readonly _sectionFrames: HTMLIFrameElement[] = [];

    private _graph: ReaderGraph | null = null;

    /** [createView] makes each `<foliate-view>`; the default stand-in has the paginator, a fixed-layout test gives one over `foliate-fxl`. */
    constructor(
        private readonly _createView: (
            createElement: (tag: string) => HTMLElement,
            renderer: FakeFoliateRenderer,
        ) => FakeFoliateViewElement = createFakeFoliateView,
    ) {}

    /** The reader's parts, built by [setUp]. */
    get graph(): ReaderGraph {
        if (this._graph === null) {
            throw new Error('the page is not set up');
        }
        return this._graph;
    }

    /** The messages sent to Flutter, as `send` was called with them. */
    get sent(): jest.Mock {
        return this.graph.flutterChannelDataSource.sendMock;
    }

    setUp(): void {
        jest.clearAllMocks();
        Object.assign(this.renderer, new FakeFoliateRenderer(), {
            render: jest.fn(),
            shadowRoot: undefined,
            start: 800,
            size: 400,
        });
        this.views.length = 0;
        this._installFakeFoliateViews();
        this._resizeObservers.install();

        const app = document.createElement('div');
        app.id = 'app';
        document.body.appendChild(app);

        this.openBookAsync.mockResolvedValue(EMPTY_BOOK);
        this.findChapterLoadFailure.mockReturnValue(null);
        this.hasUnreachableSection.mockReturnValue(false);
        jest.useFakeTimers({ advanceTimers: 1 });
        this._graph = new ReaderGraph(
            new FakeBookEntryLoader(
                this.openBookAsync,
                this.findChapterLoadFailure,
                this.hasUnreachableSection,
            ) as never,
        );
    }

    tearDown(): void {
        document.getElementById('app')?.remove();
        this._sectionFrames.splice(0).forEach((frame) => frame.remove());
        jest.restoreAllMocks();
        jest.useRealTimers();
        this._resizeObservers.uninstall();
        tearDownLayout();
    }

    /** The view in viewport: the first `<foliate-view>` the reader creates. */
    findActiveView(): FakeFoliateViewElement {
        return this.views[0];
    }

    /** The messages sent to Flutter under [route], in order. */
    listSentOf(route: string): unknown[][] {
        return this.sent.mock.calls.filter((call: unknown[]) => call[0] === route);
    }

    /** The route of every message sent to Flutter, in order. */
    listSentRoutes(): string[] {
        return this.sent.mock.calls.map((call: unknown[]) => call[0] as string);
    }

    /** A blank section document in a frame of its own. */
    createSectionDocument(): Document {
        const frame = document.createElement('iframe');
        document.body.appendChild(frame);
        this._sectionFrames.push(frame);
        return frame.contentDocument!;
    }

    /** Has the view in viewport load [doc] as section [index], as foliate does when it puts a section in view. */
    loadSectionInView(doc: Document, index = 0): void {
        // A book the test gave the view stays: its sections say how each is laid out.
        if (this.findActiveView().book.sections.length === 0) {
            this.findActiveView().book = new FakeEmptyBook([new FakeBookSection('a.xhtml'), new FakeBookSection('b.xhtml')]);
        }
        // The stand-in paginator has no shadow root holding `#container`, which the reader reports as an error.
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        this.findActiveView().dispatchEvent(new CustomEvent('load', { detail: { doc, index } }));
        consoleError.mockRestore();
    }

    /** Has [view] load [doc] as section [index]; by default a preload slot's, not the active one. */
    loadSectionIn(view: FakeFoliateViewElement, doc: Document, index = 0): void {
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        view.dispatchEvent(new CustomEvent('load', { detail: { doc, index } }));
        consoleError.mockRestore();
    }

    /** The view in viewport relocates to [detail]. */
    relocate(detail: Record<string, unknown>): void {
        this.findActiveView().dispatchEvent(
            new CustomEvent('relocate', { detail: { cfi: 'epubcfi(/6/4)', fraction: 0.1, ...detail } }),
        );
    }

    /** Every observer watching a node of the page hears that it is laid out at [width] by [height] now. */
    reportContainerSize(width: number, height: number): void {
        this._resizeObservers.reportSizeIn(document, new FakeLaidOutSize(width, height));
    }

    /** Every observer watching a node of [doc] hears that it is laid out at [width] by [height] now. */
    reportSizeIn(doc: Document, width: number, height: number): void {
        this._resizeObservers.reportSizeIn(doc, new FakeLaidOutSize(width, height));
    }

    /** Lets every queued microtask and timer callback run. */
    settleAsync(): Promise<void> {
        return new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }

    /** Every `<foliate-view>` the reader creates is a div carrying the view's methods as mocks. */
    private _installFakeFoliateViews(): void {
        const originalCreateElement = document.createElement.bind(document);
        jest.spyOn(document, 'createElement').mockImplementation((tag: string) => {
            if (tag !== 'foliate-view') {
                return originalCreateElement(tag);
            }
            const element = this._createView(originalCreateElement, this.renderer);
            this.views.push(element);
            return element;
        });
    }
}
