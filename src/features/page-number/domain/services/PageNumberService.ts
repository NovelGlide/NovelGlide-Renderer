import type { FoliatePageLandedListener } from '../../../../core/foliate/domain/repositories/FoliatePageLandedListener';
import type { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import { PageNumberColorEntity } from '../entities/PageNumberColorEntity';
import type { PageNumberHostRepository } from '../repositories/PageNumberHostRepository';
import type { PageNumberMarginRepository } from '../repositories/PageNumberMarginRepository';

/**
 * The page numbers printed in the bottom margin of a reflowed page, one for
 * each side of a spread, counted from 1 in each section. They are part of the
 * page, so every view has its own: a page raised for a page turn shows its
 * number before it is in view. Flutter's `setPageNumberFontSize` route says how
 * large they are.
 */
export class PageNumberService implements FoliatePageLandedListener {
    constructor(
        private readonly _pageNumberHostRepository: PageNumberHostRepository,
        private readonly _pageNumberMarginRepository: PageNumberMarginRepository,
    ) {
        this._pageNumberHostRepository.listenFontSize(this._applyFontSize.bind(this));
    }

    /** Numbers the page the view of [doc] now shows. */
    onPageLanded(doc: Document): void {
        const place = this._pageNumberMarginRepository.readPlace(doc);
        if (place !== null) {
            this._pageNumberMarginRepository.writeNumbers(doc, place.buildNumbers());
        }
    }

    /**
     * Gives the numbers under [doc] a colour that goes with its text, shown in
     * [textColor] on [behindColor], null until that is known.
     */
    recolorNumbers(
        doc: Document,
        textColor: SharedCssColorEntity,
        behindColor: SharedCssColorEntity | null,
    ): void {
        this._pageNumberMarginRepository.writeColor(
            doc,
            new PageNumberColorEntity(textColor, behindColor).chooseColor(),
        );
    }

    private _applyFontSize(fontSize: number): void {
        if (fontSize > 0) {
            this._pageNumberMarginRepository.writeFontSize(fontSize);
        }
    }
}
