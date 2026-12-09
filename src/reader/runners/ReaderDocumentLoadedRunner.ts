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
        this._imageTapService.attachToDoc(doc, this._foliateBridge.isFixedLayout);
        this._highlightService.attachSelectionListener(doc);
        this._lookupService.attachTapListener(doc);
        // A fixed-layout page is shown as the book drew it: no text style to
        // write and no room to reserve for the reading aid (gotcha #43). It
        // keeps the listeners above, and the services behind them work on its
        // overlayer and its scaled frame as on any page.
        if (this._foliateBridge.isFixedLayout) {
            return;
        }
        this._textStyleService.applyStyleOnLoad(doc);
        // The reading aid reserves its room on a doc as it loads, before
        // the first layout, so no layout settle is started.
        this._readingAidService.applySpacingOnLoad(doc);
    }
}
