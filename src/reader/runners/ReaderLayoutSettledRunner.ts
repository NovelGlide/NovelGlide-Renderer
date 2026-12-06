import type { BookTextReadableFinder } from '../../book-text/BookTextReadableFinder';
import type { FoliateBridge } from '../../foliate/FoliateBridge';
import type { FoliateLayoutSettledListener } from '../../foliate/runners/FoliateLayoutSettledListener';
import type { ReadAloudService } from '../../read-aloud/ReadAloudService';
import type { ReadingAidService } from '../../reading-aid/ReadingAidService';
import type { ReadingPositionService } from '../../reading-position/ReadingPositionService';

/** What the container hands a `ReaderLayoutSettledRunner`. */
export interface ReaderLayoutSettledRunnerDependencies {
    readonly foliateBridge: FoliateBridge;
    readonly readingAidService: ReadingAidService;
    readonly bookTextReadableFinder: BookTextReadableFinder;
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
export class ReaderLayoutSettledRunner implements FoliateLayoutSettledListener {
    private readonly _foliateBridge: FoliateBridge;
    private readonly _readingAidService: ReadingAidService;
    private readonly _bookTextReadableFinder: BookTextReadableFinder;
    private readonly _readAloudService: ReadAloudService;
    private readonly _readingPositionService: ReadingPositionService;

    constructor({
        foliateBridge,
        readingAidService,
        bookTextReadableFinder,
        readAloudService,
        readingPositionService,
    }: ReaderLayoutSettledRunnerDependencies) {
        this._foliateBridge = foliateBridge;
        this._readingAidService = readingAidService;
        this._bookTextReadableFinder = bookTextReadableFinder;
        this._readAloudService = readAloudService;
        this._readingPositionService = readingPositionService;
    }

    async onLayoutSettledAsync(): Promise<void> {
        this._readingAidService.handleLayoutSettled();
        this._bookTextReadableFinder.forgetJudgements();
        try {
            await this._readAloudService.remeasureAsync();
        } finally {
            // Sent even when the measurement fails, or the page-turn
            // animation keeps the capture of the old layout.
            await this._foliateBridge.waitForPaintCommitAsync();
            this._readingPositionService.tellLayoutSettled();
        }
    }
}
