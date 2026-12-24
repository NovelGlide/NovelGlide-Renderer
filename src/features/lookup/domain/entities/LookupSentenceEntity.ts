/**
 * The sentence a tapped word is in, as one line of [text]: the word, as the
 * book writes it, is the [wordLength] UTF-16 units from [wordStart].
 */
export class LookupSentenceEntity {
    constructor(
        readonly text: string,
        readonly wordStart: number,
        readonly wordLength: number,
    ) {}
}
