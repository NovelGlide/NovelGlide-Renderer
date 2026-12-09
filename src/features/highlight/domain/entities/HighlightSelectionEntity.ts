/**
 * A selection the reader made in a section document: its [text], and a
 * collapsed range at each of its ends ([start], [end]), each read-only, for
 * the CFIs of the two ends.
 */
export class HighlightSelectionEntity {
    constructor(
        readonly text: string,
        readonly start: Range,
        readonly end: Range,
    ) {}
}
