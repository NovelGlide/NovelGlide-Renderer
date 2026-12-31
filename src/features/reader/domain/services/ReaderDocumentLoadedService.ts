import type { FoliateDocumentLoadedListener } from '../../../../core/foliate/domain/repositories/FoliateDocumentLoadedListener';
import type { FormulaService } from '../../../formula/domain/services/FormulaService';
import type { HighlightService } from '../../../highlight/domain/services/HighlightService';
import type { ImageTapService } from '../../../image-tap/domain/services/ImageTapService';
import type { LookupService } from '../../../lookup/domain/services/LookupService';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { TextStyleService } from '../../../text-style/domain/services/TextStyleService';
import type { WideContentTapService } from '../../../wide-content/domain/services/WideContentTapService';

/**
 * What the reader does to every section document as it loads, on screen,
 * preloaded or kept for read-aloud alike, in the order foliate's document
 * needs: the listeners first, then the text style and the reading aid's
 * room, both before the first layout, and the colours of its formulas last.
 */
export class ReaderDocumentLoadedService implements FoliateDocumentLoadedListener {
    constructor(
        private readonly _imageTapService: ImageTapService,
        private readonly _wideContentTapService: WideContentTapService,
        private readonly _highlightService: HighlightService,
        private readonly _lookupService: LookupService,
        private readonly _textStyleService: TextStyleService,
        private readonly _readingAidService: ReadingAidService,
        private readonly _formulaService: FormulaService,
    ) {}

    onDocumentLoaded(doc: Document): void {
        this._imageTapService.attachToDoc(doc);
        this._wideContentTapService.attachToDoc(doc);
        this._highlightService.attachSelectionListener(doc);
        this._highlightService.attachTapListener(doc);
        this._lookupService.attachTapListener(doc);
        this._textStyleService.applyStyleOnLoad(doc);
        // The reading aid reserves its room on a doc as it loads, before
        // the first layout, so no layout settle is started.
        this._readingAidService.applySpacingOnLoad(doc);
        // The book's stylesheets are read now, so their colours are known.
        this._formulaService.redrawStyledFormulas(doc);
    }
}
