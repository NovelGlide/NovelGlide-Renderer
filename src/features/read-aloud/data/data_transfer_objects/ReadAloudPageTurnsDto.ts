import { ReadAloudPageTurnDto } from './ReadAloudPageTurnDto';

/**
 * `readAloudPageTurns {startCfi, endCfi, length, turns}`: the highlighted
 * sentence from [startCfi] to [endCfi], as `readAloudHighlight` named it,
 * measured in the page in view: [length] read characters in UTF-16 code
 * units, and each page they turn onto. A sentence not measured has a
 * [length] of 0 and no [turns].
 */
export class ReadAloudPageTurnsDto {
    constructor(
        readonly startCfi: string,
        readonly endCfi: string,
        readonly length: number,
        readonly turns: readonly ReadAloudPageTurnDto[],
    ) {}
}
