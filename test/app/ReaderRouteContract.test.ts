// What the reader does for Flutter, however its parts are wired through the
// container. The page is
// started as the WebView starts it (`index.js`), Flutter's side is the routes
// it sends through `window.communicationService.receive` and the messages
// posted on `window.appApi`, and the page the reader shows is read from the
// DOM. No test names the class that does a piece of work, so the split moves
// none of them; the few spies sit on prototypes of classes both shapes keep,
// for the order of two calls no message or DOM shows.
//
// The order the page starts its parts in is pinned in `ReaderStartupOrder.test.ts`.

jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

// foliate's `FootnoteHandler` decides which links open the panel and renders the
// target in a temporary view, both inside foliate: a link marked
// `noteref` is taken, any other is left for the reader.
jest.mock('@foliate/footnotes.js', () => {
    const OPS_NS = 'http://www.idpf.org/2007/ops';
    class FakeFootnoteHandler extends EventTarget {
        handle(_book: unknown, e: CustomEvent): Promise<void> | undefined {
            if (e.detail.a.getAttributeNS(OPS_NS, 'type') !== 'noteref') {
                return undefined;
            }
            // As foliate's handler does: the link is the panel's, not a jump.
            e.preventDefault();
            return Promise.resolve();
        }
    }
    return { FootnoteHandler: FakeFootnoteHandler };
});

import { ReadingAidNotationEnum } from '@src/features/reading-aid/domain/entities/ReadingAidNotationEnum';
import {
    buildCfiOf,
    createFoliateViewFake,
    FoliateBookFake,
    FoliateBookLayout,
    FoliateViewFake,
    buildSectionIdOf,
    buildUniformLayout,
} from '../support/FoliateViewFake';
import { FakeResizeObserverRegistry } from '../support/FakeResizeObserver';
import { buildRectList, tearDownLayout } from '../support/FakeLayout';
import { ReaderPlace } from '../support/ReaderPlace';
import { FakeFontFaceSet } from '../support/FakeFontFaceSet';
import type { FakeLoadedContent } from '../support/FakeLoadedContent';
import { FakeAppApi } from '../support/FakeAppApi';

const OPS_NAMESPACE = 'http://www.idpf.org/2007/ops';

const EMPTY_RECT = new DOMRect();

/** The class `ReadingAidService` puts on a document's root that reserves room above its text. */
const ABOVE_CLASS = 'reader-reading-aid';
/** The class it puts on a document's root that reserves room right of each character. */
const RIGHT_CLASS = 'reader-reading-aid-zhuyin';

/** The text a reader selected in a document: one range, shown as [text]. */
class FakeSelection {
    readonly isCollapsed = false;

    readonly rangeCount = 1;

    constructor(private readonly _range: Range, private readonly _text: string) {}

    getRangeAt(): Range {
        return this._range;
    }

    toString(): string {
        return this._text;
    }
}

/** A message the page posted to Flutter. */
interface PostedMessage {
    readonly route: string;
    readonly data: any;
}

/** The four calls a relocate makes, whose order no message shows. */
type RelocateCallName = 'columnPatch' | 'narration' | 'textMarks' | 'readingAid';

/** The section index and the page a CFI of the fake book names. */
class ParsedCfi {
    constructor(readonly index: number, readonly page: number) {}
}

/** foliate's view as the reader reads it, answering the CFIs `cfiOf` writes and the calls the services make. */
function augmentView(view: FoliateViewFake): void {
    function parse(cfi: string): ParsedCfi {
        const match = /^epubcfi\(\/6\/(\d+)!\/4\/(\d+)\)$/.exec(cfi);
        if (match === null) {
            throw new Error(`not a CFI of the fake book: ${cfi}`);
        }
        return new ParsedCfi(Number(match[1]) / 2 - 1, Number(match[2]) / 2);
    }
    Object.assign(view, {
        resolveCFI: jest.fn((cfi: string) => {
            const { index, page } = parse(cfi);
            return {
                index,
                anchor: (doc: Document): Range => {
                    const range = doc.createRange();
                    range.setStart(doc.getElementById(`p${page}`)!.firstChild!, 0);
                    range.setEnd(doc.getElementById(`p${page}`)!.firstChild!, 0);
                    return range;
                },
            };
        }),
        getCFI: jest.fn((index: number) => buildCfiOf(index, 1)),
        addAnnotation: jest.fn().mockResolvedValue(undefined),
        deleteAnnotation: jest.fn().mockResolvedValue(undefined),
    });
    // A section's fonts have loaded by the time it is laid out; jsdom's documents have no font set.
    view.addEventListener('load', (event) => {
        const { doc } = (event as CustomEvent<FakeLoadedContent>).detail;
        Object.defineProperty(doc, 'fonts', { configurable: true, value: new FakeFontFaceSet(Promise.resolve()) });
    });
}

const originalCreateElement = document.createElement.bind(document);

/** Every `<foliate-view>` the reader creates is a fake view. */
function installFakeFoliateViews(): void {
    jest.spyOn(document, 'createElement').mockImplementation((tag: string) => {
        if (tag !== 'foliate-view') {
            return originalCreateElement(tag);
        }
        const view = createFoliateViewFake();
        augmentView(view);
        return view;
    });
}

/**
 * Starting the page loads foliate's modules afresh each time, and a custom
 * element name can be defined once per window: a name defined by an earlier
 * start is kept.
 */
const defineElement = customElements.define.bind(customElements);
customElements.define = (name: string, constructor: CustomElementConstructor, options?: ElementDefinitionOptions): void => {
    if (customElements.get(name) === undefined) {
        defineElement(name, constructor, options);
    }
};

/** Lets every queued microtask and timer callback run. */
async function settleAsync(): Promise<void> {
    for (let i = 0; i < 20; i++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

describe('the reader behind Flutter\'s routes', () => {
    const resizeObservers = new FakeResizeObserverRegistry();
    const originalConsole = { log: console.log, warn: console.warn, error: console.error };
    let layout: FoliateBookLayout;
    let postMessage: jest.Mock;

    beforeEach(() => {
        resizeObservers.install();
        installFakeFoliateViews();
        jest.useFakeTimers({ advanceTimers: 1 });
        // jsdom lays nothing out, and its Range measures nothing: every rect is empty.
        Range.prototype.getBoundingClientRect = (): DOMRect => EMPTY_RECT;
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
        layout = buildUniformLayout(10, 4);
    });

    afterEach(() => {
        // `FlutterLogDataSource` takes the console over for the page's life.
        Object.assign(console, originalConsole);
        jest.restoreAllMocks();
        jest.useRealTimers();
        delete (Range.prototype as Partial<Range>).getBoundingClientRect;
        document.getElementById('app')?.remove();
        resizeObservers.uninstall();
        tearDownLayout();
    });

    /** Starts the page as the WebView does, over a book of [layout]. */
    function startPage(): void {
        jest.resetModules();
        const app = originalCreateElement('div');
        app.id = 'app';
        document.body.appendChild(app);
        const appApi = new FakeAppApi();
        ({ postMessage } = appApi);
        window.appApi = appApi;
        // jsdom has no `URL.createObjectURL`, which the registry wraps when the page starts.
        const { FoliateBlobDataSource } = require('@src/core/foliate/data/data_sources/FoliateBlobDataSource');
        jest.spyOn(FoliateBlobDataSource.prototype, 'install').mockImplementation(() => undefined);
        jest.spyOn(FoliateBlobDataSource.prototype, 'installIframeSrcdocPolyfill').mockImplementation(() => undefined);

        // The page's own book entry data source, with no reader server behind it.
        const { FoliateBookEntryDataSource } = require('@src/core/foliate/data/data_sources/FoliateBookEntryDataSource');
        jest.spyOn(FoliateBookEntryDataSource.prototype, 'fetchListingAsync').mockResolvedValue(undefined);
        jest.spyOn(FoliateBookEntryDataSource.prototype, 'openBookAsync')
            .mockImplementation(async () => new FoliateBookFake(layout));
        require('@src/app/index.js');
        postMessage.mockClear();
    }

    /** Flutter sends [route]. */
    function send(route: string, data?: unknown): void {
        window.communicationService.receive(route, data);
    }

    /** Every message posted since the page started (or since [clearPosted]), in order. */
    function listPosted(): PostedMessage[] {
        return postMessage.mock.calls.map(([message]) => JSON.parse(message as string) as PostedMessage);
    }

    /** The messages of [route] posted so far. */
    function listPostedOf(route: string): PostedMessage[] {
        return listPosted().filter((message) => message.route === route);
    }

    /** The global call order of the [nth] message of [route]; null when it was not posted. */
    function postOrderOf(route: string, nth: number = 0): number | null {
        const indexes = listPosted()
            .map((message, index) => (message.route === route ? index : -1))
            .filter((index) => index >= 0);
        return indexes.length > nth ? postMessage.mock.invocationCallOrder[indexes[nth]] : null;
    }

    /** The view in viewport. */
    function findActiveView(): FoliateViewFake {
        return document.querySelector('#app > [data-slot="active"]') as FoliateViewFake;
    }

    /** The section and page in view. */
    function findPlaceInView(): ReaderPlace {
        const { renderer } = findActiveView();
        return new ReaderPlace(renderer!.index, renderer!.page);
    }

    /** The document in view. */
    function findDocInView(): Document {
        return findActiveView().renderer!.getContents()[0].doc;
    }

    /** Dart opens the book at page [page] of section [section], and every preload it starts finishes. */
    async function openAtAsync(section: number, page: number): Promise<void> {
        send('main', { destination: `${buildSectionIdOf(section)}#p${page}` });
        await settleAsync();
    }

    /** The call order of the first call [spy] recorded; fails when it has none. */
    function findFirstOrderOf(spy: jest.SpyInstance): number {
        expect(spy.mock.invocationCallOrder.length).toBeGreaterThan(0);
        return spy.mock.invocationCallOrder[0];
    }

    describe('opening a book', () => {
        it('shows the first page, and Flutter hears its state, then the landing, then loadDone', async () => {
            startPage();

            send('main', {});
            await settleAsync();

            expect(findPlaceInView()).toEqual({ section: 0, page: 1 });
            expect(listPostedOf('setState').pop()!.data)
                .toMatchObject({ chapterIdentifier: buildSectionIdOf(0), chapterCurrentPage: 1 });
            expect(listPostedOf('navigationLanded').map((message) => message.data.cfi)).toEqual([buildCfiOf(0, 1)]);
            expect(listPostedOf('loadDone')).toHaveLength(1);
            expect(postOrderOf('setState')).toBeLessThan(postOrderOf('navigationLanded')!);
            expect(postOrderOf('navigationLanded')).toBeLessThan(postOrderOf('loadDone')!);
        });

        it('opens a saved position on its page', async () => {
            startPage();

            await openAtAsync(4, 3);

            expect(findPlaceInView()).toEqual({ section: 4, page: 3 });
            expect(listPostedOf('navigationLanded').map((message) => message.data.cfi)).toEqual([buildCfiOf(4, 3)]);
            expect(listPostedOf('loadDone')).toHaveLength(1);
        });

        it('a saved position the book no longer holds opens the start, and Flutter hears of that landing alone', async () => {
            startPage();

            send('main', { destination: 'nowhere.xhtml' });
            await settleAsync();

            expect(findPlaceInView()).toEqual({ section: 0, page: 1 });
            expect(listPostedOf('navigationLanded').map((message) => message.data.cfi)).toEqual([buildCfiOf(0, 1)]);
            expect(listPostedOf('loadDone')).toHaveLength(1);
        });

        it('an empty saved position opens the start, and Flutter hears of no failure', async () => {
            startPage();

            send('main', { destination: '' });
            await settleAsync();

            expect(findPlaceInView()).toEqual({ section: 0, page: 1 });
            expect(listPostedOf('navigationLanded').map((message) => message.data.cfi)).toEqual([buildCfiOf(0, 1)]);
            expect(listPostedOf('navigationFailed')).toEqual([]);
            expect(listPostedOf('loadDone')).toHaveLength(1);
        });

        it('ReadAloudService hears of the book after the settings cached before main are applied and before the '
            + 'reader navigates', async () => {
            startPage();
            const { FoliatePreloadDataSource } = require('@src/core/foliate/data/data_sources/FoliatePreloadDataSource');
            const { ReadAloudService } = require('@src/features/read-aloud/domain/services/ReadAloudService');
            const appliesCachedSettings = jest.spyOn(FoliatePreloadDataSource.prototype, 'applyCachedSettingsToActiveView');
            const hearsOfBook = jest.spyOn(ReadAloudService.prototype, 'handleBookOpened');
            send('setSpreadMode', { mode: 'spread' });

            send('main', {});
            await settleAsync();

            expect(hearsOfBook).toHaveBeenCalledTimes(1);
            expect(findFirstOrderOf(appliesCachedSettings)).toBeLessThan(findFirstOrderOf(hearsOfBook));
            expect(findFirstOrderOf(hearsOfBook)).toBeLessThan(findActiveView().init.mock.invocationCallOrder[0]);
        });

        it('with a saved position, ReadAloudService hears of the book before the reader goes there', async () => {
            startPage();
            const { ReadAloudService } = require('@src/features/read-aloud/domain/services/ReadAloudService');
            const hearsOfBook = jest.spyOn(ReadAloudService.prototype, 'handleBookOpened');

            await openAtAsync(2, 2);

            expect(findFirstOrderOf(hearsOfBook)).toBeLessThan(findActiveView().goTo.mock.invocationCallOrder[0]);
        });
    });

    describe('a page move', () => {
        /** Spies the four calls a relocate makes, whose order no message shows. */
        function spyOnRelocateCalls(): Record<RelocateCallName, jest.SpyInstance> {
            const { FoliateStaleColumnizeDataSource } = require('@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource');
            const { ReadAloudService } = require('@src/features/read-aloud/domain/services/ReadAloudService');
            const { TextMarkService } = require('@src/features/text-mark/domain/services/TextMarkService');
            const { ReadingAidService } = require('@src/features/reading-aid/domain/services/ReadingAidService');
            return {
                columnPatch: jest.spyOn(FoliateStaleColumnizeDataSource.prototype, 'recolumnizeActiveIfStale'),
                narration: jest.spyOn(ReadAloudService.prototype, 'reportCurrentSection'),
                textMarks: jest.spyOn(TextMarkService.prototype, 'drawInNewlyLoadedDocuments'),
                readingAid: jest.spyOn(ReadingAidService.prototype, 'redrawActivePage'),
            };
        }

        it('tells Flutter the state, then corrects the column width, then reaches the services '
            + 'that draw on the corrected page', async () => {
            startPage();
            await openAtAsync(4, 1);
            const calls = spyOnRelocateCalls();
            postMessage.mockClear();

            send('nextPage');
            await settleAsync();

            expect(findPlaceInView()).toEqual({ section: 4, page: 2 });
            const stateOrder = postOrderOf('setState')!;
            expect(stateOrder).toBeLessThan(findFirstOrderOf(calls.columnPatch));
            expect(findFirstOrderOf(calls.columnPatch)).toBeLessThan(findFirstOrderOf(calls.narration));
            expect(findFirstOrderOf(calls.narration)).toBeLessThan(findFirstOrderOf(calls.textMarks));
            expect(findFirstOrderOf(calls.textMarks)).toBeLessThan(findFirstOrderOf(calls.readingAid));
        });

        it('across a section, the same order holds on the page the move lands on', async () => {
            startPage();
            await openAtAsync(4, 4);
            const calls = spyOnRelocateCalls();
            postMessage.mockClear();

            send('nextPage');
            await settleAsync();

            expect(findPlaceInView()).toEqual({ section: 5, page: 1 });
            function findLastOf(spy: jest.SpyInstance): number {
                return spy.mock.invocationCallOrder[spy.mock.invocationCallOrder.length - 1];
            }
            const stateOrders = listPosted()
                .map((message, index) => (message.route === 'setState' ? postMessage.mock.invocationCallOrder[index] : null))
                .filter((order): order is number => order !== null);
            expect(stateOrders[stateOrders.length - 1]).toBeLessThan(findLastOf(calls.columnPatch));
            expect(findLastOf(calls.columnPatch)).toBeLessThan(findLastOf(calls.narration));
            expect(findLastOf(calls.narration)).toBeLessThan(findLastOf(calls.textMarks));
            expect(findLastOf(calls.textMarks)).toBeLessThan(findLastOf(calls.readingAid));
        });

        /** An in-text link in the document in view. */
        function findLinkInView(href: string, type: 'noteref' | null): Element {
            const doc = findDocInView();
            const a = doc.createElement('a');
            a.setAttribute('href', href);
            if (type !== null) {
                a.setAttributeNS(OPS_NAMESPACE, 'epub:type', type);
            }
            a.textContent = 'link';
            doc.getElementById('p1')!.appendChild(a);
            return a;
        }

        it('the footnote listener hears a tapped link before the reader\'s jump does', async () => {
            startPage();
            await openAtAsync(4, 1);
            const view = findActiveView();
            const { FootnoteService } = require('@src/features/footnote/domain/services/FootnoteService');
            const attaches = jest.spyOn(FootnoteService.prototype, 'attachToView');
            const addListener = jest.spyOn(view, 'addEventListener');
            // A chapter put in view runs the reader's load work again on the view in viewport.
            view.dispatchEvent(new CustomEvent('load', { detail: { doc: findDocInView(), index: 4 } }));

            expect(attaches).toHaveBeenCalled();
            const linkAdds = addListener.mock.calls
                .map((call, index) => (call[0] === 'link' ? addListener.mock.invocationCallOrder[index] : null))
                .filter((order): order is number => order !== null);
            // The reader's own listener is added on every load (the same function twice is one listener).
            expect(linkAdds.length).toBeGreaterThan(0);
            expect(findFirstOrderOf(attaches)).toBeLessThan(linkAdds[0]);
        });

        it('a tapped footnote number opens the panel and the reader stays on its page', async () => {
            startPage();
            await openAtAsync(4, 2);
            const view = findActiveView();
            const a = findLinkInView('ch5.xhtml#p2', 'noteref');
            view.goTo.mockClear();

            await view.clickLink(a, `${buildSectionIdOf(5)}#p2`);
            await settleAsync();

            expect(listPostedOf('footnoteClick').map((message) => message.data)).toEqual([{ href: `${buildSectionIdOf(5)}#p2` }]);
            expect(view.goTo).not.toHaveBeenCalled();
            expect(listPostedOf('linkJumpStarted')).toEqual([]);
            expect(findPlaceInView()).toEqual({ section: 4, page: 2 });
        });

        it('a tapped link that is no footnote takes the reader to its target and tells Flutter of the landing once',
            async () => {
                startPage();
                await openAtAsync(4, 1);
                const view = findActiveView();
                const a = findLinkInView('ch5.xhtml#p3', null);
                postMessage.mockClear();

                await view.clickLink(a, `${buildSectionIdOf(5)}#p3`);
                await settleAsync();

                expect(findPlaceInView()).toEqual({ section: 5, page: 3 });
                expect(listPostedOf('footnoteClick')).toEqual([]);
                expect(listPostedOf('navigationLanded').map((message) => message.data.cfi)).toEqual([buildCfiOf(5, 3)]);
            });
    });

    // A voice's move tells of its landing once, as a page turn of the reader's own does:
    // `ReaderPreloadedSectionMoves.test.ts` pins the same when it takes over a preloaded section.
    describe('a voice following what it reads to another section', () => {
        it('lands on the sentence\'s page in a section no slot holds, and tells of the landing once', async () => {
            startPage();
            await openAtAsync(4, 2);
            postMessage.mockClear();

            send('narrationFollowCfi', { cfi: buildCfiOf(8, 3) });
            await settleAsync();

            expect(findPlaceInView()).toEqual({ section: 8, page: 3 });
            expect(listPostedOf('navigationLanded').map((message) => message.data.cfi)).toEqual([buildCfiOf(8, 3)]);
        });

        it('moves no page while the reader is turning one, and does with the next sentence after that', async () => {
            startPage();
            await openAtAsync(4, 2);
            send('pageTurnStarted');
            send('nextPage');
            await settleAsync();
            const turnedTo = findPlaceInView();

            send('readAloudHighlight', { startCfi: buildCfiOf(6, 1), endCfi: buildCfiOf(6, 2) });
            send('narrationFollowCfi', { cfi: buildCfiOf(8, 3) });
            await settleAsync();
            expect(findPlaceInView()).toEqual(turnedTo);

            send('pageTurnEnded');
            await settleAsync();
            expect(findPlaceInView()).toEqual(turnedTo);

            send('readAloudHighlight', { startCfi: buildCfiOf(6, 2), endCfi: buildCfiOf(6, 3) });
            await settleAsync();
            expect(findPlaceInView()).toEqual({ section: 6, page: 2 });
        });

        it('drops the moves still waiting when the reader starts to turn a page', async () => {
            startPage();
            await openAtAsync(4, 2);

            send('narrationFollowCfi', { cfi: buildCfiOf(6, 1) });
            send('narrationFollowCfi', { cfi: buildCfiOf(8, 3) });
            send('pageTurnStarted');
            await settleAsync();

            expect(findPlaceInView()).toEqual({ section: 4, page: 2 });
        });

        it('a page turn of the reader\'s own tells of its landing', async () => {
            startPage();
            await openAtAsync(4, 2);
            postMessage.mockClear();

            send('nextPage');
            await settleAsync();

            expect(listPostedOf('navigationLanded').map((message) => message.data.cfi)).toEqual([buildCfiOf(4, 3)]);
        });
    });

    describe('the reading aid', () => {
        /** Flutter turns the aid on in [mode], whose reading file it has, or off. */
        function sendReadingAid(zhReadingMode: ReadingAidNotationEnum, enabled: boolean = true): void {
            send('setReadingData', { notation: zhReadingMode });
            send('setReadingAid', { enabled, zhReadingMode, language: 'chinese' });
        }

        /** The spacing classes [doc]'s root carries, in a fixed order. */
        function listSpacingClassesOf(doc: Document): string[] {
            return [ABOVE_CLASS, RIGHT_CLASS].filter((name) => doc.documentElement.classList.contains(name));
        }

        it.each([
            ['pinyin', ReadingAidNotationEnum.Pinyin, [ABOVE_CLASS]],
            ['zhuyin', ReadingAidNotationEnum.Zhuyin, [RIGHT_CLASS]],
        ] as const)('with %s on, a page turn in the section keeps the room the readings stand in', async (
            _label,
            mode,
            classes,
        ) => {
            startPage();
            await openAtAsync(4, 1);
            sendReadingAid(mode);
            expect(listSpacingClassesOf(findDocInView())).toEqual(classes);

            send('nextPage');
            await settleAsync();

            expect(findPlaceInView()).toEqual({ section: 4, page: 2 });
            expect(listSpacingClassesOf(findDocInView())).toEqual(classes);
        });

        it.each([
            ['pinyin', ReadingAidNotationEnum.Pinyin, [ABOVE_CLASS]],
            ['zhuyin', ReadingAidNotationEnum.Zhuyin, [RIGHT_CLASS]],
        ] as const)('with %s on, a page turn across a section gives the next section the room too',
            async (_label, mode, classes) => {
                startPage();
                await openAtAsync(4, 4);
                sendReadingAid(mode);
                const previous = findDocInView();

                send('nextPage');
                await settleAsync();

                expect(findPlaceInView()).toEqual({ section: 5, page: 1 });
                expect(findDocInView()).not.toBe(previous);
                expect(listSpacingClassesOf(findDocInView())).toEqual(classes);
                expect(listSpacingClassesOf(previous)).toEqual(classes);
            });

        it('a section laid out after the aid is on, by a jump, has the room before the reader sees it', async () => {
            startPage();
            await openAtAsync(4, 1);
            sendReadingAid(ReadingAidNotationEnum.Zhuyin);

            send('goto', buildSectionIdOf(8));
            await settleAsync();

            expect(findPlaceInView().section).toBe(8);
            expect(listSpacingClassesOf(findDocInView())).toEqual([RIGHT_CLASS]);
        });

        it('switching the aid on, to another mode and off gives and takes back the room above or beside the text',
            async () => {
                startPage();
                await openAtAsync(4, 1);
                expect(listSpacingClassesOf(findDocInView())).toEqual([]);

                sendReadingAid(ReadingAidNotationEnum.Pinyin);
                expect(listSpacingClassesOf(findDocInView())).toEqual([ABOVE_CLASS]);

                sendReadingAid(ReadingAidNotationEnum.Zhuyin);
                expect(listSpacingClassesOf(findDocInView())).toEqual([RIGHT_CLASS]);

                sendReadingAid(ReadingAidNotationEnum.Zhuyin, false);
                expect(listSpacingClassesOf(findDocInView())).toEqual([]);
            });

        it('a change of the room settles the layout once, and Flutter is told', async () => {
            startPage();
            await openAtAsync(4, 1);
            postMessage.mockClear();

            sendReadingAid(ReadingAidNotationEnum.Pinyin);
            await jest.advanceTimersByTimeAsync(1000);

            expect(listPostedOf('layoutSettled')).toHaveLength(1);
        });

        it('a new text colour recolours the readings and lays nothing out again', async () => {
            startPage();
            await openAtAsync(4, 1);
            sendReadingAid(ReadingAidNotationEnum.Pinyin);
            await jest.advanceTimersByTimeAsync(1000);
            const { ReadingAidService } = require('@src/features/reading-aid/domain/services/ReadingAidService');
            const recolors = jest.spyOn(ReadingAidService.prototype, 'recolorReadings');
            const relayouts = findActiveView().renderer!.render;
            relayouts.mockClear();
            postMessage.mockClear();

            send('setFontColor', 'rgba(221.0, 221.0, 221.0, 1.0)');
            await jest.advanceTimersByTimeAsync(1000);

            expect(recolors).toHaveBeenCalledTimes(1);
            expect(findDocInView().documentElement.style.getPropertyValue('--reader-font-color'))
                .toBe('rgba(221.0, 221.0, 221.0, 1.0)');
            expect(relayouts).not.toHaveBeenCalled();
            expect(listPostedOf('layoutSettled')).toEqual([]);
        });
    });

    describe('a font size change while read-aloud plays', () => {
        // jsdom lays nothing out: every character has the one box, so every text is shown and read.
        beforeEach(() => {
            const box = new DOMRect(0, 0, 10, 10);
            Range.prototype.getClientRects = (): DOMRectList => buildRectList([box]);
        });

        afterEach(() => {
            delete (Range.prototype as Partial<Range>).getClientRects;
        });

        /** What [settling] rejects with; null when it resolves. */
        async function readRejectionAsync(settling: Promise<void>): Promise<unknown> {
            try {
                await settling;
                return null;
            } catch (error: unknown) {
                return error;
            }
        }

        /** Dart highlights the sentence on page 2 of section 4, which is in view. */
        async function playSentenceAsync(): Promise<void> {
            send('readAloudHighlight', { startCfi: buildCfiOf(4, 2), endCfi: buildCfiOf(4, 3) });
            await jest.advanceTimersByTimeAsync(100);
        }

        it('the reading aid, then the read text forgotten, then the highlight measured again, '
            + 'and layoutSettled sent last', async () => {
            startPage();
            await openAtAsync(4, 2);
            const { ReadingAidService } = require('@src/features/reading-aid/domain/services/ReadingAidService');
            const { BookTextDocumentRepositoryImpl } = require('@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl');
            const { ReadAloudService } = require('@src/features/read-aloud/domain/services/ReadAloudService');
            const aidSettles = jest.spyOn(ReadingAidService.prototype, 'handleLayoutSettled');
            const forgets = jest.spyOn(BookTextDocumentRepositoryImpl.prototype, 'forgetJudgements');
            const remeasures = jest.spyOn(ReadAloudService.prototype, 'remeasureAsync');
            postMessage.mockClear();

            send('setFontSize', 23);
            await jest.advanceTimersByTimeAsync(1000);

            expect(listPostedOf('layoutSettled')).toHaveLength(1);
            expect(aidSettles).toHaveBeenCalledTimes(1);
            expect(forgets).toHaveBeenCalledTimes(1);
            expect(remeasures).toHaveBeenCalledTimes(1);
            expect(findFirstOrderOf(aidSettles)).toBeLessThan(findFirstOrderOf(forgets));
            expect(findFirstOrderOf(forgets)).toBeLessThan(findFirstOrderOf(remeasures));
            expect(findFirstOrderOf(remeasures)).toBeLessThan(postOrderOf('layoutSettled')!);
        });

        it('the sentence is measured again on the new layout before layoutSettled', async () => {
            startPage();
            await openAtAsync(4, 2);
            await playSentenceAsync();
            expect(listPostedOf('readAloudPageTurns')).toHaveLength(1);
            postMessage.mockClear();

            send('setFontSize', 23);
            await jest.advanceTimersByTimeAsync(1000);

            expect(listPostedOf('readAloudPageTurns')).toHaveLength(1);
            expect(postOrderOf('readAloudPageTurns')).toBeLessThan(postOrderOf('layoutSettled')!);
        });

        it('both read-aloud services read through the one service that forgets on a settled layout', async () => {
            startPage();
            await openAtAsync(4, 2);
            const { BookTextDocumentRepositoryImpl } = require('@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl');
            const reads = jest.spyOn(BookTextDocumentRepositoryImpl.prototype, 'listBlocksAsync');
            const forgets = jest.spyOn(BookTextDocumentRepositoryImpl.prototype, 'forgetJudgements');
            send('readAloudSentences', { requestId: 'r1', sectionHref: buildSectionIdOf(4), cfi: null, count: 2 });
            await jest.advanceTimersByTimeAsync(100);
            const readsBySentences = reads.mock.calls.length;
            await playSentenceAsync();
            const readsByHighlight = reads.mock.calls.length - readsBySentences;
            send('setFontSize', 23);
            await jest.advanceTimersByTimeAsync(1000);

            expect(readsBySentences).toBeGreaterThan(0);
            expect(readsByHighlight).toBeGreaterThan(0);
            expect(forgets).toHaveBeenCalledTimes(1);
            expect(new Set([...reads.mock.contexts, ...forgets.mock.contexts]).size).toBe(1);
        });

        it('a measurement that fails still sends layoutSettled', async () => {
            startPage();
            await openAtAsync(4, 2);
            const { ReadAloudService } = require('@src/features/read-aloud/domain/services/ReadAloudService');
            jest.spyOn(ReadAloudService.prototype, 'remeasureAsync')
                .mockRejectedValue(new TypeError('a bug of our own'));
            // The settle's rejection is no one's to catch: the page reports it through `FlutterLogDataSource`. The timer drops
            // the settle's promise, so each is caught as the settle makes it. The settle is a method
            // of `ReaderLayoutSettledService`, the one that sends `layoutSettled`.
            const { ReaderLayoutSettledService } = require('@src/features/reader/domain/services/ReaderLayoutSettledService');
            const settleAsync = ReaderLayoutSettledService.prototype.onLayoutSettledAsync as (...told: unknown[]) => Promise<void>;
            const outcomes: Array<Promise<unknown>> = [];
            jest.spyOn(ReaderLayoutSettledService.prototype, 'onLayoutSettledAsync').mockImplementation(
                function (this: unknown, ...told: unknown[]): Promise<void> {
                    const settling = settleAsync.call(this, ...told);
                    outcomes.push(readRejectionAsync(settling));
                    return settling;
                },
            );
            postMessage.mockClear();

            send('setFontSize', 23);
            await jest.advanceTimersByTimeAsync(1000);

            expect(listPostedOf('layoutSettled')).toHaveLength(1);
            expect(await Promise.all(outcomes)).toEqual([expect.any(TypeError)]);
        });
    });

    describe('highlight and lookup', () => {
        it('selecting text tells Flutter what was selected', async () => {
            startPage();
            await openAtAsync(4, 2);
            const doc = findDocInView();
            const text = doc.getElementById('p2')!.firstChild!;
            const range = doc.createRange();
            range.setStart(text, 0);
            range.setEnd(text, 7);
            Object.assign(doc, { getSelection: () => new FakeSelection(range, 'Section') });

            doc.dispatchEvent(new Event('selectionchange'));
            await jest.advanceTimersByTimeAsync(400);

            expect(listPostedOf('onTextSelected').map((message) => message.data.text)).toEqual(['Section']);
        });

        it('a highlight Flutter adds is drawn on the section in view', async () => {
            startPage();
            await openAtAsync(4, 2);

            send('addHighlight', {
                id: 'h1', cfi: buildCfiOf(4, 2), endCfi: buildCfiOf(4, 2), color: '#ffee00', style: 'highlight',
            });

            expect(findActiveView().addAnnotation).toHaveBeenCalledWith(
                expect.objectContaining({ value: buildCfiOf(4, 2), color: '#ffee00', style: 'highlight' }),
            );
        });

        it('a tap on a Han character finds it alone, then its word once the reading file and the word list arrive', async () => {
            startPage();
            const { BookTextBlockDataSource } = require('@src/core/book-text/data/data_sources/BookTextBlockDataSource');
            const { FakeReadingDictionaries, ZHUYIN_FILE_PATH } = require('../support/FakeReadingDictionaries');
            const dictionaries = new FakeReadingDictionaries();
            dictionaries.install();
            dictionaries.serveReadings(ZHUYIN_FILE_PATH, '你好\tㄋㄧˇ ㄏㄠˇ\n');
            dictionaries.serveWords('你好');
            jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
            await openAtAsync(4, 2);
            const doc = findDocInView();
            const paragraph = doc.getElementById('p2')!;
            paragraph.textContent = '你好世界';
            const box = new DOMRect(0, 0, 10, 10);
            const tapped = doc.createRange();
            tapped.setStart(paragraph.firstChild!, 0);
            tapped.setEnd(paragraph.firstChild!, 0);
            Object.assign(doc, { caretRangeFromPoint: () => tapped });
            const createRange = doc.createRange.bind(doc);
            jest.spyOn(doc, 'createRange').mockImplementation(() => {
                const range = createRange();
                Object.assign(range, { getBoundingClientRect: () => box });
                return range;
            });

            doc.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }));
            doc.body.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 5, clientY: 5 }));
            await settleAsync();

            expect(listPostedOf('onWordTapped').map((message) => message.data.surface)).toEqual(['你']);

            send('setReadingData', { notation: 'taiwanZhuyin' });
            send('setWordList', { script: 'hant' });
            send('lookUpAgain');
            await settleAsync();

            expect(listPostedOf('onWordTapped').map((message) => message.data.surface)).toEqual(['你', '你好']);
            expect(listPostedOf('onReadingAidError')).toHaveLength(0);
            dictionaries.restore();
        });
    });
});
