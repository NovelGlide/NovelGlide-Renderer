/**
 * One ruby run of a Japanese word or of a footnote: its [text] and the
 * [reading] drawn over it, `null` for text that carries none (a word's kana,
 * the text around a footnote's ruby).
 */
export class ReadingAidFuriganaRunEntity {
    constructor(
        readonly text: string,
        readonly reading: string | null,
    ) {}
}
