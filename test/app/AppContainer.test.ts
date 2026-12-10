// What the page does when it starts, in the order it does it; the global
// patches are replaced because jsdom has no `URL.createObjectURL`.
const mockStartupOrder: string[] = [];

// Every container the page builds, kept so the tests read its registrations.
const mockContainers: unknown[] = [];

jest.mock('awilix/browser', () => {
    const actual = jest.requireActual('awilix/browser');
    return {
        ...actual,
        createContainer: (...args: unknown[]) => {
            const container = actual.createContainer(...args);
            mockContainers.push(container);
            return container;
        },
    };
});

// The real bridge, noting the moment it is built.
jest.mock('@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl', () => {
    const actual = jest.requireActual('@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl');
    class RecordingFoliateReaderRepository extends actual.FoliateReaderRepositoryImpl {
        constructor(...args: unknown[]) {
            mockStartupOrder.push('FoliateReaderRepositoryImpl');
            super(...args);
        }
    }
    return { ...actual, FoliateReaderRepositoryImpl: RecordingFoliateReaderRepository };
});

import * as fs from 'fs';
import { resolveRepoPath } from '../support/RepoPath';
import { tearDownLayout } from '../support/FakeLayout';
import { FakeAppApi } from '../support/FakeAppApi';
import { firePointer } from '../support/FirePointer';
import { waitUntilAsync } from '../support/WaitUntil';

/**
 * `src/app/AppContainer.ts`: the one Awilix container the page builds its
 * parts from, started by `index.js`. The reading aid builds its language resolver itself, so
 * the container does not register it.
 *
 * Five services and four `reader/` runners do the work of one reader, and the
 * bridge keeps one listener per moment; `window.readerApi` does not exist.
 */

/** Every registration of the page: the class name in lowerCamelCase. */
const EXPECTED_REGISTRATIONS: readonly string[] = [
    'flutterChannelDataSource',
    'flutterLogDataSource',
    'foliateReaderRepository',
    'foliatePatchDataSource',
    'foliateStaleColumnizeDataSource',
    'foliateBlobDataSource',
    'bookTextDocumentRepository',
    'highlightService',
    'lookupService',
    'footnoteService',
    'searchService',
    'imageTapService',
    'textMarkService',
    'readingAidService',
    'bookOpenService',
    'pageNavigationService',
    'readingPositionService',
    'textStyleService',
    'columnLayoutService',
    'readerDocumentLoadedService',
    'readerActiveSectionLoadedService',
    'readerPageChangedService',
    'readerLayoutSettledService',
    'readAloudService',
];

const ALL_ROUTES: readonly string[] = [
    'main', 'prevPage', 'nextPage', 'goto',
    'setFontColor', 'setFontSize', 'setLineHeight', 'setJustified',
    'setGestureEnabled', 'setSpreadMode', 'setMaxInlineSize',
    'setPageColor', 'setReadingAid',
    'readAloudHighlight', 'readAloudClearHighlight',
    'readAloudSentences', 'readAloudSentenceBefore', 'readAloudElementRanges', 'readAloudOffsetInRange',
    'readAloudSpine', 'narrationFollowCfi',
    'searchInWholeBook', 'clearSearch', 'setCurrentSearchResult',
    'loadHighlights', 'addHighlight', 'removeHighlight', 'updateHighlight', 'clearSelection',
    'clearLookupHighlight', 'setLookupHighlightColor',
];

/** The setter the bridge has for each of its seven moments. */
const LISTENER_SETTERS: readonly string[] = [
    'setDocumentLoadedListener',
    'setActiveSectionLoadedListener',
    'setWritingModeListener',
    'setPositionListener',
    'setPageChangedListener',
    'setPaintConfirmedListener',
    'setLayoutSettledListener',
];

const BUNDLE_PATH = 'dist/index.js';

const defineElement = customElements.define.bind(customElements);
customElements.define = (name: string, constructor: CustomElementConstructor, options?: ElementDefinitionOptions): void => {
    if (customElements.get(name) === undefined) {
        defineElement(name, constructor, options);
    }
};

/**
 * foliate's `FixedLayout` as the page finds it once `app/index.js` has imported it: the two
 * methods the page's patches wrap, and nothing else. `goToSpread` answers the side it was asked
 * for; `getContents` lists each frame's document. It is registered before the page starts, so the
 * page's own import of foliate's `FixedLayout` finds the name taken and leaves it to the stand-in.
 */
class FakeFixedLayoutFrame {
    constructor(readonly doc: Document) {}
}

class FakeFixedLayout extends HTMLElement {
    rtl = false;

    async goToSpread(_index: number, side: string): Promise<string> {
        return side;
    }

    getContents(): FakeFixedLayoutFrame[] {
        return Array.from(this.shadowRoot!.querySelectorAll('iframe'), (frame) => new FakeFixedLayoutFrame(frame.contentDocument!));
    }
}

customElements.define('foliate-fxl', FakeFixedLayout);

/** The part of Awilix's container options these tests read. */
interface AwilixOptionsView {
    readonly injectionMode: string;
    readonly strict: boolean;
}

/** The part of an Awilix resolver these tests read. */
interface AwilixRegistrationView {
    readonly lifetime: string;
}

/** The part of Awilix's `AwilixContainer` these tests read: its public `options`, `registrations`, `cache` and `resolve`. */
interface AwilixContainerView {
    readonly options: AwilixOptionsView;
    readonly registrations: Record<string, AwilixRegistrationView>;
    readonly cache: Map<string, unknown>;
    resolve(name: string): any;
}

/** Notes that [method] of [prototype] ran, if it has one, in the order the page starts in, and lets it run. */
function recordCall(prototype: Record<string, unknown>, method: string): void {
    if (typeof prototype[method] !== 'function') {
        // A moment the bridge has no setter for yet is missed by the test that counts the setters, not here.
        return;
    }
    const original = prototype[method] as (...args: unknown[]) => unknown;
    jest.spyOn(prototype, method as never).mockImplementation(function (this: unknown, ...args: unknown[]) {
        mockStartupOrder.push(method);
        return original.apply(this, args);
    } as never);
}

/** What starting the page registered, posted and built. */
class StartedPage {
    constructor(
        readonly registeredRoutes: string[],
        readonly postedMessages: jest.Mock,
        readonly container: AwilixContainerView,
    ) {}
}

/**
 * Starts the page as the WebView does: `index.js` runs once, over Flutter's channel. The blob
 * registry's two global patches are noted, not installed, unless [isBlobRegistryReal].
 */
function startPage(isBlobRegistryReal = false): StartedPage {
    jest.resetModules();
    mockStartupOrder.length = 0;
    mockContainers.length = 0;
    window.communicationService = undefined as never;
    window.foliateReaderRepository = undefined as never;
    const app = document.createElement('div');
    app.id = 'app';
    document.body.appendChild(app);

    const { FlutterChannelDataSource } = require('@src/core/flutter/data/data_sources/FlutterChannelDataSource');
    const registeredRoutes: string[] = [];
    const register = FlutterChannelDataSource.prototype.register;
    jest.spyOn(FlutterChannelDataSource.prototype, 'register').mockImplementation(
        function (this: unknown, route: string, callback: (data: unknown) => void) {
            registeredRoutes.push(route);
            register.call(this, route, callback);
        },
    );
    const { FoliatePatchDataSource } = require('@src/core/foliate/data/data_sources/FoliatePatchDataSource');
    jest.spyOn(FoliatePatchDataSource.prototype, 'installShadowDomOpenMode').mockImplementation(() => {
        mockStartupOrder.push('installShadowDomOpenMode');
    });
    jest.spyOn(FoliatePatchDataSource.prototype, 'installPaginatorGuard').mockImplementation(() => {
        mockStartupOrder.push('installPaginatorGuard');
    });
    const { FoliateReaderRepositoryImpl } = require('@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl');
    for (const setter of LISTENER_SETTERS) {
        recordCall(FoliateReaderRepositoryImpl.prototype, setter);
    }
    const sendChannelReady = FlutterChannelDataSource.prototype.setChannel;
    jest.spyOn(FlutterChannelDataSource.prototype, 'setChannel').mockImplementation(function (this: unknown, channel: never) {
        mockStartupOrder.push('channelReady');
        return sendChannelReady.call(this, channel);
    });
    const { FoliateBlobDataSource } = require('@src/core/foliate/data/data_sources/FoliateBlobDataSource');
    if (!isBlobRegistryReal) {
        jest.spyOn(FoliateBlobDataSource.prototype, 'install').mockImplementation(() => {
            mockStartupOrder.push('foliateBlobDataSource.install');
        });
        jest.spyOn(FoliateBlobDataSource.prototype, 'installIframeSrcdocPolyfill').mockImplementation(() => {
            mockStartupOrder.push('foliateBlobDataSource.installIframeSrcdocPolyfill');
        });
    }
    const appApi = new FakeAppApi();
    const { postMessage } = appApi;
    window.appApi = appApi;

    require('@src/app/index.js');

    return new StartedPage(registeredRoutes, postMessage, mockContainers[0] as AwilixContainerView);
}

describe('AppContainer', () => {
    const originalConsole = { log: console.log, warn: console.warn, error: console.error };

    afterEach(() => {
        // `FlutterLogDataSource` takes the console over for the page's life.
        Object.assign(console, originalConsole);
        jest.restoreAllMocks();
        document.getElementById('app')?.remove();
        tearDownLayout();
    });

    it('registers every part of the page, named by its class in lowerCamelCase', () => {
        const { container } = startPage();

        expect(Object.keys(container.registrations)).toEqual(expect.arrayContaining([...EXPECTED_REGISTRATIONS]));
    });

    it('resolves every registration', () => {
        const { container } = startPage();

        const names = Object.keys(container.registrations);
        expect(names.length).toBeGreaterThan(0);
        for (const name of names) {
            expect(() => container.resolve(name)).not.toThrow();
        }
    });

    it('every registration resolves to an instance of the class its name names', () => {
        const { container } = startPage();

        // An implementation is registered under its interface's name; the two Chinese reading
        // finders are one class, registered once per notation.
        const SHARED_CLASSES: Record<string, string> = {
            readingAidZhuyinReadingFinder: 'ReadingAidZhReadingFinder',
            readingAidPinyinReadingFinder: 'ReadingAidZhReadingFinder',
        };
        const misbuilt = Object.keys(container.registrations).filter((name) => {
            const expected = SHARED_CLASSES[name] ?? name[0].toUpperCase() + name.slice(1);
            // Up the prototype chain: this file wraps the reader repository in a recording subclass.
            const classNames: string[] = [];
            for (let proto = Object.getPrototypeOf(container.resolve(name) ?? {}); proto !== null; proto = Object.getPrototypeOf(proto)) {
                classNames.push(proto.constructor.name);
            }
            return !classNames.includes(expected) && !classNames.includes(`${expected}Impl`);
        });
        expect(misbuilt).toEqual([]);
    });

    it('every registration is a singleton', () => {
        const { Lifetime } = require('awilix/browser');
        const { container } = startPage();

        const lifetimes = Object.values(container.registrations).map((registration) => registration.lifetime);
        expect(lifetimes.length).toBeGreaterThan(0);
        expect(lifetimes.every((lifetime) => lifetime === Lifetime.SINGLETON)).toBe(true);
    });

    it('after startup every registration is built', () => {
        const { container } = startPage();

        const unbuilt = Object.keys(container.registrations).filter((name) => !container.cache.has(name));
        expect(unbuilt).toEqual([]);
    });

    it('after startup all 31 routes are registered, each once', () => {
        const { registeredRoutes } = startPage();

        expect(registeredRoutes).toEqual(expect.arrayContaining([...ALL_ROUTES]));
        expect(registeredRoutes).toHaveLength(ALL_ROUTES.length);
        expect(new Set(registeredRoutes).size).toBe(ALL_ROUTES.length);
    });

    it('the global patches and the image tap read the same blob registry', async () => {
        const originalCreate = URL.createObjectURL;
        const originalRevoke = URL.revokeObjectURL;
        URL.createObjectURL = () => 'blob:the-registry';
        URL.revokeObjectURL = () => undefined;
        try {
            // The page installs the real registry over the stand-ins above.
            const { container, postedMessages } = startPage(true);
            URL.createObjectURL(new Blob(['x'], { type: 'image/png' }));
            const doc = document.implementation.createHTMLDocument('section');
            const img = doc.createElement('img');
            img.setAttribute('src', 'blob:the-registry');
            doc.body.appendChild(img);
            container.resolve('imageTapService').attachToDoc(doc);
            postedMessages.mockClear();

            firePointer(img, 'pointerdown', 5, 5);
            firePointer(img, 'pointerup', 5, 5);
            const findImageClicks = (): { route: string; data: { src: string } }[] => postedMessages.mock.calls
                .map(([message]) => JSON.parse(message as string))
                .filter((message) => message.route === 'imageClick');
            await waitUntilAsync(() => findImageClicks().length > 0, 'the imageClick message');

            const imageClicks = findImageClicks();
            expect(imageClicks).toEqual([{ route: 'imageClick', data: { src: 'data:image/png;base64,eA==' } }]);
        } finally {
            URL.createObjectURL = originalCreate;
            URL.revokeObjectURL = originalRevoke;
        }
    });

    it('every one of the bridge\'s 7 moments has a listener before channelReady goes out', () => {
        startPage();

        const readyAt = mockStartupOrder.indexOf('channelReady');
        expect(readyAt).toBeGreaterThan(-1);
        const setBefore = mockStartupOrder.slice(0, readyAt);
        for (const setter of LISTENER_SETTERS) {
            expect(setBefore.filter((step) => step === setter)).toHaveLength(1);
        }
    });

    it('the container is built in strict mode', () => {
        const { container } = startPage();

        expect(container.options.strict).toBe(true);
    });

    it('the five reader services and the four `reader/` runners are built at startup', () => {
        const { container } = startPage();

        for (const name of [
            'bookOpenService', 'pageNavigationService', 'readingPositionService', 'textStyleService',
            'columnLayoutService', 'readerDocumentLoadedService', 'readerActiveSectionLoadedService',
            'readerPageChangedService', 'readerLayoutSettledService',
        ]) {
            expect(container.cache.has(name)).toBe(true);
        }
    });

    it('ReadAloudService is registered and built at startup, and the three read-aloud runners it builds are no registrations', () => {
        const { container } = startPage();

        const names = Object.keys(container.registrations);
        expect(names).toContain('readAloudService');
        expect(container.cache.has('readAloudService')).toBe(true);
        expect(names).not.toContain('readAloudBookReporter');
        expect(names).not.toContain('readAloudHighlightPainter');
        expect(names).not.toContain('readAloudSentenceFinder');
        expect(names).not.toContain('readAloudPageFollower');
    });

    it('the 8 read-aloud routes are registered once each, by ReadAloudService alone', () => {
        const { registeredRoutes } = startPage();
        const readAloudRoutes = registeredRoutes.filter((route) => route.startsWith('readAloud') || route === 'narrationFollowCfi');

        expect(readAloudRoutes.sort()).toEqual([
            'narrationFollowCfi', 'readAloudClearHighlight', 'readAloudElementRanges', 'readAloudHighlight',
            'readAloudOffsetInRange', 'readAloudSentenceBefore', 'readAloudSentences', 'readAloudSpine',
        ]);
    });

    it('window.readerApi does not exist, and the container registers no readerApi', () => {
        const { container } = startPage();

        expect('readerApi' in window).toBe(false);
        expect(Object.keys(container.registrations)).not.toContain('readerApi');
    });

    it('window.communicationService and window.foliateReaderRepository are the container\'s instances', () => {
        const { container } = startPage();

        expect(window.communicationService).toBe(container.resolve('flutterChannelDataSource'));
        expect(window.foliateReaderRepository).toBe(container.resolve('foliateReaderRepository'));
    });

    it('a message Flutter sends through window.communicationService reaches the registered route', () => {
        startPage();

        window.communicationService.receive('setPageColor', 'rgba(18.0, 18.0, 18.0, 1.0)');

        expect(document.documentElement.style.getPropertyValue('--reader-page-color'))
            .toBe('rgba(18.0, 18.0, 18.0, 1.0)');
        document.documentElement.style.removeProperty('--reader-page-color');
    });

    it('the blob registry module has no instance of its own: it exports the class alone', () => {
        jest.resetModules();

        const registryModule = require('@src/core/foliate/data/data_sources/FoliateBlobDataSource');

        expect(Object.keys(registryModule)).toEqual(['FoliateBlobDataSource']);
    });

    it('resolves with PROXY injection', () => {
        const { InjectionMode } = require('awilix/browser');
        const { container } = startPage();

        expect(container.options.injectionMode).toBe(InjectionMode.PROXY);
    });

    it('the production bundle does not contain fast-glob', () => {
        const bundle = fs.readFileSync(resolveRepoPath(BUNDLE_PATH), 'utf8');

        expect(bundle).not.toContain('fast-glob');
    });

    it('global patches are installed before the bridge is built', () => {
        startPage();

        const bridgeAt = mockStartupOrder.indexOf('FoliateReaderRepositoryImpl');
        expect(bridgeAt).toBeGreaterThan(-1);
        expect(mockStartupOrder.slice(0, bridgeAt)).toEqual(expect.arrayContaining([
            'installShadowDomOpenMode',
            'foliateBlobDataSource.install',
            'foliateBlobDataSource.installIframeSrcdocPolyfill',
            'installPaginatorGuard',
        ]));
    });

    it('the bridge is built once', () => {
        startPage();

        expect(mockStartupOrder.filter((step) => step === 'FoliateReaderRepositoryImpl')).toHaveLength(1);
    });
});

describe('AppContainer with a fixed-layout book', () => {
    const originalConsole = { log: console.log, warn: console.warn, error: console.error };
    let renderer: FakeFixedLayout;
    let frame: HTMLIFrameElement;

    beforeEach(() => {
        startPage();
        renderer = document.createElement('foliate-fxl') as FakeFixedLayout;
        // jsdom loads no iframe inside a shadow tree, so the "shadow root" is a plain element.
        const pages = document.createElement('div');
        renderer.append(pages);
        Object.defineProperty(renderer, 'shadowRoot', { value: pages });
        document.body.append(renderer);
        frame = document.createElement('iframe');
        pages.append(frame);
    });

    afterEach(() => {
        renderer.remove();
        Object.assign(console, originalConsole);
        jest.restoreAllMocks();
        document.getElementById('app')?.remove();
        tearDownLayout();
    });

    it.each([
        ['[B8] a left-to-right spread reached from the back', false, 'right', 'left'],
        ['[B8] a right-to-left spread reached from the front', true, 'left', 'right'],
    ])('%s: once the page has started, it opens on its first page', async (_name, rtl, asked, arrived) => {
        renderer.rtl = rtl;

        await expect(renderer.goToSpread(3, asked)).resolves.toBe(arrived);
    });

    it('[S5] once the page has started, a document foliate loads in a spread gets an overlayer', () => {
        const overlayer = {
            element: document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
            redraw: jest.fn(),
        };
        renderer.addEventListener('create-overlayer', (event) => {
            (event as CustomEvent).detail.attach(overlayer);
        });

        renderer.dispatchEvent(new CustomEvent('load', { detail: { doc: frame.contentDocument, index: 2 } }));

        expect(renderer.getContents()).toEqual([{ doc: frame.contentDocument, index: 2, overlayer }]);
    });
});
