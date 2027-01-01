import type { BookTextDocumentRepository } from '../../../../core/book-text/domain/repositories/BookTextDocumentRepository';
import type { FoliateLayoutSettledListener } from '../../../../core/foliate/domain/repositories/FoliateLayoutSettledListener';
import type { FoliateViewportSizeEntity } from '../../../../core/foliate/domain/entities/FoliateViewportSizeEntity';
import type { ReadAloudService } from '../../../read-aloud/domain/services/ReadAloudService';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { WideContentShrinkService } from '../../../wide-content/domain/services/WideContentShrinkService';
import type { ReadingPositionService } from '../../../reading-position/domain/services/ReadingPositionService';
import type { ScreenReaderService } from '../../../screen-reader/domain/services/ScreenReaderService';
import type { TextStyleService } from '../../../text-style/domain/services/TextStyleService';

/**
 * What the reader does once a re-layout settled. The sections out of view take
 * the new text style first and the book's own readings are aligned, then the wide
 * content takes its final size, as everything else is placed on the page they
 * leave. The reading aid's readings are drawn again, the read text is judged again
 * in the new layout, and the read-aloud sentence is brought back into view and
 * measured again, all before
 * `layoutSettled`: Flutter captures the page again
 * on it, and that capture must show the page the sentence was brought to. What a
 * screen reader reads is measured last, where everything stays.
 */
export class ReaderLayoutSettledService implements FoliateLayoutSettledListener {
    constructor(
        private readonly _textStyleService: TextStyleService,
        private readonly _wideContentShrinkService: WideContentShrinkService,
        private readonly _readingAidService: ReadingAidService,
        private readonly _bookTextDocumentRepository: BookTextDocumentRepository,
        private readonly _readAloudService: ReadAloudService,
        private readonly _readingPositionService: ReadingPositionService,
        private readonly _screenReaderService: ScreenReaderService,
    ) {}

    async onLayoutSettledAsync(viewportSize: FoliateViewportSizeEntity): Promise<void> {
        try {
            this._textStyleService.handleLayoutSettled();
            this._wideContentShrinkService.handleLayoutSettled();
            this._readingAidService.handleLayoutSettled();
            this._bookTextDocumentRepository.forgetJudgements();
            await this._readAloudService.remeasureAsync();
        } finally {
            // Sent even when one of them fails, or the host keeps the capture
            // of the old layout, or its cover over the page.
            this._readingPositionService.tellLayoutSettled(viewportSize);
            this._screenReaderService.sendPages();
        }
    }
}
