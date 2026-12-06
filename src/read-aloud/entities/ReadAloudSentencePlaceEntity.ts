import type { ReadAloudBlockSentencesEntity } from './ReadAloudBlockSentencesEntity';
import type { ReadAloudSentenceSpanEntity } from './ReadAloudSentenceSpanEntity';

/** One sentence of a section: span [spanIndex] of [block]. */
export class ReadAloudSentencePlaceEntity {
    constructor(
        readonly block: ReadAloudBlockSentencesEntity,
        readonly spanIndex: number,
    ) {}

    get span(): ReadAloudSentenceSpanEntity {
        return this.block.spans[this.spanIndex];
    }
}
