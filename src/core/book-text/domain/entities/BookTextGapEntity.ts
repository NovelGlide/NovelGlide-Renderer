/** What sits in a block before one of its read text nodes, since the one before it. */
export class BookTextGapEntity {
    /**
     * [hasLineBreak]: a `<br>` of this block sits in the gap. [hasMarker]: a
     * footnote marker that carries text sits in the gap.
     */
    constructor(
        readonly hasLineBreak: boolean,
        readonly hasMarker: boolean,
    ) {}
}
