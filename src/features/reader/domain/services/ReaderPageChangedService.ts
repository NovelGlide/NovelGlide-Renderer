import type { FoliatePageChangedListener } from '../../../../core/foliate/domain/repositories/FoliatePageChangedListener';
import type { ReadAloudService } from '../../../read-aloud/domain/services/ReadAloudService';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { TextMarkService } from '../../../text-mark/domain/services/TextMarkService';

/** What the container hands a `ReaderPageChangedService`. */
export interface ReaderPageChangedServiceDependencies {
    readonly readAloudService: ReadAloudService;
    readonly textMarkService: TextMarkService;
    readonly readingAidService: ReadingAidService;
}

/** What the reader does once the view in viewport relocates and the column width is corrected. */
export class ReaderPageChangedService implements FoliatePageChangedListener {
    private readonly _readAloudService: ReadAloudService;
    private readonly _textMarkService: TextMarkService;
    private readonly _readingAidService: ReadingAidService;

    constructor({
        readAloudService,
        textMarkService,
        readingAidService,
    }: ReaderPageChangedServiceDependencies) {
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
