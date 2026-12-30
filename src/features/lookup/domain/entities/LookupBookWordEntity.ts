import type { LookupTextSpanEntity } from './LookupTextSpanEntity';

/**
 * One word of the book, the tapped one or one beside it: its [text] (in
 * English without a possessive `'s`, so it can be shorter than its span), the
 * [forms] it can also be read as (the dictionary form of a Japanese word, なっ:
 * なる; the standard spellings of a Chinese word with variant characters, 机:
 * 几, 機), none for most words, and its [span] in the text of its block, which
 * stays in the page.
 */
export class LookupBookWordEntity {
    constructor(
        readonly text: string,
        readonly forms: readonly string[],
        readonly span: LookupTextSpanEntity,
    ) {}
}
