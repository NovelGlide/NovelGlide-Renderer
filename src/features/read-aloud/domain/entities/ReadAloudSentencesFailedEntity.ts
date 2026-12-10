/**
 * `readAloudSentencesFailed {requestId}`: the section the request
 * [requestId] named could not be read, for either request.
 */
export class ReadAloudSentencesFailedEntity {
    constructor(readonly requestId: string) {}
}
