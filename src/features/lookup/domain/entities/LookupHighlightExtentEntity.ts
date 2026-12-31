/**
 * How far the highlight of the word tapped at [cfi] reaches once the host has
 * looked it up: over [wordsBefore] words before the tapped one and
 * [wordsAfter] words after it (a phrase or a longer word), and over the whole hyphenated word
 * the tapped part belongs to when [isCompound]. With none of them it covers
 * the word alone, or only the one at [innerWordIndex] of its inner words, when the
 * host found that one instead of the word; null when it found the word.
 */
export class LookupHighlightExtentEntity {
    constructor(
        readonly cfi: string,
        readonly wordsBefore: number,
        readonly wordsAfter: number,
        readonly isCompound: boolean,
        readonly innerWordIndex: number | null,
    ) {}
}
