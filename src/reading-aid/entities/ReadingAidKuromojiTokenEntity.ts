/**
 * A single kuromoji morpheme. `surfaceForm` is the conjugated text as it
 * appears in the EPUB; `basicForm` is the dictionary (辞書) form JMdict is
 * keyed on; `reading` is the katakana reading (furigana source). Each of the
 * two is `'*'` when kuromoji has no value for the token, and `null` when the
 * library's token has no such key.
 */
export class ReadingAidKuromojiTokenEntity {
    readonly surfaceForm: string;

    readonly basicForm: string | null;

    readonly reading: string | null;

    constructor(surfaceForm: string, basicForm: string | null, reading: string | null) {
        this.surfaceForm = surfaceForm;
        this.basicForm = basicForm;
        this.reading = reading;
    }
}
