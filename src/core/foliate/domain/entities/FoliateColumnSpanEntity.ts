/** How far, in px, rounding alone may move an edge. */
const TOLERANCE = 1;

/**
 * Where a box stands along the side pages follow one another, in px from the
 * start of the section's first column. A column here is a whole one, with half
 * of the gap on either side.
 */
export class FoliateColumnSpanEntity {
    constructor(
        readonly start: number,
        readonly end: number,
        readonly columnLength: number,
        readonly columnGap: number,
    ) {}

    /** The longest box that fits between the gaps of a column. */
    get roomLength(): number {
        return this.columnLength - this.columnGap;
    }

    get isTooLong(): boolean {
        return this.end - this.start > this.roomLength + TOLERANCE;
    }

    /** Whether the edge of a column, so of a page, runs through the box. */
    get isCut(): boolean {
        return this._firstColumn !== this._lastColumn;
    }

    /** How long the box may be if its start stays where it is. */
    get roomFromStart(): number {
        return (this._firstColumn + 1) * this.columnLength - this.columnGap / 2 - this.start;
    }

    /** How long the box may be if its end stays where it is. */
    get roomFromEnd(): number {
        return this.end - this._lastColumn * this.columnLength - this.columnGap / 2;
    }

    private get _firstColumn(): number {
        return Math.floor((this.start + TOLERANCE) / this.columnLength);
    }

    private get _lastColumn(): number {
        return Math.floor((this.end - TOLERANCE) / this.columnLength);
    }
}
