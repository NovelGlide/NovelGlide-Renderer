import type { ReadAloudElementRangeDto } from './ReadAloudElementRangeDto';

/**
 * `readAloudElementRanges {requestId, ranges}`: one entry per id the request
 * [requestId] named, in its order; null where the section has no element
 * with that id, or the element holds no read text (all of it hidden).
 */
export class ReadAloudElementRangesDto {
    constructor(
        readonly requestId: string,
        readonly ranges: readonly (ReadAloudElementRangeDto | null)[],
    ) {}
}
