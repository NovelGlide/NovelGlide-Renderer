import type { BookOpenService } from '../../book-open/BookOpenService';
import type { FoliateBridge } from '../../foliate/FoliateBridge';
import type { FoliateActiveSectionLoadedListener } from '../../foliate/runners/FoliateActiveSectionLoadedListener';
import type { FootnoteService } from '../../footnote/FootnoteService';
import type { HighlightService } from '../../highlight/HighlightService';
import type { ReadingAidService } from '../../reading-aid/ReadingAidService';
import type { TextStyleService } from '../../text-style/TextStyleService';

/** What the container hands a `ReaderActiveSectionLoadedRunner`. */
export interface ReaderActiveSectionLoadedRunnerDependencies {
    readonly foliateBridge: FoliateBridge;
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
export class ReaderActiveSectionLoadedRunner implements FoliateActiveSectionLoadedListener {
    private readonly _foliateBridge: FoliateBridge;
    private readonly _textStyleService: TextStyleService;
    private readonly _bookOpenService: BookOpenService;
    private readonly _highlightService: HighlightService;
    private readonly _footnoteService: FootnoteService;
    private readonly _readingAidService: ReadingAidService;

    constructor({
        foliateBridge,
        textStyleService,
        bookOpenService,
        highlightService,
        footnoteService,
        readingAidService,
    }: ReaderActiveSectionLoadedRunnerDependencies) {
        this._foliateBridge = foliateBridge;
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
        // A fixed-layout page has no overlayer for the highlights and the
        // reading aid, no note to open a sheet for and no text to judge a
        // script from (gotcha #43).
        if (this._foliateBridge.isFixedLayout) {
            return;
        }

        // Attach the highlight + footnote listeners to the active view
        // (and only the active view). Both calls are idempotent — a
        // re-attach on swap is a no-op for the per-view listener step
        // but updates each service's view reference, and the highlight
        // attach also re-syncs the section's highlights so swap-in
        // covers the case where create-overlay already fired during
        // preload with no listener attached.
        this._highlightService.attachToView(this._foliateBridge.view);
        this._footnoteService.attachToView(this._foliateBridge.view);

        // Report the book's Han script (Hant/Hans/unknown) to Dart so it can
        // resolve the 'auto' reading mode. Runs regardless of the aid toggle —
        // Dart needs it before the aid is enabled — and is idempotent per book.
        this._readingAidService.reportBookScript(doc);

        // Reading-aid overlay pass for the active section. No-op when the
        // aid is off; idempotent per Document via the service's WeakSet.
        // Draws phonetic readings onto foliate's SVG overlay layer only —
        // the section content DOM is never mutated (CFI-safe).
        this._readingAidService
            .annotateActive(this._foliateBridge.view, doc);
    }
}
