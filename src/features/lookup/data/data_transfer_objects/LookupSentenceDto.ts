/** The `sentence` of `onWordTapped`: its [text], and where in it the tapped word is. */
export class LookupSentenceDto {
    constructor(
        readonly text: string,
        readonly wordStart: number,
        readonly wordLength: number,
    ) {}
}
