/**
 * A shorter word inside a Chinese word, for a dictionary that lacks the whole
 * one (張 in 一張): where it starts in it ([start], in UTF-16 units), its [text],
 * the standard spellings to look it up by ([forms]), the reading of each of its
 * characters where it stands ([readingPerChar]) and the characters it also
 * stands for ([interchangeForms]).
 */
export class ReadingAidInnerWordEntity {
    constructor(
        readonly start: number,
        readonly text: string,
        readonly forms: string[],
        readonly readingPerChar: string[],
        readonly interchangeForms: string[],
    ) {}
}
