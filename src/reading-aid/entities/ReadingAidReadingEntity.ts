/**
 * One reading and the characters it stands over: [length] UTF-16 units from
 * [start], counted from the start of the text it was found in.
 */
export class ReadingAidReadingEntity {
    constructor(
        readonly start: number,
        readonly length: number,
        readonly reading: string,
    ) {}
}
