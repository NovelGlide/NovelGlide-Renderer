import type { BookTextBlockEntity } from './BookTextBlockEntity';

/**
 * The block being filled, with the gap of the run it takes next: what was
 * seen since its last node. [hasLineBreak] and [hasMarker] start false and
 * are set as the walk passes a `<br>` or a footnote marker.
 */
export class BookTextOpenBlockEntity {
    hasLineBreak = false;

    hasMarker = false;

    constructor(readonly block: BookTextBlockEntity) {}
}
