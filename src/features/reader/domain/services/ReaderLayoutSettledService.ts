import type { BookTextDocumentRepository } from '../../../../core/book-text/domain/repositories/BookTextDocumentRepository';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { FoliateLayoutSettledListener } from '../../../../core/foliate/domain/repositories/FoliateLayoutSettledListener';
import type { ReadAloudService } from '../../../read-aloud/domain/services/ReadAloudService';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { ReadingPositionService } from '../../../reading-position/domain/services/ReadingPositionService';

/** What the container hands a `ReaderLayoutSettledService`. */
export interface ReaderLayoutSettledServiceDependencies {
    readonly foliateReaderRepository: FoliateReaderRepository;
    readonly readingAidService: ReadingAidService;
    readonly bookTextDocumentRepository: BookTextDocumentRepository;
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
    private readonly _foliateReaderRepository: FoliateReaderRepository;
    private readonly _readingAidService: ReadingAidService;
    private readonly _bookTextDocumentRepository: BookTextDocumentRepository;
    private readonly _readAloudService: ReadAloudService;
    private readonly _readingPositionService: ReadingPositionService;

    constructor({
        foliateReaderRepository,
        readingAidService,
        bookTextDocumentRepository,
        readAloudService,
        readingPositionService,
    }: ReaderLayoutSettledServiceDependencies) {
        this._foliateReaderRepository = foliateReaderRepository;
        this._readingAidService = readingAidService;
        this._bookTextDocumentRepository = bookTextDocumentRepository;
        this._readAloudService = readAloudService;
        this._readingPositionService = readingPositionService;
    }

    async onLayoutSettledAsync(): Promise<void> {
        this._readingAidService.handleLayoutSettled();
        this._bookTextDocumentRepository.forgetJudgements();
        try {
            await this._readAloudService.remeasureAsync();
        } finally {
            // Sent even when the measurement fails, or the page-turn
            // animation keeps the capture of the old layout.
            await this._foliateReaderRepository.waitForPaintCommitAsync();
            this._readingPositionService.tellLayoutSettled();
        }
    }
}
