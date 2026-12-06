import type { FoliatePageChangedListener } from '../../foliate/runners/FoliatePageChangedListener';
import type { ReadAloudService } from '../../read-aloud/ReadAloudService';
import type { ReadingAidService } from '../../reading-aid/ReadingAidService';
import type { TextMarkService } from '../../text-mark/TextMarkService';

/** What the container hands a `ReaderPageChangedRunner`. */
export interface ReaderPageChangedRunnerDependencies {
    readonly readAloudService: ReadAloudService;
    readonly textMarkService: TextMarkService;
    readonly readingAidService: ReadingAidService;
}

/** What the reader does once the view in viewport relocates and the column width is corrected. */
export class ReaderPageChangedRunner implements FoliatePageChangedListener {
    private readonly _readAloudService: ReadAloudService;
    private readonly _textMarkService: TextMarkService;
    private readonly _readingAidService: ReadingAidService;

    constructor({
        readAloudService,
        textMarkService,
        readingAidService,
    }: ReaderPageChangedRunnerDependencies) {
        this._readAloudService = readAloudService;
        this._textMarkService = textMarkService;
        this._readingAidService = readingAidService;
    }

    onPageChanged(): void {
        // Report the section now in view so narration can begin at the chapter
        // the reader is on (deduped inside the service; no-op when unchanged).
        this._readAloudService.reportCurrentSection();

        // A section document loaded since the marks were set has not got them yet.
        this._textMarkService.drawInNewlyLoadedDocuments();

        // Re-window the reading-aid overlays onto the new visible page (no-op when
        // the aid is off or the page didn't change). A page turn scrolls within
        // the already-laid-out section, so the readings — windowed to one page —
        // must be redrawn for the page now on screen.
        this._readingAidService.handlePageChanged();
    }
}
