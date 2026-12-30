/**
 * One of the `words` of `onWordTapped`, `{text, forms}`: [text] is the
 * word as the book writes it, in English without a possessive `'s` and with
 * plain apostrophes, and [forms] are what it can also be read as (the
 * dictionary form of a Japanese word, the standard spellings of a Chinese word
 * with variant characters), `[]` when none.
 */
export class LookupBookWordDto {
    constructor(
        readonly text: string,
        readonly forms: readonly string[],
    ) {}
}
