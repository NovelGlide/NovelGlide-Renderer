import type { FoliatePreloadedPageEntity } from '../../../../core/foliate/domain/entities/FoliatePreloadedPageEntity';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { HighlightService } from '../../../highlight/domain/services/HighlightService';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { SearchService } from '../../../search/domain/services/SearchService';
import type { TextMarkService } from '../../../text-mark/domain/services/TextMarkService';
import type { PagePreloadHostRepository } from '../repositories/PagePreloadHostRepository';

/**
 * Shows Flutter a page near the one in view, looking as it will once the
 * reader turns to it, for as long as Flutter takes to photograph it. The
 * picture is Flutter's; none passes through here.
 */
export class PagePreloadService {
    constructor(
        private readonly _pagePreloadHostRepository: PagePreloadHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _highlightService: HighlightService,
        private readonly _searchService: SearchService,
        private readonly _readingAidService: ReadingAidService,
        private readonly _textMarkService: TextMarkService,
    ) {
        this._pagePreloadHostRepository.listenShowPreloadedPage(this._showAsync.bind(this));
        this._pagePreloadHostRepository.listenHidePreloadedPage(this._hideAsync.bind(this));
    }

    /** Every request is answered once, also when showing the page fails. */
    private async _showAsync(requestId: string, pageOffset: number): Promise<void> {
        try {
            // Flutter covers the page in view meanwhile, which would hide the
            // selection. It asks again once the selection is gone.
            const page = this._highlightService.isTextSelected
                ? null
                : await this._foliateReaderRepository.showPreloadedPageAsync(pageOffset);
            if (page !== null) {
                await this._drawMarksAsync(page);
                this._pagePreloadHostRepository
                    .sendPreloadedPageShown(requestId, page.cfi, page.chapterCurrentPage);
                return;
            }
        } catch (e) {
            console.error('[PagePreload] showing failed:', e);
            await this._putPageAwayAsync();
        }
        this._pagePreloadHostRepository.sendPreloadedPageMissing(requestId);
    }

    /** Answered also when it fails: Flutter takes no other picture until then. */
    private async _hideAsync(requestId: string): Promise<void> {
        await this._putPageAwayAsync();
        this._pagePreloadHostRepository.sendPreloadedPageHidden(requestId);
    }

    private async _putPageAwayAsync(): Promise<void> {
        try {
            await this._foliateReaderRepository.hidePreloadedPageAsync();
        } catch (e) {
            console.error('[PagePreload] putting it away failed:', e);
        }
    }

    /**
     * Draws what is drawn over the text once a page is in view, in the order
     * it is drawn there: a view off-screen is given none of it.
     */
    private async _drawMarksAsync({ view }: FoliatePreloadedPageEntity): Promise<void> {
        await this._highlightService.drawOnPreloadedPageAsync(view);
        this._searchService.drawOnPreloadedPage(view);
        this._textMarkService.drawInNewlyLoadedDocuments();
        await this._readingAidService.annotatePreloadedPageAsync(view);
    }
}
