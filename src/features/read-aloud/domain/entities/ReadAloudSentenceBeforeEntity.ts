import { ReadAloudSentenceEntity } from './ReadAloudSentenceEntity';

/**
 * `readAloudSentenceBefore {requestId, sentence, isSectionStart}`: the
 * sentence the request [requestId] asked for, null when none comes before
 * the position; [isSectionStart] whether it is the section's first sentence.
 */
export class ReadAloudSentenceBeforeEntity {
    constructor(
        readonly requestId: string,
        readonly sentence: ReadAloudSentenceEntity | null,
        readonly isSectionStart: boolean,
    ) {}
}
