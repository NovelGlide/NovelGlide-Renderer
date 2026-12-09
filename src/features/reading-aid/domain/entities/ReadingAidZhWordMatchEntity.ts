/** A word of the table found in a text: where it starts, how long it is and its text. */
export class ReadingAidZhWordMatchEntity {
    constructor(
        readonly start: number,
        readonly length: number,
        readonly surface: string,
    ) {}
}
