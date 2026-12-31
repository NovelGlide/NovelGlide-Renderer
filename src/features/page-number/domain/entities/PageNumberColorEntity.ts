import type { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';

/** The least contrast of a number with the page under it. */
const MIN_CONTRAST = 4.5;

/** How much of the page's colour is in the number's, palest first. */
const PAGE_SHARES = [0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.05, 0];

/** The colours a page number stands between: the text's and the page's. */
export class PageNumberColorEntity {
    constructor(
        /** The colour the section's text is shown in. */
        private readonly _textColor: SharedCssColorEntity,
        /** What is behind the text and the number, opaque; null until it is known. */
        private readonly _behindColor: SharedCssColorEntity | null,
    ) {}

    /**
     * The text's colour, as pale as it can still be read on the page. A text that
     * can't be read there itself gives a number darker or lighter than it.
     */
    chooseColor(): SharedCssColorEntity {
        const behind = this._behindColor;
        if (!behind?.rgb || this._textColor.rgb === null) {
            return this._textColor;
        }
        const textColor = this._textColor.buildOver(behind);
        return PAGE_SHARES
            .map((share) => textColor.buildMixedWith(behind, share))
            .find((color) => this._isReadableOn(color, behind))
            ?? textColor.findClearTowards(
                behind.findClearestEnd(),
                (color) => this._isReadableOn(color, behind),
            );
    }

    private _isReadableOn(color: SharedCssColorEntity, behind: SharedCssColorEntity): boolean {
        return (color.measureContrastWith(behind) ?? 0) >= MIN_CONTRAST;
    }
}
