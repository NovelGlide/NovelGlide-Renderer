/**
 * One sentence read aloud: [text] as it is read, cleaned; [startCfi] the
 * position of its first character; [endCfi] the position after its last.
 */
export class ReadAloudSentenceEntity {
    constructor(
        readonly text: string,
        readonly startCfi: string,
        readonly endCfi: string,
    ) {}
}
