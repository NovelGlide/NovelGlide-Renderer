import type { View, FoliateAnnotation } from '@foliate/view.js';
import type { HighlightDocumentRepository } from '../repositories/HighlightDocumentRepository';

import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { HighlightEntity } from '../entities/HighlightEntity';
import type { HighlightAnnotationListener } from '../repositories/HighlightAnnotationListener';
import type { HighlightHostRepository } from '../repositories/HighlightHostRepository';
import type { LookupService } from '../../../lookup/domain/services/LookupService';

/**
 * Manages user highlights using foliate-js's built-in annotation system.
 *
 * Foliate handles:
 * - Overlay rendering via `addAnnotation` / `draw-annotation` event
 * - Chapter load/unload via `create-overlay` event
 * - Hit testing via `show-annotation` event (built-in click listener)
 *
 * This service handles:
 * - Storing highlight data and mapping to foliate annotations
 * - Text selection detection (selectionchange)
 * - Communication with Flutter
 */
export class HighlightService implements HighlightAnnotationListener {
    /**
     * All highlights keyed by their CFI value (used as foliate annotation key).
     */
    private _highlights: Map<string, HighlightEntity> = new Map();

    /**
     * Maps CFI values back to highlight ids for the show-annotation handler.
     */
    private _cfiToId: Map<string, string> = new Map();

    /**
     * Debounce timer for selectionchange events.
     */
    private _selectionChangeTimer: number | null = null;

    /**
     * Whether a non-collapsed selection was previously reported to Flutter.
     * Used to only send dismissal when transitioning from selected → collapsed.
     */
    private _hasActiveSelection: boolean = false;

    /**
     * Whether the page shows a selection, reported to Flutter or not.
     */
    private _isSelectionShown: boolean = false;

    /** Changes to the page's selection or highlights that are not painted yet. */
    private _unpaintedChangeCount: number = 0;

    /**
     * Views that have already had highlight listeners attached.
     * Tracked so `attachToView` is idempotent — re-attach on swap (or
     * subsequent loads on the same view) does not stack duplicate
     * listeners. WeakSet so disposed slots' views are GC'd cleanly.
     */
    private _attachedViews: WeakSet<View> = new WeakSet();

    constructor(
        private readonly _highlightDocumentRepository: HighlightDocumentRepository,
        private readonly _highlightHostRepository: HighlightHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _lookupService: LookupService,
    ) {
        this._highlightHostRepository.listenLoadHighlights(this._replaceHighlights.bind(this));
        this._highlightHostRepository.listenAddHighlight(this._addHighlight.bind(this));
        this._highlightHostRepository.listenRemoveHighlight(this._removeHighlight.bind(this));
        this._highlightHostRepository.listenUpdateHighlight(this._updateHighlight.bind(this));
        this._highlightHostRepository.listenClearSelection(this._clearSelection.bind(this));
    }

    /**
     * Register foliate event listeners on the view, then sync the
     * current section's highlights into the view.
     *
     * Active-only: `ReaderActiveSectionLoadedService.onActiveSectionLoaded` calls
     * this for the active view (after the active-view filter), so prev / next preload slots do
     * not get listeners and their off-screen `create-overlay` events
     * do not draw overlays into hidden iframes.
     *
     * Idempotent: a view that has already been attached skips the
     * listener step. The initial-sync still runs on every call so a
     * re-attach (post-swap to a previously-active view) re-applies the
     * current highlight set against the section the view has loaded.
     */
    attachToView(view: View): void {
        if (!this._attachedViews.has(view)) {
            this._attachedViews.add(view);
            console.log('[Highlight] attachToView');
            this._highlightDocumentRepository.listenAnnotations(view, this);
        }
        // Initial sync: cover the swap-in case where `create-overlay`
        // already fired for this section during preload (with no
        // listener to catch it). Without this, highlights would be
        // missing on the freshly-swapped-in view until something else
        // forced a section reload.
        // One section in a reflowed view; a fixed-layout spread holds two.
        for (const { index } of view.renderer.getContents()) {
            this._restoreSection(view, index);
        }
    }

    /**
     * Attach selection change listener to the loaded document.
     */
    attachSelectionListener(doc: Document): void {
        console.log('[Highlight] attachSelectionListener');
        this._highlightDocumentRepository
            .listenSelectionChanges(doc, () => this._handleSelectionChange(doc));
    }

    /** Re-add all highlights when a section loads. */
    onSectionOverlayCreated(view: View, index: number): void {
        this._restoreSection(view, index);
    }

    /**
     * Re-add all highlights whose CFI resolves to the given section
     * index on the given view. Shared by `onSectionOverlayCreated` (real
     * foliate event) and `attachToView` (initial sync on swap-in).
     */
    private _restoreSection(view: View, index: number): void {
        let count = 0;
        for (const data of this._highlights.values()) {
            const resolved = view.resolveNavigation(data.cfi);
            if (resolved?.index === index) {
                view.addAnnotation(this._buildAnnotation(data))
                    .catch((error: unknown) => console.error(error));
                count += 1;
            }
        }
        console.log(`[Highlight] restored ${count}/${this._highlights.size} highlights for index=${index}`);
    }

    findHighlightToDraw(value: string): HighlightEntity | null {
        return this._highlights.get(value) ?? null;
    }

    /** Notify Flutter when user taps an existing highlight. */
    onAnnotationTapped(value: string): void {
        const id = this._cfiToId.get(value);
        console.log(`[Highlight] show-annotation value=${value} id=${id ?? 'NOT_FOUND'}`);
        if (id) {
            this._highlightHostRepository.sendHighlightTapped(id);
        }
    }

    /**
     * Tells Flutter of a new selection at once: the finger that made it may
     * already be dragging its end, and Flutter must not take that for a page
     * turn. Every later change, the end of the selection included, is debounced.
     *
     * A lookup wins over a selection. The platform makes a long press's selection
     * some time after it decides on it, so one can still arrive once the lifted
     * finger has started a lookup. It is taken away and Flutter never hears of it.
     */
    private _handleSelectionChange(doc: Document): void {
        const wasSelectionShown = this._isSelectionShown;
        this._isSelectionShown = this._highlightDocumentRepository.readSelection(doc) !== null;
        if (wasSelectionShown && !this._isSelectionShown) {
            this._tellPageMarksRepainted([]);
        }
        if (this._lookupService.isLookingUp && this._isSelectionShown) {
            this._highlightDocumentRepository.clearSelection(doc);
            return;
        }
        if (!this._hasActiveSelection) {
            this._handleSelectionEnd(doc);
            return;
        }
        this._debounceSelectionEnd(doc);
    }

    /** Debounced selection change handler. */
    private _debounceSelectionEnd(doc: Document): void {
        if (this._selectionChangeTimer !== null) {
            clearTimeout(this._selectionChangeTimer);
        }
        this._selectionChangeTimer = window.setTimeout(() => {
            this._selectionChangeTimer = null;
            this._handleSelectionEnd(doc);
        }, 300);
    }

    /** Replace all managed highlights with [highlights]. */
    private _replaceHighlights(highlights: readonly HighlightEntity[]): void {
        const { view } = this._foliateReaderRepository;
        console.log(`[Highlight] loadHighlights count=${highlights.length}`);

        // Remove existing annotations from foliate.
        const drawings: Promise<unknown>[] = [];
        for (const existing of this._highlights.values()) {
            drawings.push(view.deleteAnnotation(this._buildAnnotation(existing)));
        }
        this._highlights.clear();
        this._cfiToId.clear();

        // Add new highlights.
        for (const highlight of highlights) {
            this._highlights.set(highlight.cfi, highlight);
            this._cfiToId.set(highlight.cfi, highlight.id);
            drawings.push(view.addAnnotation(this._buildAnnotation(highlight)));
        }
        this._tellPageMarksRepainted(drawings);
    }

    /** Add a single highlight. */
    private _addHighlight(data: HighlightEntity): void {
        const { view } = this._foliateReaderRepository;
        console.log(`[Highlight] addHighlight id=${data.id} cfi=${data.cfi}`);
        this._highlights.set(data.cfi, data);
        this._cfiToId.set(data.cfi, data.id);
        this._tellPageMarksRepainted([view.addAnnotation(this._buildAnnotation(data))]);

        // Clear the native text selection so the handles disappear
        // once the highlight overlay is drawn. Reset the flag so the
        // subsequent selectionchange → collapsed doesn't send a
        // spurious dismissal.
        this._hasActiveSelection = false;
        for (const { doc } of view.renderer.getContents()) {
            if (doc) {
                this._highlightDocumentRepository.clearSelection(doc);
            }
        }
    }

    /**
     * Clear the native text selection so handles and toolbar disappear.
     */
    private _clearSelection(): void {
        this._hasActiveSelection = false;
        const { view } = this._foliateReaderRepository;
        for (const { doc } of view.renderer.getContents()) {
            if (doc) {
                this._highlightDocumentRepository.clearSelection(doc);
            }
        }
    }

    /** Remove a highlight by id. */
    private _removeHighlight(id: string): void {
        const { view } = this._foliateReaderRepository;
        console.log(`[Highlight] removeHighlight id=${id}`);
        for (const [cfi, highlight] of this._highlights) {
            if (highlight.id === id) {
                this._tellPageMarksRepainted([
                    view.deleteAnnotation(this._buildAnnotation(highlight)),
                ]);
                this._highlights.delete(cfi);
                this._cfiToId.delete(cfi);
                break;
            }
        }
    }

    /** Update an existing highlight's style or color. */
    private _updateHighlight(highlight: HighlightEntity): void {
        this._removeHighlight(highlight.id);
        this._addHighlight(highlight);
    }

    /**
     * Convert highlight data to a foliate annotation object.
     */
    private _buildAnnotation(data: HighlightEntity): FoliateAnnotation {
        return {
            value: data.cfi,
            color: data.color,
            style: data.style,
        };
    }

    /**
     * Tells Flutter the page's selection or highlights changed, once
     * [drawings] are done and painted: it keeps a picture of the page for the
     * page-turn animation, which would go on showing the old ones. Changes
     * made together are told of once, when the last is painted, so no picture
     * is taken between them. A drawing that fails is reported, and the others
     * are still told of.
     */
    private _tellPageMarksRepainted(drawings: readonly Promise<unknown>[]): void {
        this._unpaintedChangeCount++;
        const reportedDrawings = drawings
            .map((drawing) => drawing.catch((error: unknown) => console.error(error)));
        Promise.all(reportedDrawings)
            .then(() => this._foliateReaderRepository.waitForPaintCommitAsync())
            .catch((error: unknown) => console.error(error))
            .then(() => this._finishUnpaintedChange())
            .catch((error: unknown) => console.error(error));
    }

    /** Tells Flutter of the changes once none is left to paint. */
    private _finishUnpaintedChange(): void {
        this._unpaintedChangeCount--;
        if (this._unpaintedChangeCount === 0) {
            this._highlightHostRepository.sendPageMarksRepainted();
        }
    }

    /** Tell Flutter the selection it was shown is gone; nothing when none was active. */
    private _dismissActiveSelection(): void {
        if (this._hasActiveSelection) {
            this._hasActiveSelection = false;
            console.log('[Highlight] selection dismissed (was active)');
            this._highlightHostRepository.sendSelectionDismissed();
        }
    }

    /**
     * Read the current text selection and notify Flutter of it, or of its end.
     */
    private _handleSelectionEnd(doc: Document): void {
        const selection = this._highlightDocumentRepository.readSelection(doc);
        if (selection === null) {
            this._dismissActiveSelection();
            return;
        }
        const { text } = selection;
        if (!text) return;

        const { view } = this._foliateReaderRepository;

        // Find which section index this document belongs to.
        const contents = view.renderer.getContents();
        const content = contents.find((c) => c.doc === doc);
        if (!content) {
            console.log('[Highlight] selection: doc not found in contents');
            return;
        }

        const startCfi = view.getCFI(content.index, selection.start);
        const endCfi = view.getCFI(content.index, selection.end);

        if (!startCfi || !endCfi) {
            console.log('[Highlight] selection: getCFI returned null');
            return;
        }

        this._hasActiveSelection = true;
        console.log(`[Highlight] onTextSelected text="${text.substring(0, 30)}" startCfi=${startCfi}`);
        this._highlightHostRepository.sendTextSelected(startCfi, endCfi, text);
    }
}
