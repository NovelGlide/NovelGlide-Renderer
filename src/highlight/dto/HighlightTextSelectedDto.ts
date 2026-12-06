/**
 * `onTextSelected {startCfi, endCfi, text}`: the reader selected [text], from
 * [startCfi] to [endCfi].
 */
export class HighlightTextSelectedDto {
    constructor(
        readonly startCfi: string,
        readonly endCfi: string,
        readonly text: string,
    ) {}
}
