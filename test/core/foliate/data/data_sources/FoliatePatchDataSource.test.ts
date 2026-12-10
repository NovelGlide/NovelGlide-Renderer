import { FoliateFixedLayoutOverlayDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutOverlayDataSource';
/**
 * Covers the foliate-paginator re-layout guard: the gotcha #16 permanent
 * null-body crash guard, and its hand-off to `FoliateStaleColumnizeDataSource` (gotcha
 * #23 — extracted to `src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource.ts`; see that file's doc
 * comment for the full write-up and `CLAUDE.md` gotcha #23 + #24).
 *
 * `FoliateStaleColumnizeDataSource` is mocked here so this file pins ONLY
 * `installPaginatorGuard`'s own responsibility — the skip/no-skip decision
 * and which collaborator method it calls — without re-exercising the
 * deferred-replay frame-loop mechanics (bounded retry, WeakSet dedupe,
 * supersede-on-real-render), which now live as direct unit coverage in
 * `test/FoliateStaleColumnizeDataSource.test.ts`.
 *
 * `view.js` imports `paginator.js` lazily (a method-level dynamic import), so
 * importing FoliatePatchDataSource does NOT auto-define `foliate-paginator` — the test
 * defines its own controllable stand-in before installing the guard.
 *
 * Technique: decision-table (body null/present × which FoliateStaleColumnizeDataSource
 * hand-off fires) and mutation sensitivity (removing either hand-off call,
 * or the early `return` on null body, flips these red).
 *
 * Also covers the sibling gotcha #25 guard on `Paginator.setStyles()`, which
 * wraps TWO independent deferred null-`#view` derefs in that method:
 *
 * (a) a DEFERRED background-repaint `requestAnimationFrame` callback that
 *     reads `this.#view.document` and throws once the view is torn down
 *     before the frame fires.
 * (b) a DEFERRED fonts-ready re-expand — `this.#view?.document?.fonts?.ready
 *     ?.then(() => this.#view.expand())` — whose `?.` guards only the
 *     synchronous `.then` *registration*, not the resolved callback body,
 *     so the same torn-down-view throw class reaches `this.#view.expand()`.
 *
 * `FakePaginator.setStyles` mimics both exact shapes (schedules one rAF, and
 * registers one `.then` on a controllable `doc.fonts.ready` promise; each
 * callback reads `this.getContents()[0].doc`, which throws when
 * `getContents()` is empty) so the guard's live/torn-down branch is exercised
 * against the real code path, not a re-description of it. Technique:
 * decision-table (view alive/torn-down at flush / resolve time) and mutation
 * sensitivity (inverting or dropping the liveness check, or leaving the
 * `window.requestAnimationFrame` swap or the `fonts.ready.then` swap
 * unrestored, flips these red).
 */
import { FoliatePatchDataSource } from '@src/core/foliate/data/data_sources/FoliatePatchDataSource';
import type { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
/** The patcher the guard hands a skipped or real render to; the tests read what it was told. */
class FakeStaleColumnizePatcher {
    readonly handleNullBodySkip = jest.fn();

    readonly handleRealRender = jest.fn();
}
const mockStaleColumnizePatcher = new FakeStaleColumnizePatcher();
const mockHandleNullBodySkip = mockStaleColumnizePatcher.handleNullBodySkip;
const mockHandleRealRender = mockStaleColumnizePatcher.handleRealRender;

// Minimal stand-in for foliate's <foliate-paginator>: a spy-able `render()`,
// a `getContents()` whose single doc's `body` the test flips null / present,
// and a `setStyles()` that mimics the real method's TWO deferred null-`#view`
// derefs (gotcha #25) so the guard's swaps have something real to wrap: (a) a
// rAF background repaint, (b) a fonts-ready re-expand.
class FakePaginator extends HTMLElement {
    public contents: FakeLoadedContent[] = [];
    public originalRenderCalls = 0;
    public setStylesCalls = 0;
    public repaintRan = 0;
    public expandRan = 0;

    public getContents(): FakeLoadedContent[] {
        return this.contents;
    }

    public render(): void {
        this.originalRenderCalls += 1;
    }

    public setStyles(_styles: string | [string, string]): void {
        this.setStylesCalls += 1;

        // (a) Read `window.requestAnimationFrame` fresh at call time (not a
        // module-level captured reference) — the guard only swaps it for the
        // synchronous span of this call, so a stale reference would bypass
        // the guard entirely and defeat the test.
        window.requestAnimationFrame(() => {
            // Mirrors foliate's unguarded `this.#view.document` read: throws
            // when the view has been torn down (`getContents()` empty),
            // exactly the shape gotcha #25(a) neutralizes.
            const doc = this.getContents()[0].doc;
            void doc;
            this.repaintRan += 1;
        });

        // (b) Mirrors foliate's `this.#view?.document?.fonts?.ready?.then(...)`:
        // the registration itself is optional-chained (a doc with no `.fonts`,
        // as in the (a)-only tests above, is a no-op here — matching foliate's
        // own guard on the synchronous registration), but the resolved
        // callback body is NOT guarded — it re-reads `getContents()[0].doc`,
        // which throws once the view is torn down. Read fresh at call time so
        // it resolves to the SAME promise instance the guard wraps.
        this.getContents()[0]?.doc?.fonts?.ready?.then(() => {
            const doc = this.getContents()[0].doc;
            void doc;
            this.expandRan += 1;
        });
    }
}

// A doc with a real <body>, and a doc whose body is null (the preload
// mid-navigation window the guard skips).
function buildDocWithBody(): Document {
    return document.implementation.createHTMLDocument('');
}
function buildDocWithNullBody(): Document {
    const doc = document.implementation.createHTMLDocument('');
    doc.body.remove();
    return doc;
}

/** The `document.fonts` of a page whose fonts load when [ready] settles. */
class FakeFontFaceSet {
    constructor(readonly ready: Promise<void>) {}
}

// A doc carrying only the `fonts.ready` shape the gotcha #25(b) tests need —
// the caller controls exactly when `ready` settles via the paired resolver.
function buildDocWithFontsReady(ready: Promise<void>): Document {
    const doc = buildDocWithBody();
    Object.defineProperty(doc, 'fonts', { configurable: true, value: new FakeFontFaceSet(ready) });
    return doc;
}

// One-time global patch install, shared by every describe block below —
// `installPaginatorGuard()` monkey-patches the prototype in place, so calling
// it more than once per process would double-wrap `render` / `setStyles`.
beforeAll(() => {
    customElements.define('foliate-paginator', FakePaginator);
    new FoliatePatchDataSource(mockStaleColumnizePatcher as any, new FoliateFixedLayoutOverlayDataSource()).installPaginatorGuard();
});

function makePaginator(): FakePaginator {
    return document.createElement('foliate-paginator') as FakePaginator;
}

describe('FoliatePatchDataSource.installPaginatorGuard (gotcha #16)', () => {
    beforeEach(() => {
        mockHandleNullBodySkip.mockClear();
        mockHandleRealRender.mockClear();
    });

    it('[decision-table]: body present → runs the original render '
        + 'immediately and hands off to handleRealRender (supersede any pending '
        + 'deferral); handleNullBodySkip is never called', () => {
        const p = makePaginator();
        p.contents = [{ doc: buildDocWithBody() }];

        p.render();

        expect(p.originalRenderCalls).toBe(1);
        expect(mockHandleRealRender).toHaveBeenCalledTimes(1);
        expect(mockHandleRealRender).toHaveBeenCalledWith(p);
        expect(mockHandleNullBodySkip).not.toHaveBeenCalled();
    });

    it('[decision-table]: body null → skips the original render '
        + '(gotcha #16 permanent crash guard) and hands off to '
        + 'handleNullBodySkip to defer the replay; handleRealRender is never '
        + 'called', () => {
        const p = makePaginator();
        p.contents = [{ doc: buildDocWithNullBody() }];

        p.render();

        // Skipped — no crash on the null body.
        expect(p.originalRenderCalls).toBe(0);
        expect(mockHandleNullBodySkip).toHaveBeenCalledTimes(1);
        expect(mockHandleNullBodySkip).toHaveBeenCalledWith(p);
        expect(mockHandleRealRender).not.toHaveBeenCalled();
    });

    it('[mutation-sensitivity]: a doc with no getContents entry '
        + 'at all (undefined doc) is NOT treated as the null-body skip '
        + 'case — it falls through to a real render, matching the guard\'s '
        + '`doc !== undefined && doc.body === null` condition', () => {
        const p = makePaginator();
        p.contents = []; // getContents()[0] is undefined → doc is undefined

        p.render();

        expect(p.originalRenderCalls).toBe(1);
        expect(mockHandleRealRender).toHaveBeenCalledTimes(1);
        expect(mockHandleNullBodySkip).not.toHaveBeenCalled();
    });
});

describe('FoliatePatchDataSource.installPaginatorGuard (gotcha #25 — setStyles '
    + 'null-#view guard)', () => {
    let realRafBeforeTest: typeof window.requestAnimationFrame;
    let capturedFrame: FrameRequestCallback | null;

    beforeEach(() => {
        realRafBeforeTest = window.requestAnimationFrame;
        capturedFrame = null;

        // A deterministic rAF stand-in: capture the callback instead of
        // scheduling it on jsdom's real (timer-driven) frame loop, so the
        // test controls exactly when the "frame" fires.
        window.requestAnimationFrame = ((callback: FrameRequestCallback): number => {
            capturedFrame = callback;
            return 1;
        }) as typeof window.requestAnimationFrame;
    });

    afterEach(() => {
        window.requestAnimationFrame = realRafBeforeTest;
    });

    function flush(): void {
        if (capturedFrame === null) {
            throw new Error('setStyles did not schedule a requestAnimationFrame callback');
        }
        capturedFrame(0);
    }

    it('[decision-table]: view alive at flush time → the deferred '
        + 'repaint callback runs exactly once and does not throw (proves the '
        + 'guard does not suppress a legitimate repaint)', () => {
        const p = makePaginator();
        p.contents = [{ doc: buildDocWithBody() }];

        p.setStyles('body{color:red}');

        expect(() => flush()).not.toThrow();
        expect(p.repaintRan).toBe(1);
    });

    it('[decision-table]: view torn down before flush (empty '
        + 'getContents, simulating paginator.destroy() nulling #view) → the '
        + 'repaint callback is skipped and nothing throws — this is the core '
        + 'gotcha #25 regression (unguarded, this throws '
        + '`this.#$.document`-style)', () => {
        const p = makePaginator();
        p.contents = [{ doc: buildDocWithBody() }];

        p.setStyles('body{color:red}');
        p.contents = []; // paginator.destroy() nulling #view before the frame fires

        expect(() => flush()).not.toThrow();
        expect(p.repaintRan).toBe(0);
    });

    it('[mutation-sensitivity]: window.requestAnimationFrame is '
        + 'restored to the pre-call value once setStyles returns — the swap '
        + 'is scoped to the synchronous span of the original call, not left '
        + 'installed globally', () => {
        const p = makePaginator();
        p.contents = [{ doc: buildDocWithBody() }];

        const rafBeforeCall = window.requestAnimationFrame;
        p.setStyles('body{color:red}');

        expect(window.requestAnimationFrame).toBe(rafBeforeCall);
    });

    it('[mutation-sensitivity]: the live/torn-down outcomes must '
        + 'differ for the same code path — if the guard\'s '
        + '`getContents()?.[0]?.doc != null` predicate is inverted or '
        + 'dropped, both paginators below collapse to the same repaintRan '
        + 'and this assertion goes red', () => {
        const live = makePaginator();
        live.contents = [{ doc: buildDocWithBody() }];
        live.setStyles('body{color:red}');
        flush();

        const torn = makePaginator();
        torn.contents = [{ doc: buildDocWithBody() }];
        torn.setStyles('body{color:red}');
        torn.contents = [];
        flush();

        expect(live.repaintRan).toBe(1);
        expect(torn.repaintRan).toBe(0);
        expect(live.repaintRan).not.toBe(torn.repaintRan);
    });
});

describe('FoliatePatchDataSource.installPaginatorGuard (gotcha #25b — setStyles '
    + 'fonts-ready null-#view guard)', () => {
    let realRafBeforeTest: typeof window.requestAnimationFrame;

    beforeEach(() => {
        realRafBeforeTest = window.requestAnimationFrame;

        // This describe block only exercises the fonts-ready path — the same
        // setStyles call also schedules the (a) rAF repaint, so neutralize it
        // with an inert capture-and-ignore stand-in (never invoked) rather
        // than leaving jsdom's real timer-driven rAF free to fire later on
        // its own schedule, outside this test's control.
        window.requestAnimationFrame = ((): number => 1) as typeof window.requestAnimationFrame;
    });

    afterEach(() => {
        window.requestAnimationFrame = realRafBeforeTest;
    });

    // A promise's `.then` reaction runs as a microtask job; two ticks gives
    // both the settle job and the guard's registered continuation room to run.
    async function flushMicrotasks(): Promise<void> {
        await Promise.resolve();
        await Promise.resolve();
    }

    it('[decision-table]: view alive at fonts-ready resolve → the '
        + 're-expand callback runs exactly once and does not throw (proves '
        + 'the guard does not suppress a legitimate re-expand)', async () => {
        let resolveFonts: () => void = () => {};
        const readyPromise = new Promise<void>((resolve) => {
            resolveFonts = resolve;
        });
        const p = makePaginator();
        p.contents = [{ doc: buildDocWithFontsReady(readyPromise) }];

        p.setStyles('body{color:red}');
        resolveFonts();
        await flushMicrotasks();

        expect(p.expandRan).toBe(1);
    });

    it('[decision-table]: view torn down before fonts-ready '
        + 'resolves (empty getContents, simulating paginator.destroy() '
        + 'nulling #view) → the re-expand callback is skipped and nothing '
        + 'throws / rejects — this is the core gotcha #25(b) regression '
        + '(unguarded, this throws `this.#$.expand`-style)', async () => {
        let resolveFonts: () => void = () => {};
        const readyPromise = new Promise<void>((resolve) => {
            resolveFonts = resolve;
        });
        const p = makePaginator();
        p.contents = [{ doc: buildDocWithFontsReady(readyPromise) }];

        p.setStyles('body{color:red}');
        p.contents = []; // paginator.destroy() nulling #view before fonts settle
        resolveFonts();
        await flushMicrotasks();

        expect(p.expandRan).toBe(0);
    });

    it('[mutation-sensitivity]: the fonts.ready promise\'s `then` '
        + 'is restored to the original once setStyles returns — the wrap is '
        + 'scoped to the synchronous span only, never left installed on the '
        + 'promise instance', () => {
        const readyPromise = new Promise<void>(() => {});
        const p = makePaginator();
        p.contents = [{ doc: buildDocWithFontsReady(readyPromise) }];

        const thenBeforeCall = readyPromise.then;
        p.setStyles('body{color:red}');

        expect(readyPromise.then).toBe(thenBeforeCall);
    });

    it('[mutation-sensitivity]: the live/torn-down outcomes must '
        + 'differ for the same code path — if the liveness predicate is '
        + 'inverted or dropped, both paginators below collapse to the same '
        + 'expandRan and this assertion goes red', async () => {
        let resolveLive: () => void = () => {};
        const liveReady = new Promise<void>((resolve) => {
            resolveLive = resolve;
        });
        const live = makePaginator();
        live.contents = [{ doc: buildDocWithFontsReady(liveReady) }];
        live.setStyles('body{color:red}');
        resolveLive();
        await flushMicrotasks();

        let resolveTorn: () => void = () => {};
        const tornReady = new Promise<void>((resolve) => {
            resolveTorn = resolve;
        });
        const torn = makePaginator();
        torn.contents = [{ doc: buildDocWithFontsReady(tornReady) }];
        torn.setStyles('body{color:red}');
        torn.contents = [];
        resolveTorn();
        await flushMicrotasks();

        expect(live.expandRan).toBe(1);
        expect(torn.expandRan).toBe(0);
        expect(live.expandRan).not.toBe(torn.expandRan);
    });
});
