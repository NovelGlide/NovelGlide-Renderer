import type { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';

/** The contrast below which a text's colour is adjusted. */
const MIN_CONTRAST = 4.5;

/**
 * The contrast an adjusted colour is given: a marked text stands on the mark's fill,
 * which is closer to it than the page is, and still needs the least.
 */
const CLEAR_CONTRAST = 7;

/** The contrast the read-aloud mark asks of a text once inverted, over black or white. */
const CLEAR_INVERTED_CONTRAST = 7;

/** The alpha from which a book's background counts as solid: a picture's is an average. */
const MIN_SOLID_ALPHA = 0.99;

/**
 * The colours one group of a document's texts has from the book: the one of the
 * text and the one behind it. It says which colour the reader sees that text in.
 */
export class TextStyleTextColorEntity {
    constructor(
        /** The colour the book gives the text; null when it gives none. */
        private readonly _bookColor: SharedCssColorEntity | null,
        /** What the book paints behind the text; transparent where the reader's page shows. */
        private readonly _backdropColor: SharedCssColorEntity,
    ) {}

    /**
     * The text's colour where the reader's own is [fontColor] and their page is
     * [pageColor], null until that is known; null for the reader's own.
     *
     * A book that sets both the text and a solid background keeps its text. Any other
     * text keeps the book's colour, or takes the reader's where there is none, as
     * long as it can be read there. Else a black, white or grey one takes the
     * reader's, or black or white where that can't be read either, and any other
     * keeps its hue and gets darker or lighter.
     */
    chooseColor(
        fontColor: SharedCssColorEntity,
        pageColor: SharedCssColorEntity | null,
    ): SharedCssColorEntity | null {
        const isSolid = this._backdropColor.alpha >= MIN_SOLID_ALPHA;
        if (this._bookColor !== null && isSolid) {
            return this._bookColor;
        }
        // The reader's text colour is chosen for the reader's page.
        const isOnReaderPage = this._backdropColor.isFullyTransparent;
        if (this._bookColor === null && isOnReaderPage) {
            return null;
        }
        if (pageColor === null && !isSolid) {
            return this._bookColor;
        }
        const behind = this._buildBehind(pageColor);
        const textColor = this._bookColor ?? fontColor;
        if (this._isReadableOn(textColor, behind)) {
            return this._bookColor;
        }
        if (!textColor.isGrey) {
            return textColor.buildOver(behind).findClearTowards(
                behind.findClearestEnd(),
                (color) => this._isClearOn(color, behind),
            );
        }
        return isOnReaderPage || this._isReadableOn(fontColor, behind)
            ? null
            : behind.findClearestEnd();
    }

    /**
     * What the reader sees behind the text where their page is [pageColor]; null
     * where that shows and isn't known yet.
     */
    findShownBackdrop(pageColor: SharedCssColorEntity | null): SharedCssColorEntity | null {
        return pageColor === null && this._backdropColor.alpha < MIN_SOLID_ALPHA
            ? null
            : this._buildBehind(pageColor);
    }

    private _buildBehind(pageColor: SharedCssColorEntity | null): SharedCssColorEntity {
        return pageColor === null
            ? this._backdropColor
            : this._backdropColor.buildOver(pageColor);
    }

    /** Whether [textColor] can be read on [behind]; true for a colour that can't be compared. */
    private _isReadableOn(
        textColor: SharedCssColorEntity,
        behind: SharedCssColorEntity,
    ): boolean {
        const contrast = textColor.rgb === null
            ? null
            : textColor.buildOver(behind).measureContrastWith(behind);
        return contrast === null || contrast >= MIN_CONTRAST;
    }

    /** Whether [color] is clear on [behind], and still is on one of the read-aloud mark's. */
    private _isClearOn(color: SharedCssColorEntity, behind: SharedCssColorEntity): boolean {
        // Asked only of shades on the way to black or white, which all can be read.
        const negative = color.buildNegative()!;
        const invertedContrast = negative.measureContrastWith(negative.findClearestEnd()) ?? 0;
        return (color.measureContrastWith(behind) ?? 0) >= CLEAR_CONTRAST
            && invertedContrast >= CLEAR_INVERTED_CONTRAST;
    }
}
