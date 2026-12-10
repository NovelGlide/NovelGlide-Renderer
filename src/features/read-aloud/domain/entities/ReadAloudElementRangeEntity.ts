/**
 * Where the read text of the element [elementId] lies: [startCfi] the
 * position of its first read character, [endCfi] the position after its
 * last, written as a sentence's are, so the two compare directly; [length]
 * how many read characters it holds, in UTF-16 code units of the cleaned
 * text, as a sentence's text and `readFromOffset` count them.
 */
export class ReadAloudElementRangeEntity {
    constructor(
        readonly elementId: string,
        readonly startCfi: string,
        readonly endCfi: string,
        readonly length: number,
    ) {}
}
