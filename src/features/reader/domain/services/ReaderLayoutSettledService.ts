import type { BookTextDocumentRepository } from '../../../../core/book-text/domain/repositories/BookTextDocumentRepository';
import type { FoliateLayoutSettledListener } from '../../../../core/foliate/domain/repositories/FoliateLayoutSettledListener';
import type { ReadAloudService } from '../../../read-aloud/domain/services/ReadAloudService';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { WideContentShrinkService } from '../../../wide-content/domain/services/WideContentShrinkService';
import type { ReadingPositionService } from '../../../reading-position/domain/services/ReadingPositionService';

/**
 * What the reader does once a re-layout settled. The wide content takes its final
 * size first, as everything else is placed on the page it leaves. The read text is judged
 * again in the new layout, and the read-aloud sentence brought back into view
 * and measured again, before `layoutSettled`: Flutter captures the page again
 * on it, and that capture must show the page the sentence was brought to.
 */
export class ReaderLayoutSettledService implements FoliateLayoutSettledListener {
    constructor(
        private readonly _wideContentShrinkService: WideContentShrinkService,
        private readonly _readingAidService: ReadingAidService,
        private readonly _bookTextDocumentRepository: BookTextDocumentRepository,
        private readonly _readAloudService: ReadAloudService,
        private readonly _readingPositionService: ReadingPositionService,
    ) {}

    async onLayoutSettledAsync(): Promise<void> {
        this._wideContentShrinkService.handleLayoutSettled();
        this._readingAidService.handleLayoutSettled();
        this._bookTextDocumentRepository.forgetJudgements();
        try {
            await this._readAloudService.remeasureAsync();
        } finally {
            // Sent even when the measurement fails, or the page-turn
            // animation keeps the capture of the old layout.
            this._readingPositionService.tellLayoutSettled();
        }
    }
}
