import type { View } from '@foliate/view.js';

import type { TextMarkRangeEntity } from '../../../text-mark/domain/entities/TextMarkRangeEntity';
import type { HighlightEntity } from '../entities/HighlightEntity';
import type { HighlightSelectionEntity } from '../entities/HighlightSelectionEntity';
import type { HighlightTapEntity } from '../entities/HighlightTapEntity';
import type { HighlightAnnotationListener } from './HighlightAnnotationListener';

/** The view's annotation events and a section document's selection. */
export interface HighlightDocumentRepository {
    /**
     * Tells [listener] of [view]'s `create-overlay`, and draws each
     * `draw-annotation` in the style and colour of the highlight it answers,
     * reaching to the highlight's end CFI.
     */
    listenAnnotations(view: View, listener: HighlightAnnotationListener): void;

    /** Calls [onChange] on each `selectionchange` in [doc]. */
    listenSelectionChanges(doc: Document, onChange: () => void): void;

    /** The selection in [doc]; null when there is none, or it is collapsed. */
    readSelection(doc: Document): HighlightSelectionEntity | null;

    /** Takes away the selection in [doc], so its handles and toolbar go. */
    clearSelection(doc: Document): void;

    /** Calls [onTap] on each tap on the page of [doc]. */
    listenTaps(doc: Document, onTap: (tap: HighlightTapEntity) => void): void;

    /** Calls [onTap] on each tap on [view] outside its section documents: in the page margins. */
    listenMarginTaps(view: View, onTap: () => void): void;

    /** Where [highlight] is in the book [view] shows; null when its CFIs lead nowhere in it. */
    findHighlightRange(view: View, highlight: HighlightEntity): TextMarkRangeEntity | null;

    /** Whether [tap] is on the text of [range], a range of the section the tap is in. */
    isOnRange(tap: HighlightTapEntity, range: TextMarkRangeEntity): boolean;
}
