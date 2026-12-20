/**
 * The English word a tap fell in: [length] UTF-16 units from [start] of the
 * block's text, and [surface] to look up. [compound] is the whole hyphenated
 * word the tapped part belongs to (`well-known` for a tap on `known`), `''`
 * when there is none. [wordsBefore] and [wordsAfter] are up to four words of
 * the same sentence on each side, nearest last and nearest first, for the
 * host to find a phrase in.
 */
export class LookupEnglishWordEntity {
    constructor(
        readonly start: number,
        readonly length: number,
        readonly surface: string,
        readonly compound: string,
        readonly wordsBefore: readonly string[],
        readonly wordsAfter: readonly string[],
    ) {}
}
