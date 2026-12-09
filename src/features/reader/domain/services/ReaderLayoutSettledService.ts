import type { BookTextReadableService } from '../../../../core/book-text/domain/services/BookTextReadableService';
import type { FoliateReaderRepositoryImpl } from '../../../../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import type { FoliateLayoutSettledListener } from '../../../../core/foliate/domain/repositories/FoliateLayoutSettledListener';
import type { ReadAloudService } from '../../../read-aloud/domain/services/ReadAloudService';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { ReadingPositionService } from '../../../reading-position/domain/services/ReadingPositionService';

/** What the container hands a `ReaderLayoutSettledService`. */
export interface ReaderLayoutSettledServiceDependencies {
    readonly foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
    readonly readingAidService: ReadingAidService;
    readonly bookTextReadableService: BookTextReadableService;
    readonly readAloudService: ReadAloudService;
    readonly readingPositionService: ReadingPositionService;
}

/**
 * What the reader does once a re-layout settled. The read text is judged
 * again in the new layout, and the read-aloud sentence brought back into view
 * and measured again, before `layoutSettled`: Flutter captures the page again
 * on it, and that capture must show the page the sentence was brought to, so
 * one more paint is waited for.
 */
export class ReaderLayoutSettledService implements FoliateLayoutSettledListener {
    private readonly _foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
    private readonly _readingAidService: ReadingAidService;
    private readonly _bookTextReadableService: BookTextReadableService;
    private readonly _readAloudService: ReadAloudService;
    private readonly _readingPositionService: ReadingPositionService;

    constructor({
        foliateReaderRepositoryImpl,
        readingAidService,
        bookTextReadableService,
        readAloudService,
        readingPositionService,
    }: ReaderLayoutSettledServiceDependencies) {
        this._foliateReaderRepositoryImpl = foliateReaderRepositoryImpl;
        this._readingAidService = readingAidService;
        this._bookTextReadableService = bookTextReadableService;
        this._readAloudService = readAloudService;
        this._readingPositionService = readingPositionService;
    }

    async onLayoutSettledAsync(): Promise<void> {
        this._readingAidService.handleLayoutSettled();
        this._bookTextReadableService.forgetJudgements();
        try {
            await this._readAloudService.remeasureAsync();
        } finally {
            // Sent even when the measurement fails, or the page-turn
            // animation keeps the capture of the old layout.
            await this._foliateReaderRepositoryImpl.waitForPaintCommitAsync();
            this._readingPositionService.tellLayoutSettled();
        }
    }
}
