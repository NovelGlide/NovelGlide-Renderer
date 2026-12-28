/**
 * One of the `words` of `onWordTapped`, `{text, forms}`: [text] as the book
 * has it, and the [forms] it can also be read as (the dictionary form of a
 * Japanese word, the standard spellings of a Chinese word with variant
 * characters), `[]` when none.
 */
export class LookupBookWordDto {
    constructor(
        readonly text: string,
        readonly forms: readonly string[],
    ) {}
}
