import type { FoliatePageLandedListener } from '../../../../core/foliate/domain/repositories/FoliatePageLandedListener';
import type { PageNumberService } from '../../../page-number/domain/services/PageNumberService';
import type { ScreenReaderService } from '../../../screen-reader/domain/services/ScreenReaderService';

/**
 * What the reader does once a view, in viewport or not, landed on a page: the
 * page gets its number, which a screen reader is then told of with the rest.
 */
export class ReaderPageLandedService implements FoliatePageLandedListener {
    constructor(
        private readonly _pageNumberService: PageNumberService,
        private readonly _screenReaderService: ScreenReaderService,
    ) {}

    onPageLanded(doc: Document): void {
        this._pageNumberService.numberPage(doc);
        this._screenReaderService.sendPages();
    }
}
