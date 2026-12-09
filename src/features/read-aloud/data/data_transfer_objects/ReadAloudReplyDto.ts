import type { ReadAloudSectionReplyDto } from './ReadAloudSectionReplyDto';
import type { ReadAloudSentencesFailedDto } from './ReadAloudSentencesFailedDto';

/**
 * A reply to one of Flutter's four requests: the section's answer, or that the
 * section could not be read.
 */
export type ReadAloudReplyDto = ReadAloudSectionReplyDto | ReadAloudSentencesFailedDto;
