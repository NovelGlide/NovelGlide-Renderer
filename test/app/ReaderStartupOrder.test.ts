import { tearDownLayout } from '../support/FakeLayout';
import type { PostedMessage } from '../support/PostedMessage';
import { FakeAppApi } from '../support/FakeAppApi';

/**
 * `src/app/index.js` starting the page, seen from Flutter's side: the
 * routes Flutter sends through `window.communicationService.receive` and the
 * messages the page posts on `window.appApi`. Nothing here names the class
 * that registers a route or the order the page builds its parts in.
 *
 * What it pins:
 * - every route is registered before `channelReady` goes out
 *   (`CLAUDE.md` §JS-Flutter bridge).
 * - `channelReady` is the first thing Flutter hears, so it sends `main`
 *   only to a page that can answer it.
 */

/** The routes the page answers from its first moment: the reader's and the eager services'. */
const ROUTES_ANSWERED_AT_START: readonly string[] = [
    'main', 'prevPage', 'nextPage', 'goto',
    'setFontColor', 'setFontSize', 'setLineHeightScale', 'setJustified',
    'setSpreadMode', 'setMaxInlineSize',
    'setPageColor', 'setReadingAid', 'setReadingData', 'setWordList',
    'readAloudHighlight', 'readAloudClearHighlight',
    'readAloudSentences', 'readAloudSentenceBefore', 'readAloudElementRanges', 'readAloudOffsetInRange',
    'readAloudSpine', 'narrationFollowCfi', 'pageTurnStarted', 'pageTurnEnded',
    'searchInWholeBook', 'clearSearch', 'setCurrentSearchResult',
    'setFormulaErrorText', 'setWideContentOpenLabels',
];

/** Highlight's routes: `HighlightService` registers them when it is built, at start-up. */
const HIGHLIGHT_ROUTES: readonly string[] = [
    'loadHighlights', 'addHighlight', 'removeHighlight', 'updateHighlight', 'clearSelection',
];

/** Lookup's routes: `LookupService` registers them when it is built, at start-up. */
const READER_LOOKUP_ROUTES: readonly string[] = [
    'clearLookupHighlight', 'setLookupHighlightColor', 'setLookupHighlightExtent', 'lookUpAgain',
];

/** What the page did on its way to `channelReady`. */
class StartupTrace {
    constructor(
        /** The routes registered by the time the first message was posted. */
        readonly routesAtChannelReady: string[],
        /** The routes registered by the time `index.js` returned. */
        readonly routesAtEnd: string[],
        /** The routes of every message posted, in order. */
        readonly postedRoutes: string[],
    ) {}
}

/**
 * Each start loads `index.js` and foliate's modules afresh, and a custom
 * element name can be defined once per window: a name defined by an earlier
 * start is kept.
 */
const defineElement = customElements.define.bind(customElements);
customElements.define = (name: string, constructor: CustomElementConstructor, options?: ElementDefinitionOptions): void => {
    if (customElements.get(name) === undefined) {
        defineElement(name, constructor, options);
    }
};

/** Starts the page as the WebView does, and reports what it registered and posted. */
function startPage(): StartupTrace {
    jest.resetModules();
    const app = document.createElement('div');
    app.id = 'app';
    document.body.appendChild(app);

    // The same module registry `index.js` loads from, so the spy sees its registrations.
    const { FlutterChannelDataSource } = require('@src/core/flutter/data/data_sources/FlutterChannelDataSource');
    const registered: string[] = [];
    const register = FlutterChannelDataSource.prototype.register;
    jest.spyOn(FlutterChannelDataSource.prototype, 'register').mockImplementation(
        function (this: unknown, route: string, callback: (data: unknown) => void) {
            registered.push(route);
            register.call(this, route, callback);
        },
    );
    const postedRoutes: string[] = [];
    let routesAtChannelReady: string[] = [];
    // jsdom has no `URL.createObjectURL`, which the registry wraps when the page starts.
    const { FoliateBlobDataSource } = require('@src/core/foliate/data/data_sources/FoliateBlobDataSource');
    jest.spyOn(FoliateBlobDataSource.prototype, 'install').mockImplementation(() => undefined);
    jest.spyOn(FoliateBlobDataSource.prototype, 'installIframeSrcdocPolyfill').mockImplementation(() => undefined);
    window.appApi = new FakeAppApi((message: string) => {
        const { route } = JSON.parse(message) as PostedMessage;
        if (postedRoutes.length === 0) {
            routesAtChannelReady = [...registered];
        }
        postedRoutes.push(route);
    });

    require('@src/app/index.js');

    return new StartupTrace(routesAtChannelReady, [...registered], postedRoutes);
}

describe('index.js startup order', () => {
    const originalConsole = { log: console.log, warn: console.warn, error: console.error };

    afterEach(() => {
        // `FlutterLogDataSource` takes the console over for the page's life.
        Object.assign(console, originalConsole);
        jest.restoreAllMocks();
        document.getElementById('app')?.remove();
        tearDownLayout();
    });

    it('every route Flutter sends is registered before channelReady goes out', () => {
        const trace = startPage();

        expect(trace.postedRoutes[0]).toBe('channelReady');
        expect(trace.routesAtChannelReady).toEqual(expect.arrayContaining([...ROUTES_ANSWERED_AT_START]));
    });

    // The 8 routes of `HighlightService` and `LookupService`: both are built at start-up.
    it('Highlight\'s 5 routes are registered before channelReady goes out', () => {
        const trace = startPage();

        expect(trace.routesAtChannelReady).toEqual(expect.arrayContaining([...HIGHLIGHT_ROUTES]));
    });

    it('Lookup\'s 3 routes are registered before channelReady goes out', () => {
        const trace = startPage();

        expect(trace.routesAtChannelReady).toEqual(expect.arrayContaining([...READER_LOOKUP_ROUTES]));
    });

    it('no route is registered after channelReady', () => {
        const trace = startPage();

        expect(trace.routesAtChannelReady).toEqual(trace.routesAtEnd);
    });

    it('channelReady goes out once', () => {
        const trace = startPage();

        expect(trace.postedRoutes.filter((route) => route === 'channelReady')).toHaveLength(1);
    });

    it('a route Flutter sends right after channelReady is answered', () => {
        startPage();

        window.communicationService.receive('setPageColor', 'rgba(18.0, 18.0, 18.0, 1.0)');

        expect(document.documentElement.style.getPropertyValue('--reader-page-color'))
            .toBe('rgba(18.0, 18.0, 18.0, 1.0)');
        document.documentElement.style.removeProperty('--reader-page-color');
    });
});
