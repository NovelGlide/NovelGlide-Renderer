import type { ReadAloudElementRangesEntity } from '../entities/ReadAloudElementRangesEntity';
import type { ReadAloudElementRangesRequestEntity } from '../entities/ReadAloudElementRangesRequestEntity';
import type { ReadAloudOffsetInRangeEntity } from '../entities/ReadAloudOffsetInRangeEntity';
import type { ReadAloudOffsetInRangeRequestEntity } from '../entities/ReadAloudOffsetInRangeRequestEntity';
import type { ReadAloudSentenceBeforeEntity } from '../entities/ReadAloudSentenceBeforeEntity';
import type { ReadAloudSentenceBeforeRequestEntity } from '../entities/ReadAloudSentenceBeforeRequestEntity';
import type { ReadAloudSentencesEntity } from '../entities/ReadAloudSentencesEntity';
import type { ReadAloudSentencesFailedEntity } from '../entities/ReadAloudSentencesFailedEntity';
import type { ReadAloudSentencesRequestEntity } from '../entities/ReadAloudSentencesRequestEntity';

/**
 * The text read aloud, cut from a section's laid-out document (gotcha #39):
 * its sentences and where an element's read text lies. Each answer carries
 * the request's own `requestId`, whatever else is in flight, and is
 * `ReadAloudSentencesFailedEntity` when the section cannot be read.
 */
export interface ReadAloudTextRepository {
    /** The sentences from the request's CFI on (the section's start when none). */
    findSentencesAsync(
        request: ReadAloudSentencesRequestEntity,
    ): Promise<ReadAloudSentencesEntity | ReadAloudSentencesFailedEntity>;

    /** The sentence before the request's CFI. */
    findSentenceBeforeAsync(
        request: ReadAloudSentenceBeforeRequestEntity,
    ): Promise<ReadAloudSentenceBeforeEntity | ReadAloudSentencesFailedEntity>;

    /** Where each element the request names lies in the read text. */
    findElementRangesAsync(
        request: ReadAloudElementRangesRequestEntity,
    ): Promise<ReadAloudElementRangesEntity | ReadAloudSentencesFailedEntity>;

    /** How far into the request's range its CFI lies, in read characters. */
    findOffsetInRangeAsync(
        request: ReadAloudOffsetInRangeRequestEntity,
    ): Promise<ReadAloudOffsetInRangeEntity | ReadAloudSentencesFailedEntity>;
}
