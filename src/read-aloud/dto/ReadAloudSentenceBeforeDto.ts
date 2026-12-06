import { ReadAloudSentenceDto } from './ReadAloudSentenceDto';

/**
 * `readAloudSentenceBefore {requestId, sentence, isSectionStart}`: the
 * sentence the request [requestId] asked for, null when none comes before
 * the position; [isSectionStart] whether it is the section's first sentence.
 */
export class ReadAloudSentenceBeforeDto {
    constructor(
        readonly requestId: string,
        readonly sentence: ReadAloudSentenceDto | null,
        readonly isSectionStart: boolean,
    ) {}
}
