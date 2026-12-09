import type { ReadAloudSectionReplyEntity } from './ReadAloudSectionReplyEntity';
import type { ReadAloudSentencesFailedEntity } from './ReadAloudSentencesFailedEntity';

/**
 * A reply to one of Flutter's four requests: the section's answer, or that the
 * section could not be read.
 */
export type ReadAloudReplyEntity = ReadAloudSectionReplyEntity | ReadAloudSentencesFailedEntity;
