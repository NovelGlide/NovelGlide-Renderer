/**
 * One reading and the characters it stands over: [length] UTF-16 units from
 * [start], counted from the start of the text it was found in. [isFromBook]
 * says the book prints it, as its own ruby; any other is the reading aid's.
 */
export class ReadingAidReadingEntity {
    constructor(
        readonly start: number,
        readonly length: number,
        readonly reading: string,
        readonly isFromBook = false,
    ) {}
}
