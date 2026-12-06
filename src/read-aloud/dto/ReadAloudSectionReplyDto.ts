import type { ReadAloudElementRangesDto } from './ReadAloudElementRangesDto';
import type { ReadAloudOffsetInRangeDto } from './ReadAloudOffsetInRangeDto';
import type { ReadAloudSentenceBeforeDto } from './ReadAloudSentenceBeforeDto';
import type { ReadAloudSentencesDto } from './ReadAloudSentencesDto';

/** A reply about a section's read text. */
export type ReadAloudSectionReplyDto =
    | ReadAloudSentencesDto
    | ReadAloudSentenceBeforeDto
    | ReadAloudElementRangesDto
    | ReadAloudOffsetInRangeDto;
