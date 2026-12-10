/**
 * `readAloudOffsetInRange {requestId, offset}`: [offset] read characters lie
 * in the range the request [requestId] named before its position, in UTF-16
 * code units of the cleaned text, as an element range's `length` counts them;
 * 0 for a position at or before the range's start.
 */
export class ReadAloudOffsetInRangeEntity {
    constructor(
        readonly requestId: string,
        readonly offset: number,
    ) {}
}
