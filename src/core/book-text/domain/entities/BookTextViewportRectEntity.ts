/** No glyph can be made out in a box this many CSS pixels wide or high, or less. */
const UNSEEN_EXTENT_PX = 1;

/** A rectangle in a section frame's viewport. */
export class BookTextViewportRectEntity {
    constructor(
        readonly left: number,
        readonly top: number,
        readonly right: number,
        readonly bottom: number,
    ) {}

    /** The part of this rect that lies inside [box]. */
    cutTo(box: DOMRectReadOnly): BookTextViewportRectEntity {
        return new BookTextViewportRectEntity(
            Math.max(this.left, box.left),
            Math.max(this.top, box.top),
            Math.min(this.right, box.right),
            Math.min(this.bottom, box.bottom),
        );
    }

    /** Whether this rect and [box] meet in some area, not only along an edge. */
    hasOverlapWith(box: DOMRectReadOnly): boolean {
        return this.cutTo(box)._hasArea;
    }

    /**
     * The part of this rect outside [box], as at most four rects: a band
     * above [box] and a band below it, each this rect's full width, and a
     * piece left and a piece right of it between the two; the cut for a
     * horizontal line, whose whole-width bands run along it. This rect alone
     * when the two meet in no area.
     */
    splitAroundInRows(box: DOMRectReadOnly): BookTextViewportRectEntity[] {
        const overlap = this.cutTo(box);
        if (!overlap._hasArea) {
            return [this];
        }
        return [
            new BookTextViewportRectEntity(this.left, this.top, this.right, overlap.top),
            new BookTextViewportRectEntity(this.left, overlap.top, overlap.left, overlap.bottom),
            new BookTextViewportRectEntity(overlap.right, overlap.top, this.right, overlap.bottom),
            new BookTextViewportRectEntity(this.left, overlap.bottom, this.right, this.bottom),
        ].filter((piece) => piece._hasArea);
    }

    /**
     * The part of this rect outside [box], as at most four rects: a band
     * left of [box] and a band right of it, each this rect's full height,
     * and a piece above and a piece below it between the two; the cut for a
     * vertical line, whose whole-height bands run along it. This rect alone
     * when the two meet in no area.
     */
    splitAroundInColumns(box: DOMRectReadOnly): BookTextViewportRectEntity[] {
        const overlap = this.cutTo(box);
        if (!overlap._hasArea) {
            return [this];
        }
        return [
            new BookTextViewportRectEntity(this.left, this.top, overlap.left, this.bottom),
            new BookTextViewportRectEntity(overlap.left, this.top, overlap.right, overlap.top),
            new BookTextViewportRectEntity(
                overlap.left, overlap.bottom, overlap.right, this.bottom,
            ),
            new BookTextViewportRectEntity(overlap.right, this.top, this.right, this.bottom),
        ].filter((piece) => piece._hasArea);
    }

    /**
     * Whether this rect is too slim for a glyph to be made out in it. A NaN
     * edge leaves its side uncut, so it never makes the rect slim.
     */
    get isTooSlimToSee(): boolean {
        return this.right - this.left <= UNSEEN_EXTENT_PX
            || this.bottom - this.top <= UNSEEN_EXTENT_PX;
    }

    private get _hasArea(): boolean {
        return this.right > this.left && this.bottom > this.top;
    }
}
