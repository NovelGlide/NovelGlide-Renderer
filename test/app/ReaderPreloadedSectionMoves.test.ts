// Moving the view across sections with preload slots in place: which moves
// take over a preloaded section rather than lay it out again, the page each
// lands on, what Flutter is told, and how jumps queue with page moves
// (gotcha 30). The views are stateful foliate fakes, so a slot keeps the
// section and page it was left at.

import { FoliatePageMoveKindEnum } from '@src/core/foliate/domain/entities/FoliatePageMoveKindEnum';
import type { FoliateReaderRepositoryImpl } from '@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import type { FlutterRouteCaller } from '../support/FlutterRouteCaller';
import { FoliateVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateVoiceMoveEntity';
import { FoliateSlotRoleEnum } from '@src/core/foliate/domain/entities/FoliateSlotRoleEnum';
import { FoliateSlotStateEnum } from '@src/core/foliate/domain/entities/FoliateSlotStateEnum';
import { FakeResizeObserverRegistry } from '../support/FakeResizeObserver';
import {
    buildCfiOf,
    createFoliateViewFake,
    FoliateBookFake,
    FoliateBookLayout,
    FoliateSectionLayout,
    FoliateViewFake,
    holdFirstLoad,
    buildSectionIdOf,
    buildUniformLayout,
} from '../support/FoliateViewFake';
import { ReaderPlace } from '../support/ReaderPlace';
import { UncaughtErrors } from '../support/UncaughtErrors';
import { FakeBookEntryLoader } from '../support/FakeBookEntryLoader';
import { HeldViewLoad } from '../support/HeldViewLoad';
import { FoliateGoToTargetEntity } from '@src/core/foliate/domain/entities/FoliateGoToTargetEntity';
import type { FoliateNavigationTarget } from '@src/core/foliate/types/FoliateNavigationTarget';
import type { FoliatePreloadSlotEntity } from '@src/core/foliate/domain/entities/FoliatePreloadSlotEntity';

jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));
// The real one can't be registered as an element again after `resetModules`.
jest.mock('@foliate/paginator.js', () => ({
    Paginator: jest.fn(),
}));

const originalCreateElement = document.createElement.bind(document);
/** Called with every `<foliate-view>` created while set; a test sets it and `afterEach` clears it. */
let onFoliateViewCreated: ((view: FoliateViewFake) => void) | null = null;

jest.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    if (tag !== 'foliate-view') {
        return originalCreateElement(tag);
    }
    const view = createFoliateViewFake();
    onFoliateViewCreated?.(view);
    return view;
});

const OPS_NAMESPACE = 'http://www.idpf.org/2007/ops';

const EMPTY_RECT = new DOMRect();

/** Lets every queued microtask and timer callback run. */
async function settleAsync(): Promise<void> {
    for (let i = 0; i < 20; i++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

/** The anchor of paragraph `p<page>`, the one on page [page] of a section at the base layout. */
function buildParagraphOn(page: number): (doc: Document) => Element {
    return (doc: Document) => doc.getElementById(`p${page}`)!;
}

/** The anchor of the first character of paragraph `p<page>`. */
function buildRangeOn(page: number): (doc: Document) => Range {
    return (doc: Document) => {
        const range = doc.createRange();
        range.setStart(doc.getElementById(`p${page}`)!.firstChild!, 0);
        return range;
    };
}

describe('the reader page moves with preloaded sections', () => {
    let flutter: FlutterRouteCaller;
    let bridge: FoliateReaderRepositoryImpl;
    let mockSend: jest.Mock;
    let mockOpenBookAsync: jest.Mock;
    let layout: FoliateBookLayout;
    let consoleSpies: Array<jest.SpyInstance>;
    const voice = {};
    const resizeObservers = new FakeResizeObserverRegistry();

    beforeEach(() => {
        // The reader observes every chapter document it puts in view.
        resizeObservers.install();
        // Each test gets its own modules, so the views and slots it builds are its own.
        jest.resetModules();
        consoleSpies = (['log', 'warn', 'error'] as const)
            .map((level) => jest.spyOn(console, level).mockImplementation(() => undefined));
        // jsdom lays nothing out, and its Range measures nothing: every rect is empty.
        Range.prototype.getBoundingClientRect = (): DOMRect => EMPTY_RECT;

        const app = originalCreateElement('div');
        app.id = 'app';
        document.body.appendChild(app);

        layout = buildUniformLayout(10, 4);
        mockOpenBookAsync = jest.fn(async () => new FoliateBookFake(layout));
        const { ReaderGraph } = require('../support/ReaderGraph');
        const graph = new ReaderGraph(new FakeBookEntryLoader(mockOpenBookAsync) as never);
        bridge = graph.foliateReaderRepository;
        flutter = graph.flutter;
        mockSend = graph.flutterChannelDataSource.sendMock;
    });

    afterEach(() => {
        onFoliateViewCreated = null;
        document.getElementById('app')?.remove();
        delete (Range.prototype as Partial<Range>).getBoundingClientRect;
        for (const spy of consoleSpies) {
            spy.mockRestore();
        }
        resizeObservers.uninstall();
    });

    /** The view in viewport. */
    function findShownView(): FoliateViewFake {
        return bridge.view as any;
    }

    /** The view in slot [role]. */
    function findSlotView(role: FoliateSlotRoleEnum): FoliateViewFake {
        return document.querySelector(`#app > [data-slot="${role}"]`) as FoliateViewFake;
    }

    /** The section and page in view. */
    function findPlace(): ReaderPlace {
        return new ReaderPlace(findShownView().renderer!.index, findShownView().renderer!.page);
    }

    /** The section and page [view] stands at. */
    function findPlaceOf(view: FoliateViewFake): ReaderPlace {
        return new ReaderPlace(view.renderer!.index, view.renderer!.page);
    }

    /** Every message sent to Flutter from call [from] on, as `[route, data]`. */
    function listSentSince(from: number): Array<[string, any]> {
        return mockSend.mock.calls.slice(from) as Array<[string, any]>;
    }

    function sendCount(): number {
        return mockSend.mock.calls.length;
    }

    /** The messages about a jump sent from call [from] on, in order. */
    function listJumpsSince(from: number): string[] {
        return listSentSince(from).map(([route]) => String(route)).filter((route) => ['linkJumpStarted', 'jumpEnded'].includes(route));
    }

    /** The messages of a link's jump and its landing sent from call [from] on, in order, a landing with its CFI. */
    function listJumpAndLandingsSince(from: number): string[] {
        return listSentSince(from)
            .filter(([route]) => ['linkJumpStarted', 'navigationLanded', 'jumpEnded'].includes(route))
            .map(([route, data]) => (route === 'navigationLanded' ? `${route} ${data.cfi}` : route));
    }

    /** The `navigationLanded` CFIs sent from call [from] on. */
    function navigationLandedSince(from: number): Array<string> {
        return listSentSince(from)
            .filter(([route]) => route === 'navigationLanded')
            .map(([, data]) => data.cfi);
    }

    /** The last `setState` Flutter was sent. */
    function findLastState(): any {
        return listSentSince(0).filter(([route]) => route === 'setState').pop()![1];
    }

    /**
     * From now on, pairs each `setState` with the section in view when it is
     * sent, as `[chapterIdentifier, section in view]`.
     */
    function trackStatesAgainstView(): Array<[string, string]> {
        const pairs: Array<[string, string]> = [];
        mockSend.mockImplementation((route: string, data: any) => {
            if (route === 'setState') {
                pairs.push([data.chapterIdentifier, buildSectionIdOf(findShownView().renderer!.index!)]);
            }
        });
        return pairs;
    }

    /** A voice's move to [anchor] in section [index]. */
    function moveTo(index: number, anchor: FoliateVoiceMoveEntity['target']['anchor']): FoliateVoiceMoveEntity {
        return new FoliateVoiceMoveEntity(voice, new FoliateGoToTargetEntity(index, anchor));
    }

    /**
     * The anchor of the last `renderer.goTo` [view] was turned with: how far
     * into the section, 0 its start and 1 its end.
     */
    function findLastAnchorOf(view: FoliateViewFake): unknown {
        const [target] = view.renderer!.goTo.mock.calls[view.renderer!.goTo.mock.calls.length - 1];
        return (target as FoliateNavigationTarget).anchor;
    }

    /** The `[Preload]` hit-or-miss lines logged since the log spy was last cleared. */
    function preloadLogs(): Array<Array<unknown>> {
        return consoleSpies[0].mock.calls
            .filter((args: Array<unknown>) => args[0] === '[Preload]');
    }

    /**
     * The book opens at page [page] of section [section], as Dart asks for a
     * saved position, and every preload it starts there finishes.
     */
    async function openAtAsync(section: number, page: number): Promise<void> {
        await flutter.sendMainAsync({ destination: `${buildSectionIdOf(section)}#p${page}` });
        await settleAsync();
    }

    /** No preload slot ever finishes opening its book: slots stay LOADING. */
    function holdEverySlotLoading(): void {
        mockOpenBookAsync.mockImplementationOnce(async () => new FoliateBookFake(layout));
        mockOpenBookAsync.mockImplementation(() => new Promise<FoliateBookFake>(() => undefined));
    }

    /** An in-text link to [href] in the document in view. */
    function findLinkInView(href: string): Element {
        const doc = findShownView().renderer!.getContents()[0].doc;
        const a = doc.createElement('a');
        a.setAttribute('href', href);
        a.textContent = 'link';
        doc.getElementById('p1')!.appendChild(a);
        return a;
    }

    // ── A voice following what it reads ──

    it('a read-aloud voice reaching the next section\'s first sentence takes over the '
        + 'preloaded section: the page with that sentence shows, and the section is not laid out again', async () => {
        await openAtAsync(4, 4);
        const oldActive = findShownView();
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const nextDoc = next.renderer!.getContents()[0].doc;
        const from = sendCount();

        await expect(bridge.followVoiceAsync(moveTo(5, buildRangeOn(1)))).resolves.toBe(true);

        expect(findShownView()).toBe(next);
        expect(findPlace()).toEqual({ section: 5, page: 1 });
        expect(next.renderer!.getContents()[0].doc).toBe(nextDoc);
        expect(next.renderer!.loads).toEqual([5]);
        expect(oldActive.renderer!.loads).toEqual([4]);
        expect(findLastState()).toMatchObject({ chapterIdentifier: buildSectionIdOf(5), chapterCurrentPage: 1 });
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(5, 1)]);
    });

    it('the narration reaching a fragment inside the next section takes over the '
        + 'preloaded section on that fragment\'s page, and Flutter hears of the section after its state', async () => {
        await openAtAsync(4, 4);
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const from = sendCount();

        await expect(bridge.followVoiceAsync(moveTo(5, buildParagraphOn(3)))).resolves.toBe(true);

        expect(findShownView()).toBe(next);
        expect(findPlace()).toEqual({ section: 5, page: 3 });
        expect(next.renderer!.loads).toEqual([5]);
        expect(findLastState()).toMatchObject({ chapterIdentifier: buildSectionIdOf(5), chapterCurrentPage: 3 });
        const routes = listSentSince(from);
        const stateAt = routes.findIndex(([route, data]) => route === 'setState'
            && data.chapterIdentifier === buildSectionIdOf(5));
        const sectionAt = routes.findIndex(([route]) => route === 'narrationCurrentSection');
        expect(stateAt).toBeGreaterThanOrEqual(0);
        expect(sectionAt).toBeGreaterThan(stateAt);
    });

    it('a voice going back to a sentence of the previous section takes over the '
        + 'preloaded section on that sentence\'s page, not on its last page', async () => {
        await openAtAsync(4, 1);
        const prev = findSlotView(FoliateSlotRoleEnum.Prev);
        expect(findPlaceOf(prev)).toEqual({ section: 3, page: 4 });

        await expect(bridge.followVoiceAsync(moveTo(3, buildParagraphOn(2)))).resolves.toBe(true);

        expect(findShownView()).toBe(prev);
        expect(findPlace()).toEqual({ section: 3, page: 2 });
        expect(prev.renderer!.loads).toEqual([3]);
        expect(findLastState()).toMatchObject({ chapterIdentifier: buildSectionIdOf(3), chapterCurrentPage: 2 });
    });

    it('a voice following within the section only turns the page: no slot is touched', async () => {
        await openAtAsync(4, 1);
        const active = findShownView();
        const prev = findSlotView(FoliateSlotRoleEnum.Prev);
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const from = sendCount();

        await expect(bridge.followVoiceAsync(moveTo(4, buildParagraphOn(3)))).resolves.toBe(true);

        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section: 4, page: 3 });
        expect(active.renderer!.loads).toEqual([4]);
        expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(prev);
        expect(findSlotView(FoliateSlotRoleEnum.Next)).toBe(next);
        expect(bridge.getAllLoadedContents().map(({ index }) => index)).toEqual([4, 3, 5]);
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(4, 3)]);
    });

    // ── Reading on at a section's end ──

    it('reading on from the last page takes over the preloaded next section on its '
        + 'first page, and navigationLanded follows its state', async () => {
        await openAtAsync(4, 4);
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const from = sendCount();
        consoleSpies[0].mockClear();

        await bridge.turnPageForwardAsync();

        expect(findShownView()).toBe(next);
        expect(findPlace()).toEqual({ section: 5, page: 1 });
        expect(next.renderer!.loads).toEqual([5]);
        expect(findLastAnchorOf(next)).toBe(0);
        expect(preloadLogs()).toEqual([['[Preload]', { event: 'HIT', direction: 'forward' }]]);
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(5, 1)]);
        const routes = listSentSince(from).map(([route, data]) => (
            route === 'setState' ? `setState ${data.chapterIdentifier} ${data.chapterCurrentPage}` : route
        ));
        expect(routes.lastIndexOf(`setState ${buildSectionIdOf(5)} 1`))
            .toBeLessThan(routes.indexOf('navigationLanded'));
        expect(routes.lastIndexOf(`setState ${buildSectionIdOf(5)} 1`)).toBeGreaterThanOrEqual(0);
    });

    it('reading on short of the last page turns one page and leaves the slots alone', async () => {
        await openAtAsync(4, 2);
        const active = findShownView();
        const prev = findSlotView(FoliateSlotRoleEnum.Prev);
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const from = sendCount();

        await bridge.turnPageForwardAsync();

        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section: 4, page: 3 });
        expect(active.renderer!.loads).toEqual([4]);
        expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(prev);
        expect(findSlotView(FoliateSlotRoleEnum.Next)).toBe(next);
        expect(findPlaceOf(next)).toEqual({ section: 5, page: 1 });
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(4, 3)]);
    });

    it('past a section out of the reading order, reading on takes over the next linear '
        + 'section, the one foliate\'s next() goes to', async () => {
        layout = new FoliateBookLayout([new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4),
                new FoliateSectionLayout(4, 'no'), new FoliateSectionLayout(4), new FoliateSectionLayout(4)], false);
        await openAtAsync(4, 4);
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        expect(findPlaceOf(next)).toEqual({ section: 6, page: 1 });
        const from = sendCount();

        await bridge.turnPageForwardAsync();

        expect(findShownView()).toBe(next);
        expect(findPlace()).toEqual({ section: 6, page: 1 });
        expect(next.renderer!.loads).toEqual([6]);
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(6, 1)]);
    });

    // ── A slot left mid-section by a takeover ──

    /**
     * The reader turns by hand from the last page of section 4 into section
     * 5 and on to its page 7; a voice still reading section 4 brings the view
     * back to its last page. Section 5 is left in the next slot on page 7.
     * Returns the view holding section 5.
     */
    async function leaveSectionFiveOnPageSevenAsync(): Promise<FoliateViewFake> {
        layout = new FoliateBookLayout([new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4),
                new FoliateSectionLayout(10), new FoliateSectionLayout(4), new FoliateSectionLayout(4)], false);
        await openAtAsync(4, 4);
        await bridge.turnPageForwardAsync();
        const view5 = findShownView();
        expect(findPlace()).toEqual({ section: 5, page: 1 });
        for (let turn = 0; turn < 6; turn++) {
            await bridge.turnPageForwardAsync();
        }
        await settleAsync();
        expect(findPlace()).toEqual({ section: 5, page: 7 });
        await bridge.followVoiceAsync(moveTo(4, buildParagraphOn(4)));
        await settleAsync();
        return view5;
    }

    it('after the voice brought the view back, reading on from the last page lands on '
        + 'the next section\'s first page, not the page the reader had left it at', async () => {
        const view5 = await leaveSectionFiveOnPageSevenAsync();
        expect(findPlace()).toEqual({ section: 4, page: 4 });
        expect(findSlotView(FoliateSlotRoleEnum.Next)).toBe(view5);
        const from = sendCount();

        await bridge.turnPageForwardAsync();

        expect(findShownView()).toBe(view5);
        expect(findPlace()).toEqual({ section: 5, page: 1 });
        expect(view5.renderer!.loads).toEqual([5]);
        expect(findLastAnchorOf(view5)).toBe(0);
        expect(findLastState()).toMatchObject({ chapterIdentifier: buildSectionIdOf(5), chapterCurrentPage: 1 });
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(5, 1)]);
    });

    it('after a voice took the view on, the reader turning back from the first page '
        + 'lands on the previous section\'s last page, not the page they had left it at', async () => {
        layout = new FoliateBookLayout([new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(10),
                new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4)], false);
        await openAtAsync(5, 1);
        await bridge.turnPageBackwardAsync();
        const view4 = findShownView();
        expect(findPlace()).toEqual({ section: 4, page: 10 });
        for (let turn = 0; turn < 8; turn++) {
            await bridge.turnPageBackwardAsync();
        }
        await settleAsync();
        expect(findPlace()).toEqual({ section: 4, page: 2 });
        await bridge.followVoiceAsync(moveTo(5, buildParagraphOn(1)));
        await settleAsync();
        expect(findPlace()).toEqual({ section: 5, page: 1 });
        expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(view4);
        const from = sendCount();

        await bridge.turnPageBackwardAsync();

        expect(findShownView()).toBe(view4);
        expect(findPlace()).toEqual({ section: 4, page: 10 });
        expect(view4.renderer!.loads).toEqual([4]);
        expect(findLastAnchorOf(view4)).toBe(1);
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(4, 10)]);
    });

    // ── The reader's own turns ──

    it('with no voice and the layout unchanged, turning back from the first page takes over '
        + 'the previous section on its last page', async () => {
        await openAtAsync(4, 1);
        const prev = findSlotView(FoliateSlotRoleEnum.Prev);
        const from = sendCount();
        consoleSpies[0].mockClear();

        await bridge.turnPageBackwardAsync();

        expect(findShownView()).toBe(prev);
        expect(findPlace()).toEqual({ section: 3, page: 4 });
        expect(prev.renderer!.loads).toEqual([3]);
        expect(findLastAnchorOf(prev)).toBe(1);
        expect(preloadLogs()).toEqual([['[Preload]', { event: 'HIT', direction: 'backward' }]]);
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(3, 4)]);
    });

    it('after a larger font lays the previous section out on more pages, turning back '
        + 'into it lands on its last page', async () => {
        await openAtAsync(4, 4);
        const view4 = findShownView();
        await bridge.turnPageForwardAsync();
        await settleAsync();
        expect(findPlace()).toEqual({ section: 5, page: 1 });

        // The previous section waits for the drag to end, unless a turn shows it first.
        flutter.sendSetFontSize(24);
        expect(view4.renderer!.textPages).toBe(4);
        const from = sendCount();

        await flutter.sendPrevPageAsync();

        expect(findShownView()).toBe(view4);
        expect(findPlace()).toEqual({ section: 4, page: 6 });
        expect(view4.renderer!.loads).toEqual([4]);
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(4, 6)]);
    });

    it('a larger font after turning back into the previous section keeps the text in view', async () => {
        await openAtAsync(4, 1);
        await flutter.sendPrevPageAsync();
        const view = findShownView();
        expect(findPlace()).toEqual({ section: 3, page: 4 });
        view.renderer!.scrollToAnchor.mockClear();

        for (const size of [20, 24]) {
            flutter.sendSetFontSize(size);
            await settleAsync();
            view.renderer!.render();
        }

        expect(view.renderer!.textPages).toBe(6);
        expect(findPlace()).toEqual({ section: 3, page: 4 });
        // A second step of the drag goes back to the same text, not to the page's start.
        expect(view.renderer!.scrollToAnchor).toHaveBeenCalledTimes(1);
    });

    it('a new line height after turning back into the previous section goes back to the text in view', async () => {
        await openAtAsync(4, 1);
        await flutter.sendPrevPageAsync();
        const view = findShownView();
        const { range } = view.lastLocation as { range: Range };
        view.renderer!.scrollToAnchor.mockClear();

        flutter.sendSetLineHeightScale(2.4);

        expect(view.renderer!.scrollToAnchor.mock.calls).toEqual([[range]]);
    });

    it('a larger font after turning back onto a page with no text stays on the last page', async () => {
        await openAtAsync(4, 1);
        await flutter.sendPrevPageAsync();
        const view = findShownView();
        view.renderer!.hideEveryPlace();

        flutter.sendSetFontSize(24);
        await settleAsync();
        view.renderer!.render();

        expect(findPlace()).toEqual({ section: 3, page: 6 });
    });

    it.each<[string, number, () => Promise<unknown>]>([
        ['turning back within a section', 3, () => flutter.sendPrevPageAsync()],
        ['turning on into the next section', 4, () => flutter.sendNextPageAsync()],
        ['turning back, then on again', 1, async () => {
            await flutter.sendPrevPageAsync();
            await settleAsync();
            await flutter.sendNextPageAsync();
        }],
        ['turning back, then jumping', 1, async () => {
            await flutter.sendPrevPageAsync();
            await settleAsync();
            await bridge.gotoAsync(`${buildSectionIdOf(3)}#p2`, FoliatePageMoveKindEnum.Jump);
        }],
    ])('a larger font after %s leaves the place foliate goes back to alone', async (_name, page, moveAsync) => {
        await openAtAsync(4, page);
        await moveAsync();
        await settleAsync();
        const view = findShownView();
        view.renderer!.scrollToAnchor.mockClear();

        flutter.sendSetFontSize(24);

        expect(view.renderer!.scrollToAnchor).not.toHaveBeenCalled();
    });

    it('a larger font still applies when going back to the text in view fails', async () => {
        await openAtAsync(4, 1);
        await flutter.sendPrevPageAsync();
        const view = findShownView();
        const cause = new Error('renderer torn down');
        view.renderer!.scrollToAnchor.mockRejectedValueOnce(cause);

        flutter.sendSetFontSize(24);
        await settleAsync();

        expect(view.renderer!.textPages).toBe(6);
        expect(consoleSpies[1]).toHaveBeenCalledWith('[TextInView] scrollToAnchor failed', cause);
    });

    it('a larger font after turning back still applies when foliate reports no place', async () => {
        await openAtAsync(4, 1);
        await flutter.sendPrevPageAsync();
        const view = findShownView();
        view.lastLocation = null;

        flutter.sendSetFontSize(24);

        expect(view.renderer!.textPages).toBe(6);
    });

    it.each<[string, string, string[], (value: number) => void]>([
        ['font size', '--reader-font-size', ['20px', '24px'], (size) => flutter.sendSetFontSize(size)],
        ['line height', '--reader-line-scale', ['2', '2.4'], (size) => flutter.sendSetLineHeightScale(size / 10)],
    ])('a dragged %s is on the section in view at each step, and on its neighbours once the layout settles', async (
        _name, variable, [first, last], drag,
    ) => {
        await openAtAsync(4, 4);
        const inView = findShownView();
        const others = [FoliateSlotRoleEnum.Prev, FoliateSlotRoleEnum.Next].map((role) => findSlotView(role)!);
        const read = (view: FoliateViewFake): string => view.renderer!.getContents()[0]
            .doc.documentElement.style.getPropertyValue(variable);
        const [before] = others.map(read);

        drag(20);
        expect(read(inView)).toBe(first);
        drag(24);
        expect(read(inView)).toBe(last);
        expect(others.map(read)).toEqual([before, before]);
        const from = sendCount();
        while (!listSentSince(from).some(([route]) => route === 'layoutSettled')) {
            await settleAsync();
        }

        expect(others.map(read)).toEqual([last, last]);
    });

    it('after going from two pages side by side to one, turning back into the previous '
        + 'section lands on its last page', async () => {
        flutter.sendSetSpreadMode({ mode: 'spread' });
        await openAtAsync(4, 2);
        const view4 = findShownView();
        expect(view4.renderer!.textPages).toBe(2);
        await bridge.turnPageForwardAsync();
        await settleAsync();
        expect(findPlace()).toEqual({ section: 5, page: 1 });

        flutter.sendSetSpreadMode({ mode: 'single' });
        expect(findPlaceOf(view4)).toEqual({ section: 4, page: 2 });
        expect(view4.renderer!.textPages).toBe(4);

        await bridge.turnPageBackwardAsync();

        expect(findShownView()).toBe(view4);
        expect(findPlace()).toEqual({ section: 4, page: 4 });
    });

    it('turning back short of the first page turns one page back and leaves the slots alone', async () => {
        await openAtAsync(4, 2);
        const active = findShownView();
        const prev = findSlotView(FoliateSlotRoleEnum.Prev);

        await bridge.turnPageBackwardAsync();

        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section: 4, page: 1 });
        expect(active.renderer!.loads).toEqual([4]);
        expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(prev);
    });

    it('turning back from the first page with the previous section not preloaded yet lays it '
        + 'out again on its last page', async () => {
        holdEverySlotLoading();
        await openAtAsync(4, 1);
        const active = findShownView();
        const from = sendCount();
        consoleSpies[0].mockClear();

        await bridge.turnPageBackwardAsync();

        expect(preloadLogs()).toEqual([['[Preload]', { event: 'MISS', direction: 'backward' }]]);

        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section: 3, page: 4 });
        expect(active.renderer!.loads).toEqual([4, 3]);
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(3, 4)]);
    });

    it('turning on from the last page with the next section not preloaded yet lays it out '
        + 'again on its first page', async () => {
        holdEverySlotLoading();
        await openAtAsync(4, 4);
        const active = findShownView();
        const from = sendCount();
        consoleSpies[0].mockClear();

        await bridge.turnPageForwardAsync();

        expect(preloadLogs()).toEqual([['[Preload]', { event: 'MISS', direction: 'forward' }]]);
        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section: 5, page: 1 });
        expect(active.renderer!.loads).toEqual([4, 5]);
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(5, 1)]);
    });

    it('reading on from the last page of the book stays on it and confirms its paint', async () => {
        await openAtAsync(9, 4);
        const active = findShownView();
        const prev = findSlotView(FoliateSlotRoleEnum.Prev);
        const from = sendCount();

        await bridge.turnPageForwardAsync();

        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section: 9, page: 4 });
        expect(active.renderer!.loads).toEqual([9]);
        expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(prev);
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(9, 4)]);
    });

    // ── A book whose declared direction and writing mode disagree ──

    it.each([
        ['vertical text and no declared direction', true, null],
        ['vertical text and a left-to-right direction', true, 'ltr'],
        ['horizontal text and a right-to-left direction', false, 'rtl'],
    ] as const)('in a book of %s, nextPage goes on to the last page and prevPage back to the first, '
        + 'through every page once', async (_label, isVerticalRl, dir) => {
        layout = new FoliateBookLayout(Array.from({ length: 3 }, () => new FoliateSectionLayout(2)), isVerticalRl, dir);
        await openAtAsync(0, 1);
        const pages = [[0, 1], [0, 2], [1, 1], [1, 2], [2, 1], [2, 2]]
            .map(([section, page]) => ({ section, page }));

        const seenOn = [findPlace()];
        for (let turn = 1; turn < pages.length; turn++) {
            await flutter.sendNextPageAsync();
            await settleAsync();
            seenOn.push(findPlace());
        }
        const seenBack = [findPlace()];
        for (let turn = 1; turn < pages.length; turn++) {
            await flutter.sendPrevPageAsync();
            await settleAsync();
            seenBack.push(findPlace());
        }

        expect(seenOn).toEqual(pages);
        expect(seenBack).toEqual([...pages].reverse());
    });

    // ── Vertical writing ──

    it.each([
        ['back from the first page', 'turnPageBackwardAsync', 1, FoliateSlotRoleEnum.Prev, { section: 3, page: 4 }],
        ['on from the last page', 'turnPageForwardAsync', 4, FoliateSlotRoleEnum.Next, { section: 5, page: 1 }],
    ] as const)('in vertical-rl, turning %s takes over the section that comes there in '
        + 'reading order', async (_label, turn, page, role, landing) => {
        layout = buildUniformLayout(10, 4, true);
        await openAtAsync(4, page);
        expect(mockSend).toHaveBeenCalledWith('setWritingMode', { isVerticalRl: true });
        const slot = findSlotView(role);

        await bridge[turn]();

        expect(findShownView()).toBe(slot);
        expect(findPlace()).toEqual(landing);
        expect(slot.renderer!.loads).toEqual([landing.section]);
    });

    it.each([
        ['the next section', 5, FoliateSlotRoleEnum.Next],
        ['the previous section', 3, FoliateSlotRoleEnum.Prev],
    ] as const)('in vertical-rl, a voice going to %s takes over the slot holding it', async (
        _label,
        section,
        role,
    ) => {
        layout = buildUniformLayout(10, 4, true);
        await openAtAsync(4, 2);
        expect(mockSend).toHaveBeenCalledWith('setWritingMode', { isVerticalRl: true });
        const slot = findSlotView(role);

        await expect(bridge.followVoiceAsync(moveTo(section, buildParagraphOn(3)))).resolves.toBe(true);

        expect(findShownView()).toBe(slot);
        expect(findPlace()).toEqual({ section, page: 3 });
        expect(slot.renderer!.loads).toEqual([section]);
    });

    // ── Slots that cannot be taken over ──

    it('a voice going to the next section while its slot was never preloaded lays it out '
        + 'again on the anchor\'s page', async () => {
        layout = new FoliateBookLayout([new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(12),
                new FoliateSectionLayout(4), new FoliateSectionLayout(4)], false);
        await openAtAsync(4, 6);
        const active = findShownView();
        expect(findSlotView(FoliateSlotRoleEnum.Next).renderer).toBeNull();

        await bridge.followVoiceAsync(moveTo(5, buildParagraphOn(3)));

        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section: 5, page: 3 });
        expect(active.renderer!.loads).toEqual([4, 5]);
    });

    it('a voice going to the next section while its slot is still loading lays it out '
        + 'again on the anchor\'s page', async () => {
        holdEverySlotLoading();
        await openAtAsync(4, 4);
        const active = findShownView();

        await bridge.followVoiceAsync(moveTo(5, buildParagraphOn(3)));

        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section: 5, page: 3 });
        expect(active.renderer!.loads).toEqual([4, 5]);
    });

    it('a voice going to a section whose slot was discarded by a jump lays it out again '
        + 'on the anchor\'s page', async () => {
        await openAtAsync(4, 4);
        const active = findShownView();
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        await flutter.sendGotoAsync(`${buildSectionIdOf(8)}#p1`);
        expect(next.isConnected).toBe(false);

        await bridge.followVoiceAsync(moveTo(5, buildParagraphOn(3)));

        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section: 5, page: 3 });
        expect(active.renderer!.loads).toEqual([4, 8, 5]);
    });

    it('a voice going two sections on, with the next section READY, lays the target out '
        + 'again rather than taking over the slot', async () => {
        await openAtAsync(4, 4);
        const active = findShownView();
        const next = findSlotView(FoliateSlotRoleEnum.Next);

        await bridge.followVoiceAsync(moveTo(6, buildParagraphOn(2)));

        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section: 6, page: 2 });
        expect(active.renderer!.loads).toEqual([4, 6]);
        expect(next.renderer!.loads).toEqual([5]);
        expect(findLastState()).toMatchObject({ chapterIdentifier: buildSectionIdOf(6), chapterCurrentPage: 2 });
    });

    it('after a voice takes over the next section, the old one stays READY behind it on its '
        + 'page and the section after the new one is preloaded', async () => {
        await openAtAsync(4, 4);
        const oldActive = findShownView();
        const oldPrev = findSlotView(FoliateSlotRoleEnum.Prev);
        const oldDoc = oldActive.renderer!.getContents()[0].doc;

        await bridge.followVoiceAsync(moveTo(5, buildParagraphOn(2)));
        await settleAsync();

        expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(oldActive);
        expect(findPlaceOf(oldActive)).toEqual({ section: 4, page: 4 });
        expect(oldActive.renderer!.getContents()[0].doc).toBe(oldDoc);
        expect(oldPrev.isConnected).toBe(false);
        expect(findPlaceOf(findSlotView(FoliateSlotRoleEnum.Next))).toEqual({ section: 6, page: 1 });
        expect(bridge.getAllLoadedContents().map(({ index }) => index)).toEqual([5, 4, 6]);
    });

    // ── Jumps: reloaded, never taken over ──

    it.each([
        ['the read-aloud previous chapter', `${buildSectionIdOf(3)}`, 3, 1],
        ['the read-aloud next chapter', `${buildSectionIdOf(5)}`, 5, 1],
        ['a footnote\'s go-to', `${buildSectionIdOf(5)}#p3`, 5, 3],
        ['a vocabulary jump', `${buildSectionIdOf(3)}#p2`, 3, 2],
        ['a search result', `${buildSectionIdOf(5)}#p2`, 5, 2],
    ] as const)('%s lays its section out again in the view in viewport, though a slot holds '
        + 'it READY, and reports the landing', async (_label, destination, section, page) => {
        await openAtAsync(4, 4);
        const active = findShownView();
        const from = sendCount();

        await flutter.sendGotoAsync(destination);

        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section, page });
        expect(active.renderer!.loads).toEqual([4, section]);
        expect(active.goTo.mock.calls.slice(-1)).toEqual([[destination]]);
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(section, page)]);
    });

    it('an in-text link lays its section out again in the view in viewport, once, and '
        + 'reports the landing between the jump\'s start and end', async () => {
        await openAtAsync(4, 4);
        const active = findShownView();
        const href = `${buildSectionIdOf(5)}#p2`;
        const a = findLinkInView('ch5.xhtml#p2');
        active.goTo.mockClear();
        const from = sendCount();

        await active.clickLink(a, href);
        await settleAsync();

        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section: 5, page: 2 });
        expect(active.renderer!.loads).toEqual([4, 5]);
        expect(active.goTo.mock.calls).toEqual([[href]]);
        expect(listJumpAndLandingsSince(from))
            .toEqual(['linkJumpStarted', `navigationLanded ${buildCfiOf(5, 2)}`, 'jumpEnded']);
    });

    it('an in-text link tells Flutter as soon as it is tapped, and again once its target\'s '
        + 'state has gone out', async () => {
        await openAtAsync(4, 4);
        const active = findShownView();
        const a = findLinkInView('ch8.xhtml#p2');
        const release = active.renderer!.holdNextMove();
        const from = sendCount();

        const click = active.clickLink(a, `${buildSectionIdOf(8)}#p2`);
        await settleAsync();

        expect(listJumpsSince(from)).toEqual(['linkJumpStarted']);

        release();
        await click;
        await settleAsync();

        expect(listJumpsSince(from)).toEqual(['linkJumpStarted', 'jumpEnded']);
        const routes = listSentSince(from).map(([route]) => route);
        expect(routes.lastIndexOf('setState')).toBeGreaterThan(routes.indexOf('linkJumpStarted'));
        expect(routes.lastIndexOf('setState')).toBeLessThan(routes.indexOf('jumpEnded'));
    });

    it('a jump Flutter asked for is answered once it has landed, and is no link jump', async () => {
        await openAtAsync(4, 2);
        const from = sendCount();

        await flutter.sendGotoAsync(`${buildSectionIdOf(8)}#p2`);
        await settleAsync();

        expect(listJumpsSince(from)).toEqual(['jumpEnded']);
        const routes = listSentSince(from).map(([route]) => route);
        expect(routes.indexOf('navigationLanded')).toBeGreaterThan(-1);
        expect(routes.indexOf('navigationLanded')).toBeLessThan(routes.indexOf('jumpEnded'));
    });

    it.each([
        ['a goto', 'on a page turned to', (href: string): Promise<unknown> => flutter.sendGotoAsync(href), 3, 'turnPageForwardAsync', 4],
        ['a tapped link', 'on a page turned to', (href: string): Promise<unknown> => (
            findShownView().clickLink(findLinkInView(href), href)), 3, 'turnPageForwardAsync', 4],
        ['a goto', 'after turning back into the section before', (href: string): Promise<unknown> => (
            flutter.sendGotoAsync(href)), 1, 'turnPageBackwardAsync', 3],
    ] as const)('%s to a place another section hides, %s, lands on that section\'s first page, and the '
        + 'next turn goes on from there', async (_label, _when, jumpAsync, page, turn, section) => {
        await openAtAsync(4, page);
        await bridge[turn]();
        await settleAsync();
        expect(findPlace()).toEqual({ section, page: 4 });
        findShownView().renderer!.hideEveryPlace();
        const from = sendCount();

        await jumpAsync(`${buildSectionIdOf(8)}#p2`);
        await settleAsync();

        expect(findPlace()).toEqual({ section: 8, page: 1 });
        expect(findLastState()).toMatchObject({ chapterIdentifier: buildSectionIdOf(8), chapterCurrentPage: 1 });
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(8, 1)]);
        expect(listSentSince(from).map(([route]) => route)).not.toContain('navigationFailed');

        await bridge.turnPageForwardAsync();

        expect(findPlace()).toEqual({ section: 8, page: 2 });
    });

    /** Every route sent since [from] that tells how a jump, or a book's opening, went. */
    function listOutcomesSince(from: number): string[] {
        return listSentSince(from).map(([route]) => route as string)
            .filter((route) => ['loadDone', 'navigationFailed', 'navigationLanded', 'jumpEnded'].includes(route));
    }

    /** A place whose text the file no longer holds: foliate's anchor for a stale CFI throws. */
    function resolveToStaleCfi(index: number): void {
        findShownView().resolveNavigation.mockReturnValue({
            index,
            anchor: () => { throw new Error('no such node'); },
        } as never);
    }

    it.each([
        ['a goto to an id another section lacks', (): Promise<unknown> => (
            flutter.sendGotoAsync(`${buildSectionIdOf(8)}#gone`))],
        ['a goto to an id the section in view lacks', (): Promise<unknown> => (
            flutter.sendGotoAsync(`${buildSectionIdOf(4)}#gone`))],
        ['a goto to a stale CFI', (): Promise<unknown> => {
            resolveToStaleCfi(8);
            return flutter.sendGotoAsync(buildCfiOf(8, 99));
        }],
        ['a tapped link to an id another section lacks', (): Promise<unknown> => (
            findShownView().clickLink(findLinkInView('ch8.xhtml#gone'), `${buildSectionIdOf(8)}#gone`))],
        ['a tapped link to a file the book does not hold', (): Promise<unknown> => (
            findShownView().clickLink(findLinkInView('nowhere.xhtml'), 'nowhere.xhtml'))],
    ])('%s never moves the view, and tells Flutter so once, before the jump ends', async (_label, jumpAsync) => {
        await openAtAsync(4, 3);
        findShownView().renderer!.goTo.mockClear();
        const from = sendCount();

        await jumpAsync();
        await settleAsync();

        expect(findShownView().renderer!.goTo).not.toHaveBeenCalled();
        expect(findPlace()).toEqual({ section: 4, page: 3 });
        expect(listOutcomesSince(from)).toEqual(['navigationLanded', 'navigationFailed', 'jumpEnded']);
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(4, 3)]);
    });

    it('a tapped link that reaches its target is not told as failed', async () => {
        await openAtAsync(4, 3);
        const from = sendCount();

        await findShownView().clickLink(findLinkInView('ch8.xhtml#p2'), `${buildSectionIdOf(8)}#p2`);
        await settleAsync();

        expect(findPlace()).toEqual({ section: 8, page: 2 });
        expect(listOutcomesSince(from)).toEqual(['navigationLanded', 'jumpEnded']);
    });

    it.each([
        ['an id its file lacks', (): string => `${buildSectionIdOf(4)}#gone`],
        ['an id its file lacks, with a `%` in it', (): string => `${buildSectionIdOf(4)}#50%`],
        ['a stale CFI', (): string => {
            resolveToStaleCfi(4);
            // The start of the file resolves as foliate resolves it.
            findShownView().goTo.mockImplementation((target: unknown) => (
                findShownView().renderer!.goTo({ index: target })) as never);
            return buildCfiOf(4, 99);
        }],
    ])('a book opened at %s starts at that file\'s first page, and tells Flutter so once it is '
        + 'open', async (_label, findDestination) => {
        const from = sendCount();

        await flutter.sendMainAsync({ destination: findDestination() });
        await settleAsync();

        expect(findPlace()).toEqual({ section: 4, page: 1 });
        expect(listOutcomesSince(from)).toEqual(['navigationLanded', 'loadDone', 'navigationFailed']);
    });

    it('a book opened at a URL with an escaped anchor starts at the element it names', async () => {
        await flutter.sendMainAsync({ destination: `${buildSectionIdOf(4)}#p%32` });
        await settleAsync();

        expect(findPlace()).toEqual({ section: 4, page: 2 });
    });

    it('a link jump hands foliate its href as it is, for foliate made it', async () => {
        await openAtAsync(4, 3);

        await expect(bridge.gotoAsync(`${buildSectionIdOf(8)}#p%32`, FoliatePageMoveKindEnum.LinkJump))
            .resolves.toBe(false);

        expect(findPlace()).toEqual({ section: 4, page: 3 });
    });

    it('a book opened at a file it does not hold starts at its text, and tells Flutter so once it is open', async () => {
        const from = sendCount();

        await flutter.sendMainAsync({ destination: 'nowhere.xhtml' });
        await settleAsync();

        expect(findPlace()).toEqual({ section: 0, page: 1 });
        expect(listOutcomesSince(from)).toEqual(['navigationLanded', 'loadDone', 'navigationFailed']);
    });

    it('a goto into a file that was refused, parsed as a blank page, goes there: the failed load is told by itself', async () => {
        await openAtAsync(4, 3);
        const { createDocument } = findShownView().book!.sections[8];
        (createDocument as jest.Mock).mockResolvedValue(document.implementation.createHTMLDocument(''));
        const from = sendCount();

        await flutter.sendGotoAsync(`${buildSectionIdOf(8)}#gone`);
        await settleAsync();

        expect(findPlace()).toEqual({ section: 8, page: 1 });
        expect(listOutcomesSince(from)).toEqual(['navigationLanded', 'jumpEnded']);
    });

    it('a goto to an id an SVG page lacks leaves the reader on their page, and is logged as a missing place', async () => {
        await openAtAsync(4, 3);
        const { createDocument } = findShownView().book!.sections[8];
        (createDocument as jest.Mock).mockResolvedValue(
            new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg"/>', 'image/svg+xml'),
        );
        const from = sendCount();

        await flutter.sendGotoAsync(`${buildSectionIdOf(8)}#gone`);
        await settleAsync();

        expect(findPlace()).toEqual({ section: 4, page: 3 });
        expect(listOutcomesSince(from)).toEqual(['navigationLanded', 'navigationFailed', 'jumpEnded']);
        expect(consoleSpies[0]).toHaveBeenCalledWith('[Goto] FAILED: the place is missing from its file');
    });

    it('a goto to a CFI that names only a file, as a fixed-layout page\'s own does, never parses it and goes there', async () => {
        await openAtAsync(4, 3);
        // foliate throws for it: no step of the path is left inside the file.
        resolveToStaleCfi(8);
        findShownView().goTo.mockClear();
        findShownView().goTo.mockResolvedValue(undefined as never);
        const from = sendCount();

        await flutter.sendGotoAsync('epubcfi(/6/18)');
        await settleAsync();

        expect(findShownView().book!.sections[8].createDocument).not.toHaveBeenCalled();
        expect(findShownView().goTo).toHaveBeenCalledWith('epubcfi(/6/18)');
        expect(listSentSince(from).map(([route]) => route)).not.toContain('navigationFailed');
    });

    it.each([
        ['has no way to be parsed', undefined],
        ['is no markup, or fails to load', async (): Promise<Document> => {
            throw new TypeError('image/png');
        }],
        ['isn\'t valid XHTML, and parses only up to the error', async (): Promise<Document> => (
            new DOMParser().parseFromString('<html><body><p>a&nbsp;</p><p id="p2"/></body></html>', 'application/xhtml+xml'))],
    ])('a goto into a file that %s goes there', async (_label, createDocument) => {
        await openAtAsync(4, 3);
        Object.assign(findShownView().book!.sections[8], { createDocument });

        await flutter.sendGotoAsync(`${buildSectionIdOf(8)}#p2`);
        await settleAsync();

        expect(findPlace()).toEqual({ section: 8, page: 2 });
    });

    it('a goto that foliate resolves to a file alone goes there, though its destination names a place', async () => {
        await openAtAsync(4, 3);
        findShownView().resolveNavigation.mockReturnValue({ index: 8 } as never);
        const from = sendCount();

        await flutter.sendGotoAsync(`${buildSectionIdOf(8)}#p2`);
        await settleAsync();

        expect(findPlace().section).toBe(8);
        expect(listSentSince(from).map(([route]) => route)).not.toContain('navigationFailed');
    });

    it('a goto to a stale CFI logs why its place can\'t be found', async () => {
        await openAtAsync(4, 3);
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        resolveToStaleCfi(8);

        await flutter.sendGotoAsync(buildCfiOf(8, 99));
        await settleAsync();

        expect(warn).toHaveBeenCalledWith('[Goto] the place can\'t be found:', new Error('no such node'));
    });

    it('a goto to a missing place while no section shows does not move to the start of the book', async () => {
        await openAtAsync(4, 3);
        const { renderer } = findShownView();
        jest.spyOn(renderer!, 'getContents').mockReturnValue([]);
        renderer!.goTo.mockClear();

        await flutter.sendGotoAsync('nowhere.xhtml');
        await settleAsync();

        expect(renderer!.goTo).not.toHaveBeenCalled();
    });

    it('a goto to a place the section in view hides leaves the reader on their page', async () => {
        await openAtAsync(4, 3);
        findShownView().renderer!.hideEveryPlace();
        const from = sendCount();

        await flutter.sendGotoAsync(`${buildSectionIdOf(4)}#p1`);
        await settleAsync();

        expect(findPlace()).toEqual({ section: 4, page: 3 });
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(4, 3)]);
    });

    it('a book opened at a place goes there in one move, with no section in view to leave', async () => {
        const view = findShownView();

        await openAtAsync(4, 3);

        expect(view.renderer!.goTo).toHaveBeenCalledTimes(1);
        expect(findPlace()).toEqual({ section: 4, page: 3 });
    });

    it('a jump on its way is not a page move: the voices see no page moving', async () => {
        await openAtAsync(4, 2);
        const release = findShownView().renderer!.holdNextMove();

        const jump = flutter.sendGotoAsync(`${buildSectionIdOf(8)}#p2`);
        await settleAsync();

        expect(findShownView().renderer!.goTo).toHaveBeenLastCalledWith({ index: 8 });
        expect(bridge.isPageMoving).toBe(false);
        release();
        await jump;
        expect(findPlace()).toEqual({ section: 8, page: 2 });
        expect(bridge.isPageMoving).toBe(false);
    });

    it('an in-text link on its way is not a page move: the voices see no page moving', async () => {
        await openAtAsync(4, 2);
        const active = findShownView();
        const a = findLinkInView('ch8.xhtml#p2');
        active.renderer!.goTo.mockClear();
        const release = active.renderer!.holdNextMove();

        const click = active.clickLink(a, `${buildSectionIdOf(8)}#p2`);
        await settleAsync();

        expect(active.renderer!.goTo).toHaveBeenCalledTimes(1);
        expect(bridge.isPageMoving).toBe(false);
        release();
        await click;
        await settleAsync();
        expect(findPlace()).toEqual({ section: 8, page: 2 });
    });

    // ── Jumps queued with page moves ──

    it('a voice\'s move asked for while a jump is loading waits for the jump to land; '
        + 'after it, every slot shows the section it holds and Flutter hears only the section in view', async () => {
        await openAtAsync(4, 4);
        const active = findShownView();
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        active.renderer!.goTo.mockClear();
        const states = trackStatesAgainstView();
        const release = active.renderer!.holdNextMove();

        const jump = flutter.sendGotoAsync(`${buildSectionIdOf(8)}#p2`);
        const follow = bridge.followVoiceAsync(moveTo(5, buildParagraphOn(1)));
        await settleAsync();

        expect(findShownView()).toBe(active);
        expect(active.renderer!.goTo).toHaveBeenCalledTimes(1);
        expect(next.getAttribute('data-slot')).toBe('next');
        expect(next.renderer!.loads).toEqual([5]);

        release();
        await jump;
        await follow;
        await settleAsync();

        expect(findPlace()).toEqual({ section: 5, page: 1 });
        expect(findLastState()).toMatchObject({ chapterIdentifier: buildSectionIdOf(5), chapterCurrentPage: 1 });
        expect(bridge.getAllLoadedContents().map(({ index }) => index)).toEqual([5, 4, 6]);
        expect(states.map(([told]) => told)).toEqual(states.map(([, inView]) => inView));

        await bridge.turnPageBackwardAsync();

        expect(findPlace()).toEqual({ section: 4, page: 4 });
        expect(findLastState()).toMatchObject({ chapterIdentifier: buildSectionIdOf(4), chapterCurrentPage: 4 });
        expect(states.map(([told]) => told)).toEqual(states.map(([, inView]) => inView));
    });

    it('the reader\'s turn across sections asked for while a link is loading waits for '
        + 'the link to land, then turns from where it landed', async () => {
        await openAtAsync(4, 4);
        const active = findShownView();
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const href = `${buildSectionIdOf(8)}#p2`;
        const a = findLinkInView('ch8.xhtml#p2');
        active.goTo.mockClear();
        const states = trackStatesAgainstView();
        const release = active.renderer!.holdNextMove();
        const from = sendCount();

        const click = active.clickLink(a, href);
        const turn = bridge.turnPageForwardAsync();
        await settleAsync();

        expect(findShownView()).toBe(active);
        expect(next.getAttribute('data-slot')).toBe('next');
        expect(next.renderer!.loads).toEqual([5]);

        release();
        await click;
        await turn;
        await settleAsync();

        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section: 8, page: 3 });
        expect(active.goTo.mock.calls).toEqual([[href]]);
        expect(findLastState()).toMatchObject({ chapterIdentifier: buildSectionIdOf(8), chapterCurrentPage: 3 });
        expect(bridge.getAllLoadedContents().map(({ index }) => index)).toEqual([8, 7, 9]);
        expect(states.map(([told]) => told)).toEqual(states.map(([, inView]) => inView));
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(8, 2), buildCfiOf(8, 3)]);
    });

    it('a jump asked for while the reader\'s turn is on its way starts once the turn has '
        + 'landed, and the view ends on the jump\'s target', async () => {
        await openAtAsync(4, 2);
        const active = findShownView();
        active.goTo.mockClear();
        const release = active.renderer!.holdNextMove();

        const turn = bridge.turnPageForwardAsync();
        const jump = flutter.sendGotoAsync(`${buildSectionIdOf(8)}#p2`);
        await settleAsync();

        expect(active.goTo).not.toHaveBeenCalled();

        release();
        await turn;
        await jump;

        expect(active.goTo.mock.calls).toEqual([[`${buildSectionIdOf(8)}#p2`]]);
        expect(findPlace()).toEqual({ section: 8, page: 2 });
        expect(findLastState()).toMatchObject({ chapterIdentifier: buildSectionIdOf(8), chapterCurrentPage: 2 });
    });

    it('a jump asked for while a voice\'s move is on its way starts once the move has '
        + 'landed, and the view ends on the jump\'s target', async () => {
        await openAtAsync(4, 2);
        const active = findShownView();
        active.goTo.mockClear();
        const release = active.renderer!.holdNextMove();

        const follow = bridge.followVoiceAsync(moveTo(4, buildParagraphOn(3)));
        await settleAsync();
        expect(active.renderer!.goTo).toHaveBeenLastCalledWith({ index: 4, anchor: expect.any(Function) });
        expect(bridge.isPageMoving).toBe(true);
        const jump = flutter.sendGotoAsync(`${buildSectionIdOf(8)}#p2`);
        await settleAsync();

        expect(active.goTo).not.toHaveBeenCalled();

        release();
        await follow;
        await jump;

        expect(active.goTo.mock.calls).toEqual([[`${buildSectionIdOf(8)}#p2`]]);
        expect(findPlace()).toEqual({ section: 8, page: 2 });
    });

    it('a link tapped while the reader\'s turn is on its way starts once the turn has '
        + 'landed, and the view ends on the link\'s target', async () => {
        await openAtAsync(4, 2);
        const active = findShownView();
        const href = `${buildSectionIdOf(8)}#p2`;
        const a = findLinkInView('ch8.xhtml#p2');
        active.goTo.mockClear();
        const release = active.renderer!.holdNextMove();

        const turn = bridge.turnPageForwardAsync();
        const click = active.clickLink(a, href);
        await settleAsync();

        expect(active.goTo).not.toHaveBeenCalled();

        release();
        await turn;
        await click;
        await settleAsync();

        expect(active.goTo.mock.calls).toEqual([[href]]);
        expect(findPlace()).toEqual({ section: 8, page: 2 });
    });

    it('tapping a footnote reference only opens the footnote: the page does not move', async () => {
        await openAtAsync(4, 4);
        const active = findShownView();
        const a = findLinkInView('ch6.xhtml#p2');
        a.setAttributeNS(OPS_NAMESPACE, 'epub:type', 'noteref');
        // The note's section parses to the paragraph the page shows, marked
        // as nothing, so the host keeps its go-to action because the target is on
        // the page, not because there is no document to look in.
        const notes = new DOMParser().parseFromString(
            '<html><body><p id="p1">Section 6, page 1.</p><p id="p2">Section 6, page 2.</p></body></html>',
            'text/html',
        );
        Object.assign(active.book!.sections[6], { createDocument: async () => notes });
        active.goTo.mockClear();
        const from = sendCount();

        await active.clickLink(a, `${buildSectionIdOf(6)}#p2`);
        await settleAsync();

        expect(findShownView()).toBe(active);
        expect(findPlace()).toEqual({ section: 4, page: 4 });
        expect(active.goTo).not.toHaveBeenCalled();
        expect(active.renderer!.loads).toEqual([4]);
        const noteHref = `${buildSectionIdOf(6)}#p2`;
        expect(listSentSince(from).filter(([route]) => route === 'footnoteClick' || route === 'footnoteContent'))
            .toEqual([
                ['footnoteClick', { href: noteHref }],
                ['footnoteContent', { href: noteHref, runs: [{ text: 'Section 6, page 2.', reading: null }], isTargetOnPage: true }],
            ]);
        expect(navigationLandedSince(from)).toEqual([]);
    });

    // ── Moves that fail ──

    /** The `console.error` spy installed in `beforeEach`. */
    function spyOnConsoleError(): jest.SpyInstance {
        return consoleSpies[2];
    }

    it('a link whose jump fails logs no error, reports the page that stayed before the '
        + 'jump ends, and lets the next turn run', async () => {
        await openAtAsync(4, 2);
        const active = findShownView();
        active.renderer!.goTo.mockRejectedValueOnce(new Error('section refused'));
        const a = findLinkInView('ch8.xhtml#p2');
        spyOnConsoleError().mockClear();
        const from = sendCount();

        await active.clickLink(a, `${buildSectionIdOf(8)}#p2`).catch(() => undefined);
        await settleAsync();

        expect(spyOnConsoleError()).not.toHaveBeenCalled();
        expect(listJumpAndLandingsSince(from))
            .toEqual(['linkJumpStarted', `navigationLanded ${buildCfiOf(4, 2)}`, 'jumpEnded']);
        expect(findPlace()).toEqual({ section: 4, page: 2 });
        expect(bridge.isPageMoving).toBe(false);

        await bridge.turnPageForwardAsync();

        expect(findPlace()).toEqual({ section: 4, page: 3 });
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(4, 2), buildCfiOf(4, 3)]);
    });

    it.each([
        ['the book does not hold, named like a number,', '12', null],
        ['the book does not hold, named like the end of another file\'s path,', 'ch8.xhtml', null],
        ['outside the reading order, named like a number,', '12', { index: -1 }],
    ])('a link to a file %s leaves the reader there', async (_label, href, resolved) => {
        await openAtAsync(4, 2);
        const active = findShownView();
        active.resolveNavigation.mockReturnValue(resolved);
        active.goTo.mockClear();
        const from = sendCount();

        await active.clickLink(findLinkInView(href), href);
        await settleAsync();

        expect([active.goTo.mock.calls, active.goToFraction.mock.calls]).toEqual([[], []]);
        expect(findPlace()).toEqual({ section: 4, page: 2 });
        expect(listJumpAndLandingsSince(from))
            .toEqual(['linkJumpStarted', `navigationLanded ${buildCfiOf(4, 2)}`, 'jumpEnded']);
    });

    it('a link whose end can\'t be told is logged as an error, and the jump still ends', async () => {
        await openAtAsync(4, 2);
        const failure = new Error('listener failed');
        bridge.setNavigationLandedListener({ onNavigationLanded: () => { throw failure; } });
        const a = findLinkInView('ch8.xhtml#p2');
        spyOnConsoleError().mockClear();
        const from = sendCount();

        await findShownView().clickLink(a, `${buildSectionIdOf(8)}#p2`).catch(() => undefined);
        await settleAsync();

        expect(spyOnConsoleError()).toHaveBeenCalledWith('[Link] jump failed:', failure);
        expect(listJumpAndLandingsSince(from)).toEqual(['linkJumpStarted', 'jumpEnded']);
        expect(listOutcomesSince(from)).toEqual(['navigationFailed', 'jumpEnded']);
    });

    it('a Dart goto whose jump fails tells Flutter navigation failed, reports the page that '
        + 'stayed before the jump ends, and lets the next turn run', async () => {
        await openAtAsync(4, 2);
        const active = findShownView();
        active.renderer!.goTo.mockRejectedValueOnce(new Error('section refused'));
        const from = sendCount();

        await flutter.sendGotoAsync(`${buildSectionIdOf(8)}#p2`);

        expect(listSentSince(from).filter(([route]) => route === 'navigationFailed'))
            .toEqual([['navigationFailed']]);
        expect(listJumpAndLandingsSince(from)).toEqual([`navigationLanded ${buildCfiOf(4, 2)}`, 'jumpEnded']);
        expect(findPlace()).toEqual({ section: 4, page: 2 });

        await bridge.turnPageForwardAsync();

        expect(findPlace()).toEqual({ section: 4, page: 3 });
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(4, 2), buildCfiOf(4, 3)]);
    });

    it('a book whose move to the start rejects is told as a failed load, not as a navigation that is over', async () => {
        findShownView().init.mockRejectedValueOnce(new Error('start refused'));
        const from = sendCount();

        await flutter.sendMainAsync({ destination: null });

        expect(listSentSince(from).filter(([route]) => ['loadFailed', 'loadDone', 'navigationLanded'].includes(route)))
            .toEqual([['loadFailed']]);
    });

    it('a book opened with no saved position is not logged as a failed goto', async () => {
        await flutter.sendMainAsync({ destination: null });

        expect(findPlace()).toEqual({ section: 0, page: 1 });
        expect(consoleSpies[0].mock.calls.filter(([message]) => String(message).startsWith('[Goto]'))).toEqual([]);
    });

    it.each([
        ['a file the book does not hold', 'nowhere.xhtml'],
        ['no destination', ''],
    ])('a goto to %s reports the page that stayed, once', async (_label, destination) => {
        await openAtAsync(4, 2);
        const from = sendCount();

        await expect(bridge.gotoAsync(destination, FoliatePageMoveKindEnum.Jump)).resolves.toBe(false);

        expect(findPlace()).toEqual({ section: 4, page: 2 });
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(4, 2)]);
    });

    it.each([
        ['a goto', (): Promise<unknown> => bridge.gotoAsync('nowhere.xhtml', FoliatePageMoveKindEnum.Jump)],
        ['a tapped link', (): Promise<unknown> => (
            findShownView().clickLink(findLinkInView('nowhere.xhtml'), 'nowhere.xhtml'))],
    ])('%s to a file the book does not hold reports the page it left the reader on, not the one the '
        + 'turn queued behind it goes to', async (_label, jumpAsync) => {
        // The turn takes over the preloaded next section, so the page changes
        // as soon as the turn starts.
        await openAtAsync(4, 4);
        const from = sendCount();

        const jump = jumpAsync();
        const turn = bridge.turnPageForwardAsync();
        await jump;
        await turn;
        await settleAsync();

        expect(navigationLandedSince(from)).toEqual([buildCfiOf(4, 4), buildCfiOf(5, 1)]);
    });

    it('a goto whose jump fails resolves false', async () => {
        await openAtAsync(4, 2);
        findShownView().renderer!.goTo.mockRejectedValueOnce(new Error('section refused'));

        await expect(bridge.gotoAsync(`${buildSectionIdOf(8)}#p2`, FoliatePageMoveKindEnum.Jump)).resolves.toBe(false);

        expect(findPlace()).toEqual({ section: 4, page: 2 });
    });

    it.each([
        ['reading on', (view: FoliateViewFake) => view.next, (): Promise<void> => bridge.turnPageForwardAsync()],
        ['turning back', (view: FoliateViewFake) => view.prev, (): Promise<void> => bridge.turnPageBackwardAsync()],
        ['a voice\'s turn to a section', (view: FoliateViewFake) => view.renderer!.goTo,
            (): Promise<unknown> => bridge.gotoAsync({ index: 4, anchor: buildParagraphOn(3) }, FoliatePageMoveKindEnum.FollowVoice)],
    ])('%s that fails leaves no page moving, and the turn and jump after it run', async (
        _label,
        moverOf,
        moveAsync,
    ) => {
        await openAtAsync(4, 2);
        moverOf(findShownView()).mockRejectedValueOnce(new Error('move failed'));

        await expect(moveAsync()).rejects.toThrow('move failed');

        expect(bridge.isPageMoving).toBe(false);
        expect(findPlace()).toEqual({ section: 4, page: 2 });

        await bridge.turnPageForwardAsync();
        expect(findPlace()).toEqual({ section: 4, page: 3 });

        await flutter.sendGotoAsync(`${buildSectionIdOf(8)}#p2`);
        expect(findPlace()).toEqual({ section: 8, page: 2 });
        expect(bridge.isPageMoving).toBe(false);
    });

    it.each([
        ['turning back', (): Promise<void> => bridge.turnPageBackwardAsync()],
        ['reading on', (): Promise<void> => bridge.turnPageForwardAsync()],
        ['a voice\'s move within the section',
            (): Promise<unknown> => bridge.gotoAsync({ index: 4, anchor: buildParagraphOn(3) }, FoliatePageMoveKindEnum.FollowVoice)],
        ['a voice\'s move to a section no slot holds',
            (): Promise<unknown> => bridge.gotoAsync({ index: 8, anchor: buildParagraphOn(3) }, FoliatePageMoveKindEnum.FollowVoice)],
    ])('%s that fails midway rejects with its error and reports the page that stayed, once, and '
        + 'the next turn runs', async (_label, moveAsync) => {
        await openAtAsync(4, 2);
        const release = findShownView().renderer!.holdNextMove();
        const failure = new Error('move failed');
        const from = sendCount();

        const move = moveAsync();
        const rejection = expect(move).rejects.toBe(failure);
        await settleAsync();
        expect(navigationLandedSince(from)).toEqual([]);

        release(failure);
        await rejection;
        await settleAsync();

        expect(findPlace()).toEqual({ section: 4, page: 2 });
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(4, 2)]);

        await bridge.turnPageForwardAsync();

        expect(findPlace()).toEqual({ section: 4, page: 3 });
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(4, 2), buildCfiOf(4, 3)]);
    });

    it('a voice\'s move that fails while taking over a preloaded section reports the page then in '
        + 'view, that section\'s, once', async () => {
        await openAtAsync(4, 4);
        const failure = new Error('move failed');
        findSlotView(FoliateSlotRoleEnum.Next).renderer!.goTo.mockRejectedValueOnce(failure);
        const from = sendCount();

        await expect(bridge.gotoAsync({ index: 5, anchor: buildParagraphOn(3) }, FoliatePageMoveKindEnum.FollowVoice)).rejects.toBe(failure);
        await settleAsync();

        expect(findPlace()).toEqual({ section: 5, page: 1 });
        expect(navigationLandedSince(from)).toEqual([buildCfiOf(5, 1)]);
    });

    it('two turns asked for back to back each report their own page, in order', async () => {
        await openAtAsync(4, 3);
        const release = findShownView().renderer!.holdNextMove();
        const from = sendCount();

        const first = bridge.turnPageForwardAsync();
        const second = bridge.turnPageForwardAsync();
        await settleAsync();
        expect(navigationLandedSince(from)).toEqual([]);

        release();
        await first;
        await second;
        await settleAsync();

        expect(navigationLandedSince(from)).toEqual([buildCfiOf(4, 4), buildCfiOf(5, 1)]);
    });

    // ── A preload slot discarded while its section is still loading ──
    //
    // foliate's `View.close()` throws on a view opened whose first section
    // has not been laid out (`Paginator.destroy`).

    /** Every `unhandledrejection` reason and every error a listener throws on a target whose document has a window (an element in `document`, `document`, `window`), from now on. */
    function collectUncaught(): UncaughtErrors {
        return new UncaughtErrors();
    }

    /** The coordinator's slots: the view, state and section each holds. */
    function listSlotsOf(): FoliatePreloadSlotEntity[] {
        const coordinator = (bridge as any)._foliatePreloadDataSource;
        return [coordinator._activeSlot, coordinator._prevSlot, coordinator._nextSlot];
    }

    it('a jump discarding a slot whose section is still loading tells Flutter the section in '
        + 'view, closes that slot only once its load has ended, and preloads that side again', async () => {
        const loading = findSlotView(FoliateSlotRoleEnum.Next);
        const release = holdFirstLoad(loading);
        await openAtAsync(4, 4);
        expect(loading.renderer!.goTo).toHaveBeenCalledTimes(1);
        expect(loading.renderer!.loads).toEqual([]);
        const uncaught = collectUncaught();

        await flutter.sendGotoAsync(`${buildSectionIdOf(8)}#p1`);

        expect(findPlace()).toEqual({ section: 8, page: 1 });
        expect(findLastState()).toMatchObject({ chapterIdentifier: buildSectionIdOf(8), chapterCurrentPage: 1 });
        expect(listSlotsOf().map(({ view }) => view)).not.toContain(loading);
        expect(loading.getAttribute('data-slot')).not.toBe('active');
        expect(loading.isConnected).toBe(true);
        expect(loading.close).not.toHaveBeenCalled();

        release();
        await settleAsync();

        expect(loading.close).toHaveBeenCalledTimes(1);
        expect(loading.isConnected).toBe(false);
        expect(bridge.getAllLoadedContents().map(({ index }) => index)).toEqual([8, 7, 9]);
        expect(listSlotsOf().map(({ state }) => state)).toEqual([FoliateSlotStateEnum.Active, FoliateSlotStateEnum.Ready, FoliateSlotStateEnum.Ready]);
        uncaught.stop();
        expect(uncaught.errors).toEqual([]);
    });

    it('a voice\'s move queued behind a Dart goto, landing while the preloads the goto started '
        + 'still load, leaves Flutter told the section in view and no slot stuck loading', async () => {
        await openAtAsync(4, 4);
        const held: HeldViewLoad[] = [];
        onFoliateViewCreated = (view) => {
            held.push(new HeldViewLoad(view, holdFirstLoad(view)));
        };
        const uncaught = collectUncaught();

        const jump = flutter.sendGotoAsync(`${buildSectionIdOf(8)}#p1`);
        const follow = bridge.followVoiceAsync(moveTo(2, buildParagraphOn(2)));
        await jump;
        await follow;
        await settleAsync();

        expect(findPlace()).toEqual({ section: 2, page: 2 });
        expect(findLastState()).toMatchObject({ chapterIdentifier: buildSectionIdOf(2), chapterCurrentPage: 2 });
        const told = listSentSince(0).filter(([route]) => route === 'narrationCurrentSection');
        expect(told[told.length - 1][1]).toEqual({ sectionHref: expect.stringMatching(/(^|\/)ch2\.xhtml$/) });

        // Every load held so far lands, and so do the ones the slots start after them.
        for (let released = true; released;) {
            released = false;
            for (const entry of held.splice(0)) {
                if (entry.view.renderer === null) {
                    held.push(entry);
                } else {
                    entry.release();
                    released = true;
                }
            }
            await settleAsync();
        }

        const slots = listSlotsOf();
        expect(slots.map(({ state }) => state)).not.toContain(FoliateSlotStateEnum.Loading);
        for (const slot of slots) {
            const shown = slot.view.renderer?.getContents()[0]?.index ?? null;
            if (slot.state === FoliateSlotStateEnum.Idle) {
                expect(slot.sectionIndex).toBeNull();
            } else {
                expect(shown).toBe(slot.sectionIndex);
            }
        }
        expect(bridge.getAllLoadedContents().map(({ index }) => index)).toEqual([2, 1, 3]);
        expect(findPlace()).toEqual({ section: 2, page: 2 });
        expect(findLastState()).toMatchObject({ chapterIdentifier: buildSectionIdOf(2), chapterCurrentPage: 2 });
        uncaught.stop();
        expect(uncaught.errors).toEqual([]);
    });

    // ── Reading a section's laid-out document ──

    /**
     * `readLaidOutSectionAsync(index, read)`:
     * `read` is handed the section's laid-out `Document`.
     */
    function readLaidOutSectionAsync<T>(index: number, read: (doc: Document) => T | Promise<T>): Promise<T> {
        return (bridge as any).readLaidOutSectionAsync(index, read);
    }

    it('reads the preloaded next section from its slot, the view in viewport staying put',
        async () => {
            await openAtAsync(4, 4);
            const next = findSlotView(FoliateSlotRoleEnum.Next);

            const read = jest.fn((doc: Document) => doc.getElementById('p1')!.textContent);
            await expect(readLaidOutSectionAsync(5, read)).resolves.toBe('Section 5, page 1.');

            expect(read.mock.calls[0][0]).toBe(next.renderer!.getContents()[0].doc);
            expect(next.renderer!.loads).toEqual([5]);
            expect(findPlace()).toEqual({ section: 4, page: 4 });
            expect(bridge.getAllLoadedContents().map(({ index }) => index)).toEqual([4, 3, 5]);
        });

    it('reads a section no slot holds, the view in viewport and its slots staying put', async () => {
        await openAtAsync(4, 4);

        await expect(readLaidOutSectionAsync(8, (doc: Document) => doc.getElementById('p1')!.textContent))
            .resolves.toBe('Section 8, page 1.');

        expect(findPlace()).toEqual({ section: 4, page: 4 });
        expect(bridge.getAllLoadedContents().map(({ index }) => index)).toEqual([4, 3, 5]);
    });

    // ── The sections a read-aloud voice reads, told to the reader ──

    /** The views kept off-screen for the voice now. */
    function findVoiceViews(): Array<FoliateViewFake> {
        return Array.from(document.querySelectorAll<FoliateViewFake>('#app > [data-slot="voice"]'));
    }

    /** Reads the first line of section [index]. */
    function readFirstLineAsync(index: number): Promise<string | null> {
        return readLaidOutSectionAsync(index, (doc: Document) => doc.getElementById('p1')!.textContent);
    }

    it('the section the voice reads, told to the reader, is laid out once for a read and kept '
        + 'off-screen for the reads after it', async () => {
        await openAtAsync(4, 4);

        bridge.followVoiceSection(8);
        await expect(readFirstLineAsync(8)).resolves.toBe('Section 8, page 1.');
        await expect(readFirstLineAsync(8)).resolves.toBe('Section 8, page 1.');

        const [kept] = findVoiceViews();
        expect(findVoiceViews()).toHaveLength(1);
        expect(kept.renderer!.loads).toEqual([8]);
        expect(findPlace()).toEqual({ section: 4, page: 4 });
        expect(bridge.getAllLoadedContents().map(({ index }) => index)).toEqual([4, 3, 5, 8]);
    });

    it('read-aloud ending, told to the reader, lets the view kept for the voice go', async () => {
        await openAtAsync(4, 4);
        bridge.followVoiceSection(8);
        await readFirstLineAsync(8);
        const [kept] = findVoiceViews();

        bridge.releaseVoiceSections();
        await settleAsync();

        expect(kept.close).toHaveBeenCalledTimes(1);
        expect(kept.isConnected).toBe(false);
        expect(findVoiceViews()).toEqual([]);
        expect(bridge.getAllLoadedContents().map(({ index }) => index)).toEqual([4, 3, 5]);
    });
});
