/**
 * Gotcha #23 "half-column" patch — `FoliateStaleColumnizeDataSource` unit coverage.
 *
 * What it pins:
 *  - `recolumnizeActiveIfStale` takes `(view, sectionCurrent, isVerticalRl)`
 *    explicitly.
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
 * branch), mutation sensitivity (section-change check), FMEA-lite (undefined
 * section, no-op collaborator calls that must never throw).
 */
import { FoliateStaleColumnizeDataSource } from '@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';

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

    describe('recolumnizeIfStale: whatever section the view holds, each time it is asked', () => {
        function buildRenderer(size: number, stride: StrideStyle): StaleRenderer {
            return new StaleRenderer(size, [new StrideContent(1, new StrideDocument(stride))]);
        }

        it.each([
            ['narrower by 3 px', 411, 408, 2],
            ['wider by 3 px', 411, 414, 2],
            ['narrower by 2 px, within the tolerance', 411, 409, 0],
            ['wider by 2 px, within the tolerance', 411, 413, 0],
        ])('a stride %s, asked twice, renders %#', (_name, size, stride, renders) => {
            const renderer = buildRenderer(size, new StrideStyle(`${stride}px`, '0px'));

            columnizePatcher.recolumnizeIfStale(renderer, false);
            columnizePatcher.recolumnizeIfStale(renderer, false);

            expect(renderer.render).toHaveBeenCalledTimes(renders);
        });

        it('vertical-rl compares the height', () => {
            const renderer = buildRenderer(411, new StrideStyle('411px', '308px'));

            columnizePatcher.recolumnizeIfStale(renderer, true);

            expect(renderer.render).toHaveBeenCalledTimes(1);
        });
    });

    describe('recolumnizeIfResized: the root as foliate laid it out against the container now', () => {
        /** A paginator whose container is 400 by 800, holding a section laid out for [width] by [height]. */
        function buildLaidOutRenderer(width: string, height: string): HTMLElement & { render: jest.Mock } {
            const host = document.createElement('div');
            const container = document.createElement('div');
            container.id = 'container';
            host.attachShadow({ mode: 'open' }).appendChild(container);
            jest.spyOn(container, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 800));
            const doc = document.implementation.createHTMLDocument();
            Object.assign(doc.documentElement.style, { width, height });
            return Object.assign(host, { page: 1, render: jest.fn(), getContents: () => [{ index: 0, doc }] });
        }

        it.each([
            ['the same size', '400px', '800px', 0],
            ['2 px off, within the tolerance', '402px', '798px', 0],
            ['3 px narrower', '397px', '800px', 1],
            ['3 px wider', '403px', '800px', 1],
            ['3 px lower', '400px', '797px', 1],
            ['3 px higher', '400px', '803px', 1],
            ['not laid out yet', '', '', 0],
        ])('a section laid out at %s', (_name, width, height, renders) => {
            const renderer = buildLaidOutRenderer(width, height);

            expect(columnizePatcher.recolumnizeIfResized(renderer as never)).toBe(renders === 1);

            expect(renderer.render).toHaveBeenCalledTimes(renders);
        });

        it.each([[0, 1], [1, 0]])('a section on page %i at the size of its container renders %i times', (at, renders) => {
            const renderer = Object.assign(buildLaidOutRenderer('400px', '800px'), { page: at });

            expect(columnizePatcher.recolumnizeIfResized(renderer as never)).toBe(renders === 1);

            expect(renderer.render).toHaveBeenCalledTimes(renders);
        });

        it.each([
            ['no section', []],
            ['a section with no document yet', [{ index: 0, doc: null }]],
        ])('leaves a paginator that holds %s alone', (_name, contents) => {
            const renderer = Object.assign(buildLaidOutRenderer('1px', '1px'), { getContents: () => contents });

            expect(columnizePatcher.recolumnizeIfResized(renderer as never)).toBe(false);

            expect(renderer.render).not.toHaveBeenCalled();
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
});
