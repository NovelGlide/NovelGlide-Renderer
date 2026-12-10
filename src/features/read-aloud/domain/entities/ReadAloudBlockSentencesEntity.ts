import type { ReadAloudSentenceSpanEntity } from './ReadAloudSentenceSpanEntity';
import type { BookTextReadingEntity } from '../../../../core/book-text/domain/entities/BookTextReadingEntity';

/**
 * One block of a section's read text cut into its sentences: [index] among
 * the section's blocks, its [reading], and the [spans] cut from that text.
 */
export class ReadAloudBlockSentencesEntity {
    constructor(
        readonly index: number,
        readonly reading: BookTextReadingEntity,
        readonly spans: readonly ReadAloudSentenceSpanEntity[],
    ) {}
}
