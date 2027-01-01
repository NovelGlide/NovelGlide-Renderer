/**
 * A reading the book writes over its own text: [reading], as the `rt` holds it,
 * over the characters from [startOffset] to [endOffset], exclusive, of the
 * block's read text.
 */
export class BookTextRubyEntity {
    constructor(
        readonly startOffset: number,
        readonly endOffset: number,
        readonly reading: string,
    ) {}
}
