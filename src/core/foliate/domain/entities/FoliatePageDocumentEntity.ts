/**
 * The part of a section's document that one page shows, and where that part
 * stands on the screen once the page is in view, which it need not be yet.
 *
 * Columns are counted from 0 through the whole section, in reading order. A
 * fixed-layout file is one column.
 */
export class FoliatePageDocumentEntity {
    constructor(
        readonly doc: Document,
        readonly sectionIndex: number,
        /** The columns the page shows, both ends included. */
        readonly firstColumn: number,
        readonly lastColumn: number,
        /** How far apart two columns start; infinite where there is one. */
        private readonly _columnSize: number,
        /** Whether the columns follow one another downward, as in vertical text. */
        private readonly _isVertical: boolean,
        /** Where the columns start that run from right to left; null when they don't. */
        private readonly _rightEdge: number | null,
        /** Where the document's own (0, 0) is on the screen once the page is in view. */
        private readonly _left: number,
        private readonly _top: number,
        /** How many screen pixels one of the document's pixels is. */
        private readonly _scale: number,
    ) {}

    /**
     * The column [rect], a box of the document, is in. One longer than a
     * column counts where it starts.
     */
    findColumn(rect: DOMRectReadOnly): number {
        const [start, end] = this._readSpan(rect);
        const place = end - start > this._columnSize ? start + 1 : (start + end) / 2;
        return this._columnAt(place);
    }

    /** Whether any of [rect], a box of the document, may be on the page. */
    hasPartOf(rect: DOMRectReadOnly): boolean {
        const [start, end] = this._readSpan(rect);
        return this._columnAt(start) <= this.lastColumn && this._columnAt(end) >= this.firstColumn;
    }

    /** Whether [column] is one the page shows. */
    hasColumn(column: number): boolean {
        return column >= this.firstColumn && column <= this.lastColumn;
    }

    /** Where [x], in the document, is on the screen. */
    toScreenX(x: number): number {
        return this._left + x * this._scale;
    }

    /** Where [y], in the document, is on the screen. */
    toScreenY(y: number): number {
        return this._top + y * this._scale;
    }

    /** Where [rect] starts and ends along the columns, in reading order. */
    private _readSpan(rect: DOMRectReadOnly): readonly [number, number] {
        if (this._isVertical) {
            return [rect.top, rect.bottom];
        }
        return this._rightEdge === null
            ? [rect.left, rect.right]
            : [this._rightEdge - rect.right, this._rightEdge - rect.left];
    }

    private _columnAt(place: number): number {
        return Math.floor(place / this._columnSize);
    }
}
