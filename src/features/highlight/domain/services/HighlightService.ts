import { Overlayer, OverlayerDrawFn } from '@foliate/overlayer.js';
import { View, FoliateAnnotation } from '@foliate/view.js';

import { FoliateReaderRepositoryImpl } from '../../../../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import { HighlightDto } from '../../data/data_transfer_objects/HighlightDto';
import { HighlightIdDto } from '../../data/data_transfer_objects/HighlightIdDto';
import { HighlightListDto } from '../../data/data_transfer_objects/HighlightListDto';
import { HighlightTappedDto } from '../../data/data_transfer_objects/HighlightTappedDto';
import { HighlightTextSelectedDto } from '../../data/data_transfer_objects/HighlightTextSelectedDto';

/**
 * Maps highlight style names to Overlayer draw functions.
 */
const STYLE_MAP: Record<string, OverlayerDrawFn> = {
    highlight: Overlayer.highlight,
    underline: Overlayer.underline,
    squiggly: Overlayer.squiggly,
    strikethrough: Overlayer.strikethrough,
};

/** What the container hands a `HighlightService`. */
export interface HighlightServiceDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
    readonly foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
}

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
export class HighlightService {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;
    private readonly _foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;

    /**
     * All highlights keyed by their CFI value (used as foliate annotation key).
     */
    private _highlights: Map<string, HighlightDto> = new Map();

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
     * Views that have already had highlight listeners attached.
     * Tracked so `attachToView` is idempotent — re-attach on swap (or
     * subsequent loads on the same view) does not stack duplicate
     * listeners. WeakSet so disposed slots' views are GC'd cleanly.
     */
    private _attachedViews: WeakSet<View> = new WeakSet();

    constructor({ flutterChannelDataSource, foliateReaderRepositoryImpl }: HighlightServiceDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
        this._foliateReaderRepositoryImpl = foliateReaderRepositoryImpl;
        this._flutterChannelDataSource.register('loadHighlights', this._onLoadHighlights.bind(this));
        this._flutterChannelDataSource.register('addHighlight', this._onAddHighlight.bind(this));
        this._flutterChannelDataSource.register('removeHighlight', this._onRemoveHighlight.bind(this));
        this._flutterChannelDataSource.register('updateHighlight', this._onUpdateHighlight.bind(this));
        this._flutterChannelDataSource.register('clearSelection', this._clearSelection.bind(this));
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
            view.addEventListener('create-overlay', this._onCreateOverlay.bind(this, view));
            view.addEventListener('draw-annotation', this._onDrawAnnotation.bind(this, view));
            view.addEventListener('show-annotation', this._onShowAnnotation.bind(this));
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
        doc.addEventListener('selectionchange', this._onSelectionChange.bind(this, doc));
    }

    /** Re-add all highlights when a section loads. */
    private _onCreateOverlay(view: View, e: Event): void {
        const { index } = (e as CustomEvent).detail;
        this._restoreSection(view, index);
    }

    /**
     * Re-add all highlights whose CFI resolves to the given section
     * index on the given view. Shared by `_onCreateOverlay` (real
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

    /** Apply style + color when foliate asks to draw an annotation. */
    private _onDrawAnnotation(view: View, e: Event): void {
        const {
            draw, annotation, doc, range,
        } = (e as CustomEvent).detail;
        const data = this._highlights.get(annotation.value);
        if (!data) return;

        // Extend the range to the end CFI for multi-node selections.
        const endResolved = view.resolveNavigation(data.endCfi);
        if (endResolved && doc) {
            const resolveEndRange = endResolved.anchor as ((d: Document) => Range);
            const endRange = resolveEndRange(doc);
            range.setEnd(endRange.endContainer, endRange.endOffset);
        }

        const drawFn = STYLE_MAP[data.style] ?? Overlayer.highlight;
        draw(drawFn, { color: data.color });
    }

    /** Notify Flutter when user taps an existing highlight. */
    private _onShowAnnotation(e: Event): void {
        const { value } = (e as CustomEvent).detail;
        const id = this._cfiToId.get(value);
        console.log(`[Highlight] show-annotation value=${value} id=${id ?? 'NOT_FOUND'}`);
        if (id) {
            this._flutterChannelDataSource.send('onHighlightTapped', new HighlightTappedDto(id));
        }
    }

    /** Debounced selection change handler. */
    private _onSelectionChange(doc: Document): void {
        if (this._selectionChangeTimer !== null) {
            clearTimeout(this._selectionChangeTimer);
        }
        this._selectionChangeTimer = window.setTimeout(() => {
            this._selectionChangeTimer = null;
            this._handleSelectionEnd(doc);
        }, 300);
    }

    /**
     * Replace all managed highlights with the given list; a payload that is
     * no list of highlights leaves the held ones as they are.
     */
    private _onLoadHighlights(data: unknown): void {
        const list = HighlightListDto.parse(data);
        if (list === null) {
            return;
        }
        const { view } = this._foliateReaderRepositoryImpl;
        console.log(`[Highlight] loadHighlights count=${list.highlights.length}`);

        // Remove existing annotations from foliate.
        for (const existing of this._highlights.values()) {
            view.deleteAnnotation(this._buildAnnotation(existing))
                .catch((error: unknown) => console.error(error));
        }
        this._highlights.clear();
        this._cfiToId.clear();

        // Add new highlights.
        for (const highlight of list.highlights) {
            this._highlights.set(highlight.cfi, highlight);
            this._cfiToId.set(highlight.cfi, highlight.id);
            view.addAnnotation(this._buildAnnotation(highlight))
                .catch((error: unknown) => console.error(error));
        }
    }

    /** Add a single highlight; a payload that is no highlight adds nothing. */
    private _onAddHighlight(data: unknown): void {
        const highlight = HighlightDto.parse(data);
        if (highlight !== null) {
            this._addHighlight(highlight);
        }
    }

    private _addHighlight(data: HighlightDto): void {
        const { view } = this._foliateReaderRepositoryImpl;
        console.log(`[Highlight] addHighlight id=${data.id} cfi=${data.cfi}`);
        this._highlights.set(data.cfi, data);
        this._cfiToId.set(data.cfi, data.id);
        view.addAnnotation(this._buildAnnotation(data))
            .catch((error: unknown) => console.error(error));

        // Clear the native text selection so the handles disappear
        // once the highlight overlay is drawn. Reset the flag so the
        // subsequent selectionchange → collapsed doesn't send a
        // spurious dismissal.
        this._hasActiveSelection = false;
        for (const content of view.renderer.getContents()) {
            content.doc?.getSelection()?.removeAllRanges();
        }
    }

    /**
     * Clear the native text selection so handles and toolbar disappear.
     */
    private _clearSelection(): void {
        this._hasActiveSelection = false;
        const { view } = this._foliateReaderRepositoryImpl;
        for (const content of view.renderer.getContents()) {
            content.doc?.getSelection()?.removeAllRanges();
        }
    }

    /** Remove a highlight by id; a payload that names none removes nothing. */
    private _onRemoveHighlight(data: unknown): void {
        const request = HighlightIdDto.parse(data);
        if (request !== null) {
            this._removeHighlight(request.id);
        }
    }

    private _removeHighlight(id: string): void {
        const { view } = this._foliateReaderRepositoryImpl;
        console.log(`[Highlight] removeHighlight id=${id}`);
        for (const [cfi, highlight] of this._highlights) {
            if (highlight.id === id) {
                view.deleteAnnotation(this._buildAnnotation(highlight))
                    .catch((error: unknown) => console.error(error));
                this._highlights.delete(cfi);
                this._cfiToId.delete(cfi);
                break;
            }
        }
    }

    /** Update an existing highlight's style or color; a payload that is none changes nothing. */
    private _onUpdateHighlight(data: unknown): void {
        const highlight = HighlightDto.parse(data);
        if (highlight !== null) {
            this._removeHighlight(highlight.id);
            this._addHighlight(highlight);
        }
    }

    /**
     * Convert highlight data to a foliate annotation object.
     */
    private _buildAnnotation(data: HighlightDto): FoliateAnnotation {
        return {
            value: data.cfi,
            color: data.color,
            style: data.style,
        };
    }

    /** Tell Flutter the selection it was shown is gone; nothing when none was active. */
    private _dismissActiveSelection(): void {
        if (this._hasActiveSelection) {
            this._hasActiveSelection = false;
            console.log('[Highlight] selection dismissed (was active)');
            this._flutterChannelDataSource.send('onSelectionDismissed');
        }
    }

    /**
     * Check if the user has completed a text selection and notify Flutter.
     */
    private _handleSelectionEnd(doc: Document): void {
        const sel = doc.getSelection();
        const isCollapsed = !sel || sel.isCollapsed || sel.rangeCount === 0;

        if (isCollapsed) {
            this._dismissActiveSelection();
            return;
        }

        const range = sel.getRangeAt(0);
        const text = sel.toString().trim();
        if (!text) return;

        const { view } = this._foliateReaderRepositoryImpl;

        // Build start CFI from the start of the selection range.
        const startRange = doc.createRange();
        startRange.setStart(range.startContainer, range.startOffset);
        startRange.setEnd(range.startContainer, range.startOffset);

        // Build end CFI from the end of the selection range.
        const endRange = doc.createRange();
        endRange.setStart(range.endContainer, range.endOffset);
        endRange.setEnd(range.endContainer, range.endOffset);

        // Find which section index this document belongs to.
        const contents = view.renderer.getContents();
        const content = contents.find((c) => c.doc === doc);
        if (!content) {
            console.log('[Highlight] selection: doc not found in contents');
            startRange.detach();
            endRange.detach();
            return;
        }

        const startCfi = view.getCFI(content.index, startRange);
        const endCfi = view.getCFI(content.index, endRange);

        startRange.detach();
        endRange.detach();

        if (!startCfi || !endCfi) {
            console.log('[Highlight] selection: getCFI returned null');
            return;
        }

        this._hasActiveSelection = true;
        console.log(`[Highlight] onTextSelected text="${text.substring(0, 30)}" startCfi=${startCfi}`);
        this._flutterChannelDataSource.send('onTextSelected', new HighlightTextSelectedDto(startCfi, endCfi, text));
    }
}
