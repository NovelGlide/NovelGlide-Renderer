/** The code points from [first] to [last], both included. */
export class ReadAloudCodePointRangeEntity {
    constructor(
        readonly first: number,
        readonly last: number,
    ) {}

    /** Whether [codePoint] lies in the range. */
    contains(codePoint: number): boolean {
        return codePoint >= this.first && codePoint <= this.last;
    }
}
