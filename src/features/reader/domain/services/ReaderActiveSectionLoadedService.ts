import type { BookOpenService } from '../../../book-open/domain/services/BookOpenService';
import type { FoliateReaderRepositoryImpl } from '../../../../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import type { FoliateActiveSectionLoadedListener } from '../../../../core/foliate/domain/repositories/FoliateActiveSectionLoadedListener';
import type { FootnoteService } from '../../../footnote/domain/services/FootnoteService';
import type { HighlightService } from '../../../highlight/domain/services/HighlightService';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { TextStyleService } from '../../../text-style/domain/services/TextStyleService';

/** What the container hands a `ReaderActiveSectionLoadedService`. */
export interface ReaderActiveSectionLoadedServiceDependencies {
    readonly foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
    readonly textStyleService: TextStyleService;
    readonly bookOpenService: BookOpenService;
    readonly highlightService: HighlightService;
    readonly footnoteService: FootnoteService;
    readonly readingAidService: ReadingAidService;
}

/**
 * What the reader does each time the view in viewport loads a section: on
 * its own load and on every chapter swap, which replays one.
 */
export class ReaderActiveSectionLoadedService implements FoliateActiveSectionLoadedListener {
    private readonly _foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
    private readonly _textStyleService: TextStyleService;
    private readonly _bookOpenService: BookOpenService;
    private readonly _highlightService: HighlightService;
    private readonly _footnoteService: FootnoteService;
    private readonly _readingAidService: ReadingAidService;

    constructor({
        foliateReaderRepositoryImpl,
        textStyleService,
        bookOpenService,
        highlightService,
        footnoteService,
        readingAidService,
    }: ReaderActiveSectionLoadedServiceDependencies) {
        this._foliateReaderRepositoryImpl = foliateReaderRepositoryImpl;
        this._textStyleService = textStyleService;
        this._bookOpenService = bookOpenService;
        this._highlightService = highlightService;
        this._footnoteService = footnoteService;
        this._readingAidService = readingAidService;
    }

    onActiveSectionLoaded(doc: Document, index: number): void {
        // Every loaded document takes the text colour judged from the
        // section now in view.
        this._textStyleService.applyStyleToLoadedDocuments();
        this._bookOpenService.reportChapterLoadFailure(index);

        // Attach the highlight + footnote listeners to the active view
        // (and only the active view). Both calls are idempotent — a
        // re-attach on swap is a no-op for the per-view listener step
        // but updates each service's view reference, and the highlight
        // attach also re-syncs the section's highlights so swap-in
        // covers the case where create-overlay already fired during
        // preload with no listener attached.
        this._highlightService.attachToView(this._foliateReaderRepositoryImpl.view);
        this._footnoteService.attachToView(this._foliateReaderRepositoryImpl.view);

        // Report the book's Han script (Hant/Hans/unknown) to Dart so it can
        // resolve the 'auto' reading mode. Runs regardless of the aid toggle —
        // Dart needs it before the aid is enabled — and is idempotent per book.
        this._readingAidService.reportBookScript(doc);

        // A fixed-layout page is not laid out in pages the reading aid
        // draws one at a time (gotcha #43).
        if (this._foliateReaderRepositoryImpl.isFixedLayout) {
            return;
        }

        // Reading-aid overlay pass for the active section. No-op when the
        // aid is off; idempotent per Document via the service's WeakSet.
        // Draws phonetic readings onto foliate's SVG overlay layer only —
        // the section content DOM is never mutated (CFI-safe).
        this._readingAidService
            .annotateActive(this._foliateReaderRepositoryImpl.view, doc);
    }
}
