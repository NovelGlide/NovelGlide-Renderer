import type { View } from '@foliate/view.js';

import type { HighlightEntity } from '../entities/HighlightEntity';

/** Who is told of what foliate does with the annotations of a view. */
export interface HighlightAnnotationListener {
    /** foliate made the overlay of section [index] in [view]: its highlights go on it. */
    onSectionOverlayCreated(view: View, index: number): void;

    /** The highlight to draw for the annotation keyed [value]; null when it is no longer one. */
    findHighlightToDraw(value: string): HighlightEntity | null;

    /** The reader tapped the annotation keyed [value]. */
    onAnnotationTapped(value: string): void;
}
