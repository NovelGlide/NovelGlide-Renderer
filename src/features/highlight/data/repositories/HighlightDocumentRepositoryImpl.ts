import { Overlayer } from '@foliate/overlayer.js';
import type { OverlayerDrawFn } from '@foliate/overlayer.js';
import type { View } from '@foliate/view.js';

import { HighlightSelectionEntity } from '../../domain/entities/HighlightSelectionEntity';
import type { HighlightAnnotationListener } from '../../domain/repositories/HighlightAnnotationListener';
import type { HighlightDocumentRepository } from '../../domain/repositories/HighlightDocumentRepository';

/**
 * Maps highlight style names to Overlayer draw functions.
 */
const STYLE_MAP: Record<string, OverlayerDrawFn> = {
    highlight: Overlayer.highlight,
    underline: Overlayer.underline,
    squiggly: Overlayer.squiggly,
    strikethrough: Overlayer.strikethrough,
};

/** Listens to foliate's annotation events and reads the DOM selection. */
export class HighlightDocumentRepositoryImpl implements HighlightDocumentRepository {
    listenAnnotations(view: View, listener: HighlightAnnotationListener): void {
        view.addEventListener('create-overlay', (e: Event) => {
            const { index } = (e as CustomEvent).detail;
            listener.onSectionOverlayCreated(view, index);
        });
        view.addEventListener('draw-annotation', (e: Event) => this._onDrawAnnotation(view, e, listener));
        view.addEventListener('show-annotation', (e: Event) => {
            const { value } = (e as CustomEvent).detail;
            listener.onAnnotationTapped(value);
        });
    }

    listenSelectionChanges(doc: Document, onChange: () => void): void {
        doc.addEventListener('selectionchange', () => onChange());
    }

    readSelection(doc: Document): HighlightSelectionEntity | null {
        const sel = doc.getSelection();
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
            return null;
        }
        const range = sel.getRangeAt(0);

        // A collapsed range at the start of the selection, for its start CFI.
        const startRange = doc.createRange();
        startRange.setStart(range.startContainer, range.startOffset);
        startRange.setEnd(range.startContainer, range.startOffset);

        // A collapsed range at the end of the selection, for its end CFI.
        const endRange = doc.createRange();
        endRange.setStart(range.endContainer, range.endOffset);
        endRange.setEnd(range.endContainer, range.endOffset);

        return new HighlightSelectionEntity(sel.toString().trim(), startRange, endRange);
    }

    clearSelection(doc: Document): void {
        doc.getSelection()?.removeAllRanges();
    }

    /** Apply style + color when foliate asks to draw an annotation. */
    private _onDrawAnnotation(view: View, e: Event, listener: HighlightAnnotationListener): void {
        const {
            draw, annotation, doc, range,
        } = (e as CustomEvent).detail;
        const data = listener.findHighlightToDraw(annotation.value);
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
}
