/**
 * One ruby run of a Japanese word: its [text] and the [reading] drawn over
 * it, `null` for a kana run, which carries none.
 */
export class ReadingAidFuriganaRunEntity {
    constructor(
        readonly text: string,
        readonly reading: string | null,
    ) {}
}
