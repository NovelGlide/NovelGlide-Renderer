/**
 * One word of a text: where it starts ([start], in UTF-16 units), its [text],
 * and the [forms] it can also be read as (the dictionary form of a Japanese
 * word, なっ: なる; the standard spellings of a Chinese word with variant
 * characters, 机: 几, 機), none for most words.
 */
export class ReadingAidBookWordEntity {
    constructor(
        readonly start: number,
        readonly text: string,
        readonly forms: string[],
    ) {}
}
