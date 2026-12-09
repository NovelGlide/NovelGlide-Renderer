/**
 * Gotcha #23 "half-column" patch — `FoliateStaleColumnizeDataSource` unit coverage.
 *
 * What it pins:
 *  - `recolumnizeActiveIfStale` takes `(view, sectionCurrent, isVerticalRl)`
 *    explicitly.
 *  - `handleNullBodySkip` / `handleRealRender` are called directly, not driven
 *    through a fake `<foliate-paginator>` custom element; the deferral
 *    replay is theirs, while `FoliatePatchDataSource.test.ts` keeps the gotcha
 *    #16 null-body skip and the hand-off to this class.
 *  - `forcePromotionRecolumnize`, including its no-renderer / no-lastLocation
 *    no-op branch; `FoliatePreloadDataSource.test.ts`'s swap tests
 *    cover it end to end.
 *
 * See `src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource.ts` for the full gotcha #23 write-up and
 * `CLAUDE.md` gotcha #23 + #24 for the on-device root-cause
 * analysis.
 *
 * Techniques: equivalence partitioning (width vs. height axis, renderer
 * present/absent), decision-table (`forcePromotionRecolumnize`'s 2-condition
 * branch), state-transition (null-body → ready → replay), boundary-value
 * (the ~1s / 60-frame cap), mutation sensitivity (section-change check,
 * WeakSet dedupe, supersede-on-real-render), FMEA-lite (undefined section,
 * no-op collaborator calls that must never throw).
 */
import { FoliateRelayoutablePaginator } from '@src/core/foliate/types/FoliateRelayoutablePaginator';
import { FoliateStaleColumnizeDataSource } from '@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';

/** The computed style of a section's root: the width and height of the page-turn stride. */
class StrideStyle {
    constructor(readonly width: string, readonly height: string) {}
}

/** The window of a section document, whose computed style gives a stride. */
class StrideWindow {
    constructor(private readonly _stride: StrideStyle) {}

    getComputedStyle(): StrideStyle {
        return this._stride;
    }
}

/** The root element of a section document: nothing of it is read. */
class StrideRoot {}

/** A content doc whose root computes to the stride the window gives. */
class StrideDocument {
    readonly documentElement = new StrideRoot();

    readonly defaultView: StrideWindow;

    constructor(stride: StrideStyle) {
        this.defaultView = new StrideWindow(stride);
    }
}

/** One section a paginator holds, as `getContents()` lists it. */
class StrideContent {
    constructor(readonly index: number, readonly doc: StrideDocument) {}
}

/** The paginator: its size, a `render` and the sections it holds. */
class StaleRenderer {
    readonly render = jest.fn();

    readonly getContents: jest.Mock;

    constructor(readonly size: number, contents: StrideContent[]) {
        this.getContents = jest.fn().mockReturnValue(contents);
    }
}

/** A view with a paginator. */
class StaleRendererView {
    constructor(readonly renderer: StaleRenderer) {}
}

/** A paginator that can only render. */
class RenderOnlyRenderer {
    constructor(readonly render: jest.Mock) {}
}

/** A view whose paginator is absent or held, with the last location it reported. */
class PromotedView {
    readonly dispatchEvent = jest.fn();

    constructor(readonly renderer: RenderOnlyRenderer | null, readonly lastLocation: object | null) {}
}

describe('FoliateStaleColumnizeDataSource', () => {
    // A fresh instance per case: the last-seen section (documented initial
    // value -1, "no section seen yet") and the deferred relayout start clean.
    let columnizePatcher: FoliateStaleColumnizeDataSource;

    beforeEach(() => {
        columnizePatcher = new FoliateStaleColumnizeDataSource();
    });

    // ── recolumnizeActiveIfStale — (c) the universal net backstop ──────────

    describe('recolumnizeActiveIfStale', () => {
        // A content doc whose documentElement computes to `strideWidth` on
        // both axes — the page-turn stride the backstop compares against the
        // container (width horizontally, height in vertical-rl).
        function buildContentDoc(strideWidth: number): StrideDocument {
            return new StrideDocument(new StrideStyle(`${strideWidth}px`, `${strideWidth}px`));
        }

        function mockView(size: number, strideWidth: number): StaleRendererView {
            return new StaleRendererView(new StaleRenderer(size, [new StrideContent(1, buildContentDoc(strideWidth))]));
        }

        it('[boundary-value]: forces render() when the stride '
            + 'is narrower than the container (the stale half-column)', () => {
            const view = mockView(411, 308);

            columnizePatcher.recolumnizeActiveIfStale(view, 1, false);

            expect(view.renderer.render).toHaveBeenCalledTimes(1);
        });

        it('[equivalence-partitioning]: does NOT render when '
            + 'the stride already matches the container (clean section — '
            + 'idempotent, no wasted relayout)', () => {
            const view = mockView(411, 411);

            columnizePatcher.recolumnizeActiveIfStale(view, 2, false);

            expect(view.renderer.render).not.toHaveBeenCalled();
        });

        it('[mutation-sensitivity]: section-change check — a '
            + 'stale section is corrected at most once; a same-section call '
            + "(page turn, or the corrective render()'s own relocate) does "
            + 'not re-fire, so no render loop', () => {
            const view = mockView(411, 308);

            columnizePatcher.recolumnizeActiveIfStale(view, 3, false);
            columnizePatcher.recolumnizeActiveIfStale(view, 3, false);
            columnizePatcher.recolumnizeActiveIfStale(view, 3, false);

            expect(view.renderer.render).toHaveBeenCalledTimes(1);
        });

        it('[state-transition]: a later different section is '
            + 're-checked (the check is per-change, not one-shot for the '
            + 'whole session)', () => {
            const view = mockView(411, 308);
            columnizePatcher.recolumnizeActiveIfStale(view, 4, false);
            expect(view.renderer.render).toHaveBeenCalledTimes(1);

            // A different section, also stale → checked again and corrected.
            view.renderer.getContents.mockReturnValue([new StrideContent(5, buildContentDoc(308))]);
            columnizePatcher.recolumnizeActiveIfStale(view, 5, false);

            expect(view.renderer.render).toHaveBeenCalledTimes(2);
        });

        it('[equivalence-partitioning]: vertical-rl compares '
            + 'the HEIGHT stride, not width — a section whose width matches '
            + 'but whose height is stale still forces render() (the axis '
            + 'the horizontal cases never exercise, since '
            + '_isVerticalRl is false there)', () => {
            // Matches container on width — would NOT fire on the horizontal axis; stale on the vertical-rl axis.
            const view = new StaleRendererView(new StaleRenderer(411, [new StrideContent(6, new StrideDocument(new StrideStyle('411px', '308px')))]));

            columnizePatcher.recolumnizeActiveIfStale(view, 6, true);

            expect(view.renderer.render).toHaveBeenCalledTimes(1);
        });

        it('[FMEA / boundary-value]: an undefined '
            + 'sectionCurrent never renders — there is no section to check '
            + 'on, regardless of stride mismatch (the `detail.section?.current` '
            + 'call site can genuinely pass undefined)', () => {
            const view = mockView(411, 308);

            columnizePatcher.recolumnizeActiveIfStale(view, undefined, false);

            expect(view.renderer.render).not.toHaveBeenCalled();
        });
    });

    describe('recolumnizeActiveIfStale: a section document with no window', () => {
        it('measures nothing and renders nothing, without throwing', () => {
            const detached = { documentElement: new StrideRoot(), defaultView: null };
            const renderer = new StaleRenderer(411, []);
            renderer.getContents.mockReturnValue([{ index: 7, doc: detached }]);
            const view = new StaleRendererView(renderer);

            expect(() => columnizePatcher.recolumnizeActiveIfStale(view, 7, false)).not.toThrow();

            expect(renderer.render).not.toHaveBeenCalled();
        });
    });

    // ── forcePromotionRecolumnize — (a) swap-promotion force re-columnize ──

    describe('forcePromotionRecolumnize', () => {
        it('[decision-table]: renderer present → render() '
            + 'called, no synthetic relocate dispatched', () => {
            const render = jest.fn();
            const view = new PromotedView(new RenderOnlyRenderer(render), { fraction: 0.5 });
            const { dispatchEvent } = view;

            columnizePatcher.forcePromotionRecolumnize(view);

            expect(render).toHaveBeenCalledTimes(1);
            expect(dispatchEvent).not.toHaveBeenCalled();
        });

        it('[decision-table]: renderer absent + lastLocation '
            + 'set → dispatches a synthetic `relocate` CustomEvent carrying '
            + 'lastLocation as its detail (the defensive no-renderer '
            + 'fallback)', () => {
            const lastLocation = { fraction: 0.75 };
            const view = new PromotedView(null, lastLocation);
            const { dispatchEvent } = view;

            columnizePatcher.forcePromotionRecolumnize(view);

            expect(dispatchEvent).toHaveBeenCalledTimes(1);
            const event = dispatchEvent.mock.calls[0][0] as CustomEvent;
            expect(event).toBeInstanceOf(CustomEvent);
            expect(event.type).toBe('relocate');
            expect(event.detail).toBe(lastLocation);
        });

        it('[decision-table / FMEA]: renderer absent + '
            + 'lastLocation absent → neither render() nor a synthetic '
            + 'relocate fires (defensive no-op, never throws) — completes '
            + 'the 2-condition decision table; a mutation that widened the '
            + '`else if` to a bare `else` would dispatch a relocate with an '
            + 'undefined detail here', () => {
            const view = new PromotedView(null, null);
            const { dispatchEvent } = view;

            expect(
                () => columnizePatcher.forcePromotionRecolumnize(view),
            ).not.toThrow();
            expect(dispatchEvent).not.toHaveBeenCalled();
        });
    });

    // ── handleNullBodySkip / handleRealRender — (b) deferred relayout replay ───────

    describe('handleNullBodySkip / handleRealRender (deferred relayout replay)', () => {
        // Controllable requestAnimationFrame: tests drain frames explicitly
        // so the bounded retry loop is deterministic (jsdom's rAF is a real
        // 16ms timer). Same fake-timer/rAF-stub approach as
        // `FoliatePatchDataSource.test.ts` used before this suite moved here.
        let rafQueue: FrameRequestCallback[] = [];
        function flushFrames(n: number): void {
            for (let i = 0; i < n; i += 1) {
                const batch = rafQueue;
                rafQueue = [];
                for (const cb of batch) {
                    cb(0);
                }
            }
        }

        let rafSpy: jest.SpyInstance;

        beforeEach(() => {
            rafQueue = [];
            rafSpy = jest
                .spyOn(window, 'requestAnimationFrame')
                .mockImplementation((cb: FrameRequestCallback): number => {
                    rafQueue.push(cb);
                    return rafQueue.length;
                });
        });

        afterEach(() => {
            rafSpy.mockRestore();
        });

        // A doc with a real <body>, and a doc whose body is null (the
        // preload mid-navigation window the gotcha #16 guard skips).
        function buildDocWithBody(): Document {
            return document.implementation.createHTMLDocument('');
        }
        function buildDocWithNullBody(): Document {
            const doc = document.implementation.createHTMLDocument('');
            doc.body.remove();
            return doc;
        }

        // Minimal stand-in for the `FoliateRelayoutablePaginator` shape — no
        // `<foliate-paginator>` custom element needed now that the deferral
        // logic is called directly instead of via `installPaginatorGuard`'s
        // patched `render`.
        class FakePaginator implements FoliateRelayoutablePaginator {
            public renderCalls = 0;
            public contents: FakeLoadedContent[] | undefined = [];

            getContents(): FakeLoadedContent[] | undefined {
                return this.contents;
            }

            render(): void {
                this.renderCalls += 1;
            }
        }

        it('[state-transition]: replays render() once the '
            + 'body exists (the skipped settle-width relayout is not '
            + 'lost)', () => {
            const p = new FakePaginator();
            p.contents = [new FakeLoadedContent(buildDocWithNullBody())];
            columnizePatcher.handleNullBodySkip(p);
            expect(p.renderCalls).toBe(0);

            // Body becomes ready (iframe finished loading), then a frame ticks.
            p.contents = [new FakeLoadedContent(buildDocWithBody())];
            flushFrames(1);

            expect(p.renderCalls).toBe(1);
        });

        it('[boundary-value]: the deferred loop is bounded — '
            + 'a body that never appears stops re-scheduling after ~1s of '
            + 'frames (no infinite spin)', () => {
            const p = new FakePaginator();
            p.contents = [new FakeLoadedContent(buildDocWithNullBody())];
            columnizePatcher.handleNullBodySkip(p);

            // Drain well past the frame cap; the loop must stop on its own.
            flushFrames(200);

            expect(p.renderCalls).toBe(0);
            expect(rafQueue).toHaveLength(0);
        });

        it('[FMEA]: a discarded slot (getContents empty) '
            + 'during the deferral stops cleanly — nothing to re-lay-out, '
            + 'no render()', () => {
            const p = new FakePaginator();
            p.contents = [new FakeLoadedContent(buildDocWithNullBody())];
            columnizePatcher.handleNullBodySkip(p);

            // Slot torn down mid-defer: view destroyed → getContents empty.
            p.contents = [];
            flushFrames(5);

            expect(p.renderCalls).toBe(0);
            expect(rafQueue).toHaveLength(0);
        });

        it('[mutation-sensitivity]: repeated null-body skips '
            + 'schedule only ONE loop per paginator (WeakSet dedupe)', () => {
            const p = new FakePaginator();
            p.contents = [new FakeLoadedContent(buildDocWithNullBody())];

            columnizePatcher.handleNullBodySkip(p);
            columnizePatcher.handleNullBodySkip(p);
            columnizePatcher.handleNullBodySkip(p);

            // Three skips, one pending loop.
            expect(rafSpy).toHaveBeenCalledTimes(1);
        });

        it('[mutation-sensitivity]: handleRealRender cancels a '
            + 'pending deferred tick — a swap-forced re-columnize supersedes '
            + 'it, so the stale tick fires no redundant second render (no '
            + 'double relocate)', () => {
            const p = new FakePaginator();
            // A null-body resize schedules a deferred retry.
            p.contents = [new FakeLoadedContent(buildDocWithNullBody())];
            columnizePatcher.handleNullBodySkip(p);
            expect(rafSpy).toHaveBeenCalledTimes(1);

            // Body becomes ready AND a real render lands first (mirrors
            // FoliatePatchDataSource' patched `render`, which calls handleRealRender
            // BEFORE invoking the real paginator render) — it re-lays-out
            // and clears the pending retry.
            p.contents = [new FakeLoadedContent(buildDocWithBody())];
            columnizePatcher.handleRealRender(p);
            p.render();
            expect(p.renderCalls).toBe(1);

            // The still-pending tick now fires — it must NOT render a
            // second time.
            flushFrames(1);
            expect(p.renderCalls).toBe(1);
        });

        it('[FMEA]: handleRealRender on a paginator with no '
            + 'pending deferral is a safe no-op (never throws) — the common '
            + 'case, since every ordinary render() with a body present '
            + 'calls it', () => {
            const p = new FakePaginator();

            expect(() => columnizePatcher.handleRealRender(p)).not.toThrow();
        });

        it('a loop that ended because the slot was discarded lets a later skip '
            + 'of the same paginator start a new loop', () => {
            const p = new FakePaginator();
            p.contents = [new FakeLoadedContent(buildDocWithNullBody())];
            columnizePatcher.handleNullBodySkip(p);
            p.contents = [];
            flushFrames(1);
            rafSpy.mockClear();

            p.contents = [new FakeLoadedContent(buildDocWithNullBody())];
            columnizePatcher.handleNullBodySkip(p);

            expect(rafSpy).toHaveBeenCalledTimes(1);
        });

        it('a loop that replayed the relayout lets a later skip of the same '
            + 'paginator start a new loop', () => {
            const p = new FakePaginator();
            p.contents = [new FakeLoadedContent(buildDocWithNullBody())];
            columnizePatcher.handleNullBodySkip(p);
            p.contents = [new FakeLoadedContent(buildDocWithBody())];
            flushFrames(1);
            expect(p.renderCalls).toBe(1);
            rafSpy.mockClear();

            p.contents = [new FakeLoadedContent(buildDocWithNullBody())];
            columnizePatcher.handleNullBodySkip(p);

            expect(rafSpy).toHaveBeenCalledTimes(1);
        });

        it('a loop that gave up at the frame cap lets a later skip of the same '
            + 'paginator start a new loop', () => {
            const p = new FakePaginator();
            p.contents = [new FakeLoadedContent(buildDocWithNullBody())];
            columnizePatcher.handleNullBodySkip(p);
            flushFrames(200);
            expect(rafQueue).toHaveLength(0);
            rafSpy.mockClear();

            columnizePatcher.handleNullBodySkip(p);

            expect(rafSpy).toHaveBeenCalledTimes(1);
        });
    });
});
