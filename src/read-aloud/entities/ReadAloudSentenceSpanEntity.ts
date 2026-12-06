/** One sentence of a text, read aloud as one audio clip. */
export class ReadAloudSentenceSpanEntity {
    /**
     * [text] is the sentence as it is read: cleaned of control and
     * private-use characters, and without surrounding whitespace.
     *
     * [startOffset] and [endOffset] are where the sentence lies in the text as
     * it was given, in UTF-16 code units, [endOffset] exclusive. Characters
     * the cleaning removed lie inside, so the span is not always as long as
     * [text].
     */
    constructor(
        readonly text: string,
        readonly startOffset: number,
        readonly endOffset: number,
    ) {}
}
