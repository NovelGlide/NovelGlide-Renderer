/**
 * A shorter word inside the tapped Chinese one, for the host to look up when
 * its dictionary lacks the whole word (張 in 一張): where it starts in it
 * ([start], in UTF-16 units), its [text], the standard spellings to look it up
 * by ([forms]), the reading of each of its characters ([readingPerChar]) and the
 * characters it also stands for ([interchangeForms]).
 */
export class LookupInnerWordEntity {
    constructor(
        readonly start: number,
        readonly text: string,
        readonly forms: readonly string[],
        readonly readingPerChar: readonly string[],
        readonly interchangeForms: readonly string[],
    ) {}
}
