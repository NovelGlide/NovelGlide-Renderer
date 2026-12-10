import type { ReadAloudElementRangesEntity } from './ReadAloudElementRangesEntity';
import type { ReadAloudOffsetInRangeEntity } from './ReadAloudOffsetInRangeEntity';
import type { ReadAloudSentenceBeforeEntity } from './ReadAloudSentenceBeforeEntity';
import type { ReadAloudSentencesEntity } from './ReadAloudSentencesEntity';

/** A reply about a section's read text. */
export type ReadAloudSectionReplyEntity =
    | ReadAloudSentencesEntity
    | ReadAloudSentenceBeforeEntity
    | ReadAloudElementRangesEntity
    | ReadAloudOffsetInRangeEntity;
