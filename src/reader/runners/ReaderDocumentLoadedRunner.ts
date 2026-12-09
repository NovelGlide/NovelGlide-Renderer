import type { FoliateBridge } from '../../foliate/FoliateBridge';
import type { FoliateDocumentLoadedListener } from '../../foliate/runners/FoliateDocumentLoadedListener';
import type { HighlightService } from '../../highlight/HighlightService';
import type { ImageTapService } from '../../image-tap/ImageTapService';
import type { LookupService } from '../../lookup/LookupService';
import type { PageNavigationService } from '../../page-navigation/PageNavigationService';
import type { ReadingAidService } from '../../reading-aid/ReadingAidService';
import type { TextStyleService } from '../../text-style/TextStyleService';

/** What the container hands a `ReaderDocumentLoadedRunner`. */
export interface ReaderDocumentLoadedRunnerDependencies {
    readonly foliateBridge: FoliateBridge;
    readonly pageNavigationService: PageNavigationService;
    readonly imageTapService: ImageTapService;
    readonly highlightService: HighlightService;
    readonly lookupService: LookupService;
    readonly textStyleService: TextStyleService;
    readonly readingAidService: ReadingAidService;
}

/**
 * What the reader does to every section document as it loads, on screen,
 * preloaded or kept for read-aloud alike, in the order foliate's document
 * needs: the listeners first, then the text style and the reading aid's
 * room, both before the first layout.
 */
export class ReaderDocumentLoadedRunner implements FoliateDocumentLoadedListener {
    private readonly _foliateBridge: FoliateBridge;
    private readonly _pageNavigationService: PageNavigationService;
    private readonly _imageTapService: ImageTapService;
    private readonly _highlightService: HighlightService;
    private readonly _lookupService: LookupService;
    private readonly _textStyleService: TextStyleService;
    private readonly _readingAidService: ReadingAidService;

    constructor({
        foliateBridge,
        pageNavigationService,
        imageTapService,
        highlightService,
        lookupService,
        textStyleService,
        readingAidService,
    }: ReaderDocumentLoadedRunnerDependencies) {
        this._foliateBridge = foliateBridge;
        this._pageNavigationService = pageNavigationService;
        this._imageTapService = imageTapService;
        this._highlightService = highlightService;
        this._lookupService = lookupService;
        this._textStyleService = textStyleService;
        this._readingAidService = readingAidService;
    }

    onDocumentLoaded(doc: Document): void {
        this._pageNavigationService.attachSwipeBlocker(doc);
        // A fixed-layout page is a picture or a drawn page, not text laid out
        // by the reader: a tap on it is the reader's (a page turn, the
        // controls), never a picture to open or a word to look up, and there is
        // no overlayer to select into, no text style to write and no room to
        // reserve (gotcha #43).
        if (this._foliateBridge.isFixedLayout) {
            return;
        }
        this._imageTapService.attachToDoc(doc);
        this._highlightService.attachSelectionListener(doc);
        this._lookupService.attachTapListener(doc);
        this._textStyleService.applyStyleOnLoad(doc);
        // The reading aid reserves its room on a doc as it loads, before
        // the first layout, so no layout settle is started.
        this._readingAidService.applySpacingOnLoad(doc);
    }
}
