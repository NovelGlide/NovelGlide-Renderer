/** A place in the text, found in whichever document of its section it is asked in. */
export type TextMarkPositionResolver = (doc: Document) => Range;

/**
 * A stretch of text of section [sectionIndex]. It keeps how to find its two
 * ends rather than a `Range`, which belongs to one document: a section is
 * loaded into several documents at once, and into new ones as pages turn.
 */
export class TextMarkRangeEntity {
    constructor(
        readonly sectionIndex: number,
        readonly resolveStartInDocument: TextMarkPositionResolver,
        readonly resolveEndInDocument: TextMarkPositionResolver,
    ) {}

    /**
     * The stretch in [doc]; collapsed when its end is not after its start,
     * as `Range.setEnd` makes it.
     */
    buildRangeInDocument(doc: Document): Range {
        const range = this.resolveStartInDocument(doc);
        const end = this.resolveEndInDocument(doc);
        range.setEnd(end.startContainer, end.startOffset);
        return range;
    }
}
