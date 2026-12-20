/**
 * The text of the block a tap fell in (a paragraph, a list item, a heading),
 * read across its inline elements: [text], the tapped character at [offset]
 * of it, and [nodeStart], where the tapped text node's own text starts in it.
 */
export class LookupBlockTextEntity {
    constructor(
        readonly text: string,
        readonly offset: number,
        readonly nodeStart: number,
    ) {}
}
