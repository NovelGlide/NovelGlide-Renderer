import type { Paginator } from '@foliate/paginator.js';
import type { View } from '@foliate/view.js';

/**
 * Gotcha #23 patch — the reader "half-column" fix, isolated into this module so
 * it can be lifted out wholesale once foliate fixes the underlying width-settle
 * columnize. Keeping it here, rather than smeared across
 * FoliateReaderRepositoryImpl and FoliatePreloadDataSource, makes that future
 * removal a delete, not an archaeology dig.
 *
 * ── THE BUG (full write-up: docs/gotchas.md #23 + the #24 correction) ──
 * A section that columnizes while foliate's `#container` is at a transient
 * pre-settle width bakes in that narrow column-width. When the container later
 * settles / the slot is promoted to active WITHOUT a re-columnize, the content
 * stride (narrow) no longer matches the page-turn size (`renderer.size`, which IS
 * the now-wide `#container` width — `paginator.js` `get size()`), so every page
 * drifts ~half a column and never self-corrects.
 *
 * ── TWO trigger points feed this module (grep `[gotcha-23]` for the seams) ──
 *   (a) swap-promotion   → forcePromotionRecolumnize()     (FoliatePreloadDataSource)
 *   (c) universal net    → recolumnizeActiveIfStale()
 *                          (FoliateReaderRepositoryImpl._onRelocate)
 * (c) alone catches every arrival path (swap / narration / goTo / TOC jump); (a)
 * narrows the stale window proactively on the preload-swap path. The third, (b),
 * replays a re-layout skipped while a section was still loading; it lives in
 * our foliate fork's `Paginator.render()` (gotcha #16).
 *
 * ── TO REMOVE (when foliate fixes width-settle columnize) ──
 *   (delete this file LAST — step 2 reads the fallback from a method still in it.)
 *   0. Move `recolumnizeIfResized` and its tests to a data source of their own,
 *      registered in `app/AppContainer.ts`, and have FoliateReaderRepositoryImpl
 *      ask that one: it is gotcha #54's, a page turn's, and has to stay.
 *   1. FoliateReaderRepositoryImpl._onRelocate — delete the `[gotcha-23]` recolumnizeActiveIfStale
 * line.
 *   2. FoliatePreloadDataSource._dispatchSyntheticActiveEvents — replace the `[gotcha-23]`
 *      forcePromotionRecolumnize call with the original setState fallback (the
 *      `else if (view.lastLocation)` synthetic-relocate branch of that method below).
 *   3. In each of the two files above, also delete its now-unused
 *      `import type { FoliateStaleColumnizeDataSource } from ...` line and its
 *      `_foliateStaleColumnizeDataSource` constructor parameter. In
 *      `app/AppContainer.ts` delete the `foliateStaleColumnizeDataSource`
 *      registration and its `AppCradle` member.
 *   4. Tests: delete
 *      `test/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource.test.ts` and revert the
 *      swap-render assertions in
 *      `test/core/foliate/data/data_sources/FoliatePreloadDataSource.test.ts`.
 *   5. Delete this file.
 */
export class FoliateStaleColumnizeDataSource {
    /** (c) Section index the backstop last re-columnized — doubles as its loop guard. */
    private _lastRecolumnizeSection: number = -1;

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
        // The reentrant setState is benign:
        // render()'s own relocate re-enters `_onRelocate` synchronously; the
        // section check blocks recursion, page fields converge (call #2
        // completes first), the reading-aid redraw is idempotent-per-page, and
        // the host's persist is last-wins on an unchanged CFI (the fraction
        // self-heals next turn).
        this.recolumnizeIfStale(view.renderer, isVerticalRl);
    }

    /**
     * Re-columnizes the section [renderer] holds when it was laid out for
     * another width than its container has now, whatever section it is: asked
     * before a page of an off-screen view is shown.
     */
    recolumnizeIfStale(renderer: Paginator, isVerticalRl: boolean): void {
        // The >2px tolerance sits well below the smallest observed stale gap
        // (tens–hundreds px — the settle bug is proportional, ~25% narrow) and
        // above the sub-px slack of reading back the inline
        // `documentElement.style` width foliate's own `expand()` just wrote.
        // Geometry that can't be measured is NaN, which is never past it.
        const stride = this._measureStride(renderer, isVerticalRl);
        if (Math.abs(stride - renderer.size) > 2) {
            renderer.render();
        }
    }

    /**
     * Re-columnizes the section [renderer] holds when its container has had
     * another width or height since the section was laid out, and tells whether
     * it did: asked before a page turn, which measures the old layout with the
     * new page size when it comes between a rotation and foliate's own
     * re-layout (gotcha #54, not #23: it stays when the rest of this file goes).
     *
     * A container that was 0 wide or high and is back at its size has lost its
     * scroll offset, and stands on the virtual page 0 before the section.
     */
    recolumnizeIfResized(renderer: Paginator): boolean {
        const container = renderer.shadowRoot?.getElementById('container');
        const root = renderer.getContents()[0]?.doc?.documentElement;
        if (!container || !root) {
            return false;
        }
        // foliate's `columnize()` and `expand()` write both on the root.
        const { width, height } = container.getBoundingClientRect();
        const isStale = renderer.page < 1
            || Math.abs(parseFloat(root.style.width) - width) > 2
            || Math.abs(parseFloat(root.style.height) - height) > 2;
        if (isStale) {
            // The first layout measures the text before it writes the page's
            // length on the root, so its page count is that of the old size.
            renderer.render();
            renderer.render();
        }
        return isStale;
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
}
