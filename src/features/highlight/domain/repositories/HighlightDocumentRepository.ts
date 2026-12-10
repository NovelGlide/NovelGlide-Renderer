import type { View } from '@foliate/view.js';

import type { HighlightSelectionEntity } from '../entities/HighlightSelectionEntity';
import type { HighlightAnnotationListener } from './HighlightAnnotationListener';

/** The view's annotation events and a section document's selection. */
export interface HighlightDocumentRepository {
    /**
     * Tells [listener] of [view]'s `create-overlay` and `show-annotation`,
     * and draws each `draw-annotation` in the style and colour of the
     * highlight it answers, reaching to the highlight's end CFI.
     */
    listenAnnotations(view: View, listener: HighlightAnnotationListener): void;

    /** Calls [onChange] on each `selectionchange` in [doc]. */
    listenSelectionChanges(doc: Document, onChange: () => void): void;

    /** The selection in [doc]; null when there is none, or it is collapsed. */
    readSelection(doc: Document): HighlightSelectionEntity | null;

    /** Takes away the selection in [doc], so its handles and toolbar go. */
    clearSelection(doc: Document): void;
}
