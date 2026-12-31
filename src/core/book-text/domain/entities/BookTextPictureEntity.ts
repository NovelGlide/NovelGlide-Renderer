import type { SharedCssColorEntity } from '../../../shared/domain/entities/SharedCssColorEntity';

/** A picture a book paints as a background: its average colour, and its size in px. */
export class BookTextPictureEntity {
    constructor(
        readonly color: SharedCssColorEntity,
        private readonly _width: number,
        private readonly _height: number,
    ) {}

    /** Its width drawn [height] high in its own proportions; its own width for null. */
    measureWidthAt(height: number | null): number {
        return height === null ? this._width : (height * this._width) / this._height;
    }

    /** Its height drawn [width] wide in its own proportions; its own height for null. */
    measureHeightAt(width: number | null): number {
        return width === null ? this._height : (width * this._height) / this._width;
    }
}
