import { ReadAloudSentenceDto } from './ReadAloudSentenceDto';

/**
 * `readAloudSentences {requestId, sentences, readFromOffset, isSectionStart,
 * isSectionEnd}`: the window of sentences the request [requestId] asked for.
 * [readFromOffset] is where in the first sentence's text, in UTF-16 code
 * units, the asked position falls; [isSectionStart] whether the first
 * sentence is the section's first; [isSectionEnd] whether no sentence of the
 * section follows the last. An empty window is always the section's end.
 */
export class ReadAloudSentencesDto {
    constructor(
        readonly requestId: string,
        readonly sentences: readonly ReadAloudSentenceDto[],
        readonly readFromOffset: number,
        readonly isSectionStart: boolean,
        readonly isSectionEnd: boolean,
    ) {}
}
