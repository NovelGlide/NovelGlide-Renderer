/**
 * `readAloudSentencesFailed {requestId}`: the section the request
 * [requestId] named could not be read, for either request.
 */
export class ReadAloudSentencesFailedDto {
    constructor(readonly requestId: string) {}
}
