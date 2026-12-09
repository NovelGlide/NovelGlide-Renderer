/**
 * Where a highlighted sentence goes on to a later page: [offset] is the
 * turning character's place in the sentence's read text, in UTF-16 code
 * units from its first character; [pageStartCfi] the position of that
 * character, the first of the sentence on the new page.
 */
export class ReadAloudPageTurnEntity {
    constructor(
        readonly offset: number,
        readonly pageStartCfi: string,
    ) {}
}
