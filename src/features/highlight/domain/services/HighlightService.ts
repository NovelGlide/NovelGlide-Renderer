import type { View, FoliateAnnotation } from '@foliate/view.js';
import type { HighlightDocumentRepository } from '../repositories/HighlightDocumentRepository';

import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { HighlightEntity } from '../entities/HighlightEntity';
import type { HighlightAnnotationListener } from '../repositories/HighlightAnnotationListener';
import type { HighlightHostRepository } from '../repositories/HighlightHostRepository';
import type { LookupService } from '../../../lookup/domain/services/LookupService';
import { TextMarkLayerEnum } from '../../../text-mark/domain/entities/TextMarkLayerEnum';
import { TextMarkStyleEnum } from '../../../text-mark/domain/entities/TextMarkStyleEnum';
import type { TextMarkService } from '../../../text-mark/domain/services/TextMarkService';
import type { HighlightTapEntity } from '../entities/HighlightTapEntity';

/**
 * Manages user highlights using foliate-js's built-in annotation system.
 *
 * Foliate handles:
 * - Overlay rendering via `addAnnotation` / `draw-annotation` event
 * - Chapter load/unload via `create-overlay` event
 *
 * This service handles:
 * - Storing highlight data and mapping to foliate annotations
 * - Text selection detection (selectionchange)
 * - While the reader edits highlights (`setHighlightEditing`): telling Flutter
 *   which highlight a tap is on, and framing the one Flutter picked. Lookup is
 *   off then; at any other time a tap is the lookup's alone.
 * - Communication with Flutter
 */
export class HighlightService implements HighlightAnnotationListener {
    /**
     * All highlights keyed by their CFI value (used as foliate annotation key).
     */
    private _highlights: Map<string, HighlightEntity> = new Map();

    /** Whether a tap picks a highlight rather than looking a word up. */
    private _isEditing: boolean = false;

    /** The id of the highlight framed as the picked one; null when none is. */
    private _pickedId: string | null = null;

    /** Documents already wired with the tap listener (attach-once). */
    private readonly _tapListenedDocs: WeakSet<Document> = new WeakSet();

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

    /** Changes to the page's selection or highlights that are not drawn yet. */
    private _undrawnChangeCount: number = 0;

    /**
     * Views that have already had highlight listeners attached.
     * Tracked so `attachToView` is idempotent — re-attach on swap (or
     * subsequent loads on the same view) does not stack duplicate
     * listeners. WeakSet so disposed slots' views are GC'd cleanly.
     */
    private _attachedViews: WeakSet<View> = new WeakSet();

    /**
     * The highlights drawn on each view, by CFI. A change is drawn in the view
     * in viewport alone, so any other view is brought up to date from this
     * before it is seen.
     */
    private readonly _drawnHighlights = new WeakMap<View, Map<string, HighlightEntity>>();

    constructor(
        private readonly _highlightDocumentRepository: HighlightDocumentRepository,
        private readonly _highlightHostRepository: HighlightHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _lookupService: LookupService,
        private readonly _textMarkService: TextMarkService,
    ) {
        this._highlightHostRepository.listenLoadHighlights(this._replaceHighlights.bind(this));
        this._highlightHostRepository.listenAddHighlight(this._addHighlight.bind(this));
        this._highlightHostRepository.listenRemoveHighlight(this._removeHighlight.bind(this));
        this._highlightHostRepository.listenUpdateHighlight(this._updateHighlight.bind(this));
        this._highlightHostRepository.listenClearSelection(this._clearSelection.bind(this));
        this._highlightHostRepository.listenHighlightEditing(this._setEditing.bind(this));
        this._highlightHostRepository.listenPickHighlight(this._setPickedId.bind(this));
        this._highlightHostRepository.listenClearPickedHighlight(() => this._setPickedId(null));
    }

    /**
     * Register foliate event listeners on the view, then sync the
     * current section's highlights into the view.
     *
     * `ReaderActiveSectionLoadedService.onActiveSectionLoaded` calls this for
     * the active view (after the active-view filter). An off-screen view gets
     * listeners only once a page of it is photographed
     * ({@link drawOnPreloadedPageAsync}).
     *
     * Idempotent: a view that has already been attached skips the
     * listener step. The initial-sync still runs on every call so a
     * re-attach (post-swap to a previously-active view) re-applies the
     * current highlight set against the section the view has loaded.
     */
    attachToView(view: View): void {
        this._listenToView(view);
        for (const erasing of this._eraseOutdatedHighlights(view)) {
            erasing.catch((error: unknown) => console.error(error));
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
     * Brings the highlights of the sections [view] holds up to date, in an
     * off-screen view a page of which is about to be photographed, and settles
     * once they are drawn. What is drawn already stays as it is.
     */
    async drawOnPreloadedPageAsync(view: View): Promise<void> {
        this._listenToView(view);
        const drawings = this._eraseOutdatedHighlights(view);
        const drawn = this._findDrawnHighlights(view);
        for (const { index } of view.renderer.getContents()) {
            for (const highlight of this._highlights.values()) {
                if (!drawn.has(highlight.cfi)
                    && view.resolveNavigation(highlight.cfi)?.index === index) {
                    drawings.push(this._drawHighlight(view, highlight));
                }
            }
        }
        await Promise.all(this._reportFailures(drawings));
    }

    /** Whether text is selected on the page in view now, reported to Flutter or not. */
    get isTextSelected(): boolean {
        return this._foliateReaderRepository.view.renderer.getContents()
            .some(({ doc }) => this._highlightDocumentRepository.readSelection(doc) !== null);
    }

    private _listenToView(view: View): void {
        if (!this._attachedViews.has(view)) {
            this._attachedViews.add(view);
            console.log('[Highlight] attachToView');
            this._highlightDocumentRepository.listenAnnotations(view, this);
            this._highlightDocumentRepository
                .listenMarginTaps(view, this._handleMarginTap.bind(this));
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

    /** Attach the tap listener to the loaded document, once. */
    attachTapListener(doc: Document): void {
        if (this._tapListenedDocs.has(doc)) {
            return;
        }
        this._tapListenedDocs.add(doc);
        this._highlightDocumentRepository.listenTaps(doc, this._handleTap.bind(this));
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
                this._drawHighlight(view, data)
                    .catch((error: unknown) => console.error(error));
                count += 1;
            }
        }
        console.log(`[Highlight] restored ${count}/${this._highlights.size} highlights for index=${index}`);
    }

    findHighlightToDraw(value: string): HighlightEntity | null {
        return this._highlights.get(value) ?? null;
    }

    /**
     * Tells Flutter which highlight the reader, editing them, tapped, or that
     * it was none. A tap an element takes (a link, a picture) is that
     * element's, and one that ends with text selected is the selection's.
     */
    private _handleTap(tap: HighlightTapEntity): void {
        if (!this._isEditing || tap.isTakenByElement
            || this._highlightDocumentRepository.readSelection(tap.doc) !== null) {
            return;
        }
        const highlight = this._findTappedHighlight(tap);
        if (highlight === null) {
            this._highlightHostRepository.sendTappedOutsideHighlights();
        } else {
            this._highlightHostRepository.sendHighlightTapped(highlight.id);
        }
    }

    /**
     * Takes the selection away on a tap in the page margins, which the platform
     * does only for a tap on the text, and tells Flutter no highlight is there.
     */
    private _handleMarginTap(): void {
        this._takeSelectionAway();
        this._dismissActiveSelection();
        if (this._isEditing) {
            this._highlightHostRepository.sendTappedOutsideHighlights();
        }
    }

    /** The highlight [tap] is on, the one drawn last where several overlap. */
    private _findTappedHighlight(tap: HighlightTapEntity): HighlightEntity | null {
        const { view } = this._foliateReaderRepository;
        const content = view.renderer.getContents().find(({ doc }) => doc === tap.doc);
        if (content === undefined) {
            return null;
        }
        const newestFirst = [...this._highlights.values()].reverse();
        return newestFirst.find((highlight) => {
            const range = this._highlightDocumentRepository.findHighlightRange(view, highlight);
            return range?.sectionIndex === content.index
                && this._highlightDocumentRepository.isOnRange(tap, range);
        }) ?? null;
    }

    /**
     * The `setHighlightEditing` route: from now on a tap picks a highlight, or
     * looks a word up again and nothing stays picked.
     */
    private _setEditing(isEditing: boolean): void {
        this._isEditing = isEditing;
        this._lookupService.setEnabled(!isEditing);
        if (!isEditing) {
            this._setPickedId(null);
        }
    }

    /** Frames the highlight [id] names in place of the one framed; none for null. */
    private _setPickedId(id: string | null): void {
        if (id === this._pickedId) {
            return;
        }
        this._pickedId = id;
        this._drawPickedFrame();
        this._tellPageMarksRepainted([]);
    }

    /**
     * Draws the frame of the picked highlight where it is now, or takes the
     * frame away when there is none. `TextMarkService` keeps it on the page
     * from then on, through page turns and layout changes.
     */
    private _drawPickedFrame(): void {
        const picked = [...this._highlights.values()].find(({ id }) => id === this._pickedId);
        const range = picked === undefined
            ? null
            : this._highlightDocumentRepository
                .findHighlightRange(this._foliateReaderRepository.view, picked);
        if (range === null) {
            this._textMarkService.clearLayer(TextMarkLayerEnum.PickedHighlight);
            return;
        }
        this._textMarkService.setLayerRanges(
            TextMarkLayerEnum.PickedHighlight,
            [range],
            TextMarkStyleEnum.Outline,
        );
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
        if (this._isSelectionShown) {
            // Flutter covers the page while it waits for a preloaded one.
            this._foliateReaderRepository.stopPreloadedPageWait();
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
            drawings.push(this._eraseHighlight(view, existing));
        }
        this._highlights.clear();

        // Add new highlights.
        for (const highlight of highlights) {
            this._highlights.set(highlight.cfi, highlight);
            drawings.push(this._drawHighlight(view, highlight));
        }
        this._drawPickedFrame();
        this._tellPageMarksRepainted(drawings);
    }

    /** Add a single highlight. */
    private _addHighlight(data: HighlightEntity): void {
        const { view } = this._foliateReaderRepository;
        console.log(`[Highlight] addHighlight id=${data.id} cfi=${data.cfi}`);
        this._highlights.set(data.cfi, data);
        this._tellPageMarksRepainted([this._drawHighlight(view, data)]);

        // Clear the native text selection so the handles disappear
        // once the highlight overlay is drawn.
        this._clearSelection();
    }

    /**
     * Clear the native text selection so handles and toolbar disappear. The
     * flag is reset first, so the `selectionchange` that follows doesn't send
     * a spurious dismissal.
     */
    private _clearSelection(): void {
        this._hasActiveSelection = false;
        this._takeSelectionAway();
    }

    private _takeSelectionAway(): void {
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
                this._tellPageMarksRepainted([this._eraseHighlight(view, highlight)]);
                this._highlights.delete(cfi);
                if (id === this._pickedId) {
                    this._setPickedId(null);
                }
                break;
            }
        }
    }

    /** Update an existing highlight's style or color. */
    private _updateHighlight(highlight: HighlightEntity): void {
        const pickedId = this._pickedId;
        this._removeHighlight(highlight.id);
        this._addHighlight(highlight);
        this._setPickedId(pickedId);
    }

    private _drawHighlight(view: View, highlight: HighlightEntity): Promise<unknown> {
        this._findDrawnHighlights(view).set(highlight.cfi, highlight);
        return view.addAnnotation(this._buildAnnotation(highlight));
    }

    private _eraseHighlight(view: View, highlight: HighlightEntity): Promise<unknown> {
        this._findDrawnHighlights(view).delete(highlight.cfi);
        return view.deleteAnnotation(this._buildAnnotation(highlight));
    }

    /** Erases what is drawn on [view] of highlights removed or changed since. */
    private _eraseOutdatedHighlights(view: View): Promise<unknown>[] {
        return [...this._findDrawnHighlights(view).values()]
            .filter((highlight) => this._highlights.get(highlight.cfi) !== highlight)
            .map((highlight) => this._eraseHighlight(view, highlight));
    }

    private _findDrawnHighlights(view: View): Map<string, HighlightEntity> {
        const drawn = this._drawnHighlights.get(view) ?? new Map<string, HighlightEntity>();
        this._drawnHighlights.set(view, drawn);
        return drawn;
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
     * [drawings] are done: it keeps a picture of the page for the
     * page-turn animation, which would go on showing the old ones. Changes
     * made together are told of once, when the last is drawn, so no picture
     * is taken between them. A drawing that fails is reported, and the others
     * are still told of.
     */
    private _tellPageMarksRepainted(drawings: readonly Promise<unknown>[]): void {
        this._undrawnChangeCount++;
        Promise.all(this._reportFailures(drawings))
            .then(() => this._finishUndrawnChange())
            .catch((error: unknown) => console.error(error));
    }

    /** [drawings], none of which rejects: one that fails is reported. */
    private _reportFailures(drawings: readonly Promise<unknown>[]): Promise<unknown>[] {
        return drawings.map((drawing) => (
            drawing.catch((error: unknown) => console.error(error))
        ));
    }

    /** Tells Flutter of the changes once none is left to draw. */
    private _finishUndrawnChange(): void {
        this._undrawnChangeCount--;
        if (this._undrawnChangeCount === 0) {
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
