import type { BookTextPictureEntity } from './BookTextPictureEntity';

/** An image is behind the text of its box when it covers this much of the box each way. */
const MIN_COVERED_SHARE = 0.5;

/** One image of an element's background, as its computed style writes it. */
export class BookTextBackgroundLayerEntity {
    constructor(
        /** The value of `background-image` for it: a `url()`, a gradient, or `none`. */
        readonly image: string,
        private readonly _repeat: string,
        private readonly _size: string,
    ) {}

    /** Whether the image is behind all of its box, whatever the box measures. */
    get isOverWholeBox(): boolean {
        return this._size === 'cover'
            || this._size === 'contain'
            || (this._isRepeatedAcross && this._isRepeatedDown);
    }

    private get _isRepeatedAcross(): boolean {
        return this._repeat !== 'repeat-y' && !this._repeat.startsWith('no-repeat');
    }

    private get _isRepeatedDown(): boolean {
        return this._repeat !== 'repeat-x' && !this._repeat.endsWith('no-repeat');
    }

    /**
     * Whether the image is behind the text of its box, [boxWidth] by [boxHeight], and
     * no ornament beside it, such as an icon or an underline: each way it repeats or
     * covers most of the box. [picture] is null for a gradient, which has no size of its own.
     */
    isBehindText(
        boxWidth: number,
        boxHeight: number,
        picture: BookTextPictureEntity | null,
    ): boolean {
        const [cssWidth, cssHeight = 'auto'] = this._size.split(' ');
        const setWidth = this._measureLength(cssWidth, boxWidth);
        const setHeight = this._measureLength(cssHeight, boxHeight);
        const width = setWidth ?? picture?.measureWidthAt(setHeight) ?? boxWidth;
        const height = setHeight ?? picture?.measureHeightAt(setWidth) ?? boxHeight;
        return (this._isRepeatedAcross || width >= boxWidth * MIN_COVERED_SHARE)
            && (this._isRepeatedDown || height >= boxHeight * MIN_COVERED_SHARE);
    }

    /** [length] in px, one in % being of [boxLength]; null for `auto`. */
    private _measureLength(length: string, boxLength: number): number | null {
        if (length === 'auto') {
            return null;
        }
        return length.endsWith('%')
            ? boxLength * (parseFloat(length) / 100)
            : parseFloat(length);
    }
}
