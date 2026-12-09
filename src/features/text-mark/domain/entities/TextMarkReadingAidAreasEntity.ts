/**
 * What the reading aid draws beside the text, as the negative of a mark
 * asks for it on every draw: the answers change with the aid's switch,
 * mode and the readings it last drew, so they are read through the
 * functions `TextMarkService` builds over `ReadingAidService`, never kept.
 */
export class TextMarkReadingAidAreasEntity {
    constructor(
        private readonly _readIsDrawingZhuyin: () => boolean,
        private readonly _findAboveReadingBoxes: (doc: Document) => DOMRect[],
        private readonly _findZhuyinColumnBox: (
            glyphBox: DOMRect,
            baseFontSize: number,
            letterSpacing: number,
        ) => DOMRect,
    ) {}

    /** Whether the aid draws zhuyin now: a mark then reaches over its column. */
    get isDrawingZhuyinInDocument(): boolean {
        return this._readIsDrawingZhuyin();
    }

    /** The boxes of the readings the aid drew above the text of [doc], cut out of the mark. */
    findAboveReadingBoxes(doc: Document): DOMRect[] {
        return this._findAboveReadingBoxes(doc);
    }

    /** The zhuyin column beside a character whose box is [glyphBox]. */
    findZhuyinColumnBox(glyphBox: DOMRect, baseFontSize: number, letterSpacing: number): DOMRect {
        return this._findZhuyinColumnBox(glyphBox, baseFontSize, letterSpacing);
    }
}
