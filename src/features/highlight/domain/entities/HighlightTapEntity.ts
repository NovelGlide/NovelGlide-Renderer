/**
 * A tap on the page of a section document: where it is, in the document's own
 * viewport, and whether what is under it takes the tap for itself (a link, a
 * control, a picture the viewer opens).
 */
export class HighlightTapEntity {
    constructor(
        readonly doc: Document,
        readonly x: number,
        readonly y: number,
        readonly isTakenByElement: boolean,
    ) {}
}
