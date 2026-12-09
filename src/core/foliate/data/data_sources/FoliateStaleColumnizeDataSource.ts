import type { Paginator } from '@foliate/paginator.js';
import type { View } from '@foliate/view.js';
import { FoliateRelayoutablePaginator } from '../../types/FoliateRelayoutablePaginator';

/**
 * Gotcha #23 patch — the reader "half-column" fix, isolated into this module and the type it uses
 * (`foliate/types/FoliateRelayoutablePaginator.d.ts`), so it can be lifted out wholesale
 * once foliate-js fixes the underlying width-settle columnize upstream. foliate-js is a
 * git submodule (un-forkable), so the fix must live in our patch layer; keeping it
 * here — rather than smeared across FoliateReaderRepositoryImpl / FoliatePreloadDataSource /
 * FoliatePatchDataSource — makes that future removal a delete, not an archaeology dig.
 *
 * ── THE BUG (full write-up: CLAUDE.md gotcha #23 + the #24 correction) ──
 * A section that columnizes while foliate's `#container` is at a transient
 * pre-settle width bakes in that narrow column-width. When the container later
 * settles / the slot is promoted to active WITHOUT a re-columnize, the content
 * stride (narrow) no longer matches the page-turn size (`renderer.size`, which IS
 * the now-wide `#container` width — `paginator.js` `get size()`), so every page
 * drifts ~half a column and never self-corrects.
 *
 * ── THREE trigger points feed this module (grep `[gotcha-23]` for the seams) ──
 *   (a) swap-promotion   → forcePromotionRecolumnize()     (FoliatePreloadDataSource)
 *   (b) deferred replay  → handleNullBodySkip()/handleRealRender()  (FoliatePatchDataSource guard)
 *   (c) universal net    → recolumnizeActiveIfStale()
 * (FoliateReaderRepositoryImpl._onRelocate)
 * (c) alone catches every arrival path (swap / narration / goTo / TOC jump); (a)
 * and (b) narrow the stale window proactively on the preload-swap path.
 *
 * ── TO REMOVE (when foliate fixes width-settle columnize upstream) ──
 *   (delete this file LAST — step 2 reads the fallback from a method still in it.)
 *   1. FoliateReaderRepositoryImpl._onRelocate — delete the `[gotcha-23]` recolumnizeActiveIfStale
 * line.
 *   2. FoliatePreloadDataSource._dispatchSyntheticActiveEvents — replace the `[gotcha-23]`
 *      forcePromotionRecolumnize call with the original setState fallback (the
 *      `else if (view.lastLocation)` synthetic-relocate branch of that method below).
 *   3. FoliatePatchDataSource.installPaginatorGuard — delete the two `[gotcha-23]` marker
 *      comments, each with the call under it (`handleNullBodySkip` in the null-body
 *      branch, `handleRealRender` after it). The gotcha #16 null-body `return` STAYS —
 *      it is a separate crash guard, NOT part of this patch.
 *   4. In each of the three files above, also delete its now-unused
 *      `import type { FoliateStaleColumnizeDataSource } from ...` line and its
 *      `_foliateStaleColumnizeDataSource` constructor parameter. In
 *      `app/AppContainer.ts` delete the `foliateStaleColumnizeDataSource`
 *      registration and its `AppCradle` member.
 *   5. Tests: delete
 *      `test/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource.test.ts`; drop the
 *      `FoliateStaleColumnizeDataSource` references in
 *      `test/core/foliate/data/data_sources/FoliatePatchDataSource.test.ts` and revert the
 *      swap-render assertions in
 *      `test/core/foliate/data/data_sources/FoliatePreloadDataSource.test.ts`.
 *   6. Delete `foliate/types/FoliateRelayoutablePaginator.d.ts`.
 *   7. Delete this file.
 */
export class FoliateStaleColumnizeDataSource {
    /** (c) Section index the backstop last re-columnized — doubles as its loop guard. */
    private _lastRecolumnizeSection: number = -1;

    /**
     * (b) Paginators with a pending deferred re-layout. Deduped so a burst of
     * null-body-skipped `render()`s schedules at most one retry loop per paginator.
     * `WeakSet` so a torn-down slot's element stays GC-eligible.
     */
    private readonly _deferredRelayout = new WeakSet<FoliateRelayoutablePaginator>();

    /**
     * (c) Universal net — re-columnize the active section when it was laid out for a
     * narrower width than the current container. A section columnized at a transient
     * narrow width — a chapter whose preload columnized during the WebView
     * width-settle, then reached the active view via a path that fires no
     * `ResizeObserver` (a narration chapter jump / `goTo`, both of which navigate in
     * place rather than through the coordinator swap) — keeps a page-turn stride <
     * container and never self-corrects, so every page drifts ~half a column.
     *
     * Runs only on a SECTION change: the corrective `render()`'s own relocate stays in
     * the same section and is skipped, so this can never re-enter a render loop (a
     * mismatch that `render()` cannot resolve — e.g. a spread-mode edge — would
     * otherwise recurse). A same-section width change (the settle, or an iPad /
     * rotation resize) stays the paginator `ResizeObserver`'s job, not this.
     */
    recolumnizeActiveIfStale(
        view: View,
        sectionCurrent: number | undefined,
        isVerticalRl: boolean,
    ): void {
        // Section-change check (also the loop guard, see above).
        if (
            sectionCurrent === undefined
            || sectionCurrent === this._lastRecolumnizeSection
        ) {
            return;
        }
        this._lastRecolumnizeSection = sectionCurrent;

        // Compare the section's laid-out stride (width horizontally, height in
        // vertical-rl) against the live container width on the same axis.
        const { renderer } = view;
        const stride = this._measureStride(renderer, isVerticalRl);
        const container = renderer.size;
        // Bail on unmeasurable geometry rather than comparing against NaN.
        if (!Number.isFinite(stride) || !Number.isFinite(container)) {
            return;
        }

        // Re-columnize only on a real mismatch. The >2px tolerance sits well below
        // the smallest observed stale gap (tens–hundreds px — the settle bug is
        // proportional, ~25% narrow) and above the sub-px slack of reading back the
        // inline `documentElement.style` width foliate's own `expand()` just wrote.
        // The reentrant setState is benign:
        // render()'s own relocate re-enters `_onRelocate` synchronously; the
        // section check blocks recursion, page fields converge (call #2
        // completes first), the reading-aid redraw is idempotent-per-page, and
        // the host's persist is last-wins on an unchanged CFI (the fraction
        // self-heals next turn).
        if (Math.abs(stride - container) > 2) {
            renderer.render();
        }
    }

    /**
     * The section's laid-out stride; NaN when its geometry isn't measurable yet
     * (doc / view not ready).
     */
    private _measureStride(renderer: Paginator, isVerticalRl: boolean): number {
        const doc = renderer.getContents()[0]?.doc;
        const style = doc?.defaultView?.getComputedStyle(doc.documentElement);
        if (!style) {
            return Number.NaN;
        }
        return parseFloat(isVerticalRl ? style.height : style.width);
    }

    /**
     * (a) Swap-promotion — force a re-columnize at the now-active container width.
     * A slot columnized in a hidden preload while the WebView width was still
     * settling keeps that transient narrow column-width; promotion to active is a
     * CSS transform (the `data-slot` flip), which changes no layout size and so
     * fires NO `ResizeObserver` — nothing else would re-lay-it-out. `render()`
     * re-scrolls to the preload boundary anchor and always dispatches its own
     * `relocate` (even when the scroll offset is unchanged), so that relocate is
     * the authoritative setState and REPLACES the old synthetic relocate — no
     * double relocate. The synthetic relocate survives only as a no-renderer
     * fallback.
     */
    forcePromotionRecolumnize(view: View): void {
        if (view.renderer) {
            view.renderer.render();
        } else if (view.lastLocation) {
            // Defensive: a Ready slot always has a renderer, but if one is somehow
            // absent, fall back to the synthetic relocate so setState still fires.
            view.dispatchEvent(new CustomEvent('relocate', {
                detail: view.lastLocation,
            }));
        }
    }

    /**
     * (b) The gotcha #16 null-body guard just skipped a `render()`; replay it once
     * the section body exists so a re-layout skipped during a preload's load window
     * is replayed at the settled width instead of being lost. "The next resize /
     * load re-runs it" holds for the active view but NOT for a preload slot
     * promoted by a `data-slot` transform (which fires no ResizeObserver). Bounded
     * to ~1s of animation frames so a slot whose iframe never loads (discarded /
     * failed) cannot spin forever; one pending loop per paginator.
     */
    handleNullBodySkip(paginator: FoliateRelayoutablePaginator): void {
        // Dedup: at most one pending retry loop per paginator.
        if (this._deferredRelayout.has(paginator)) {
            return;
        }

        // Register + bound the retry to ~1s of frames.
        this._deferredRelayout.add(paginator);
        let framesLeft = 60;

        // Poll each frame: replay once the body exists, else give up at the cap.
        const deferredRelayout = this._deferredRelayout;
        function onFrame(): void {
            const doc: Document | undefined = paginator.getContents()[0]?.doc;
            if (doc === undefined) {
                // Slot discarded / view torn down — nothing to re-lay-out.
                deferredRelayout.delete(paginator);
                return;
            }
            if (doc.body !== null) {
                // A real render (e.g. a swap-forced re-columnize) may have cleared
                // us first — that render already relaid-out, so skip this retry to
                // avoid a redundant second render / relocate.
                if (!deferredRelayout.has(paginator)) {
                    return;
                }

                // Body ready — replay the skipped relayout (the guard passes now).
                deferredRelayout.delete(paginator);
                paginator.render();
                return;
            }
            if (--framesLeft <= 0) {
                // Frame cap hit without a body — give up so the loop can't spin
                // forever on a slot whose iframe never loads. A live slot whose
                // iframe never produced a body is a real preload failure worth a
                // trace, matching FoliatePreloadDataSource's sibling give-up warns.
                console.warn('[StaleColumnize] deferred relayout gave up — section body never appeared');
                deferredRelayout.delete(paginator);
                return;
            }
            requestAnimationFrame(onFrame);
        }
        requestAnimationFrame(onFrame);
    }

    /**
     * (b) A real relayout ran (the guard let it through), so it supersedes any
     * deferred retry still pending for this paginator (e.g. a swap force-rendered
     * it before the retry's frame fired) — cancel it, else the stale `onFrame` would
     * fire a redundant second render / relocate.
     */
    handleRealRender(paginator: FoliateRelayoutablePaginator): void {
        this._deferredRelayout.delete(paginator);
    }
}
