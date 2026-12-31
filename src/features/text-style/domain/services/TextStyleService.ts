import type { TextStyleDocumentRepository } from '../repositories/TextStyleDocumentRepository';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { TextMarkService } from '../../../text-mark/domain/services/TextMarkService';
import type { TextStyleHostRepository } from '../repositories/TextStyleHostRepository';
import { ReadingAidSpacingModeEnum } from '../../../reading-aid/domain/entities/ReadingAidSpacingModeEnum';
import { TextStyleVariablesEntity } from '../entities/TextStyleVariablesEntity';

/** The class every document's root takes while text is justified. */
const JUSTIFIED_ROOT_CLASS = 'reader-justified';

/** The class of a document the book writes readings in: all its lines get the room for them. */
const RUBY_ROOT_CLASS = 'reader-ruby';

/** The least multiple of the book's line height a reader may set. */
const MIN_LINE_HEIGHT_SCALE = 0.7;

/** The least where the lines keep room for readings: closer ones would run into them. */
const MIN_LINE_HEIGHT_SCALE_WITH_READINGS = 1;

/**
 * The reader's text style: Flutter's `setFontColor`, `setFontSize`,
 * `setLineHeightScale` and `setJustified` routes. It keeps the values and writes
 * them where `book-content.sass` reads them: on the root of every loaded
 * document when one changes, and on a document when it loads. A font size or
 * line height being dragged is written on the section in view alone, and on the
 * others once the layout settles.
 */
export class TextStyleService {
    private _fontColor: string = 'unset';
    private _fontSize: number = 16;
    private _lineHeightScale: number = 1;
    private _isJustified: boolean = false;

    /** The documents the book writes readings in, told as each loads. */
    private readonly _docsWithRuby = new WeakSet<Document>();

    /** The least line height scale last told to Flutter; null before the first section in view. */
    private _toldMinLineHeightScale: number | null = null;

    /**
     * Whether the last reflowed file in view painted a solid background of
     * its own and no image; false before one was in view. A page laid out as one is
     * no text to judge (an SVG page has no `body`), so the file before it
     * decides while it is in view.
     */
    private _hasOwnBackground: boolean = false;

    /** The text colour last written on every loaded document; null before the first time. */
    private _writtenFontColor: string | null = null;

    constructor(
        private readonly _textStyleDocumentRepository: TextStyleDocumentRepository,
        private readonly _textStyleHostRepository: TextStyleHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _readingAidService: ReadingAidService,
        private readonly _textMarkService: TextMarkService,
    ) {
        this._textStyleHostRepository.listenFontColor(this._applyFontColor.bind(this));
        this._textStyleHostRepository.listenFontSize(this._applyFontSize.bind(this));
        this._textStyleHostRepository.listenLineHeightScale(this._applyLineHeightScale.bind(this));
        this._textStyleHostRepository.listenJustified(this._applyJustified.bind(this));
    }

    /**
     * Applies the current justify state and variables to [doc] at its own
     * load time — covers preload / future-section docs that open after the
     * last broadcast. The bridge owns the slots' docs; this service owns the
     * state, read live here. Before the document's first layout, so the
     * section never lays out in the book's own font size first. A
     * fixed-layout page is shown as the book drew it, and takes nothing
     * (gotcha #43).
     */
    applyStyleOnLoad(doc: Document): void {
        if (this._foliateReaderRepository.isFixedLayoutDocument(doc)) {
            return;
        }
        this._foliateReaderRepository.applyRootClass(doc, JUSTIFIED_ROOT_CLASS, this._isJustified);
        const hasRubyReadings = this._textStyleDocumentRepository.hasRubyReadings(doc);
        if (hasRubyReadings) {
            this._docsWithRuby.add(doc);
        }
        this._foliateReaderRepository.applyRootClass(doc, RUBY_ROOT_CLASS, hasRubyReadings);
        this._textStyleDocumentRepository.writeRubyOffset(doc);
        this._textStyleDocumentRepository.exposeBookLineHeights(doc);
        this._textStyleDocumentRepository.keepBookColorOnPaintedBlocks(doc);
        this._writeVariablesOnDocument(doc, this._chooseFontColor());
        this._alignRubyReadingsOnLoadAsync(doc)
            .catch((error: unknown) => console.error(error));
    }

    /**
     * Writes the variables on every loaded document again, so each takes the
     * text colour judged from the section now in view. Judges the font colour
     * once for the whole round: judging reads a computed style, which
     * recalculates styles early when it runs between two writes. A page laid
     * out as one is shown as the book drew it: no stylesheet reads these
     * variables there (gotcha #43). A new text colour draws the marks again:
     * the solid colour behind the marked text is chosen to stand out from it.
     */
    applyStyleToLoadedDocuments(): void {
        this._writeStyleOnLoadedDocuments(this._chooseFontColor());
    }

    /** Writes the variables, [fontColor] the text colour, on every loaded document. */
    private _writeStyleOnLoadedDocuments(fontColor: string): void {
        for (const { doc } of this._foliateReaderRepository.getAllLoadedContents()) {
            if (!this._foliateReaderRepository.isFixedLayoutDocument(doc)) {
                this._writeVariablesOnDocument(doc, fontColor);
            }
        }
        if (fontColor !== this._writtenFontColor) {
            this._writtenFontColor = fontColor;
            this._textMarkService.redrawLayers();
        }
    }

    /**
     * The layout settled: the sections out of view take the font size and line
     * height a drag left on the one in view. A value written again is no change,
     * and lays nothing out. A turn into one of them before then has its own load
     * write them ({@link applyStyleToLoadedDocuments}). Then the readings the book
     * writes are aligned again in every document, as a new font size changes how
     * far they stand: measured only once each document has its size. Turning the
     * reading aid on or off settles too, and changes the least line height.
     */
    handleLayoutSettled(): void {
        this.applyStyleToLoadedDocuments();
        this.tellMinLineHeightScale();
        for (const { doc } of this._foliateReaderRepository.getAllLoadedContents()) {
            if (!this._foliateReaderRepository.isFixedLayoutDocument(doc)) {
                this._textStyleDocumentRepository.alignRubyReadings(doc);
            }
        }
    }

    /**
     * Tells Flutter how close the lines of the section in view may be set, when that
     * isn't what it was told last. A page laid out as one has no lines to set, and
     * changes nothing.
     */
    tellMinLineHeightScale(): void {
        const doc = this._foliateReaderRepository.currentContentDoc;
        if (doc === null || this._foliateReaderRepository.isFixedLayoutDocument(doc)) {
            return;
        }
        const minLineHeightScale = this._keepsReadingRoom(doc)
            ? MIN_LINE_HEIGHT_SCALE_WITH_READINGS
            : MIN_LINE_HEIGHT_SCALE;
        if (minLineHeightScale !== this._toldMinLineHeightScale) {
            this._toldMinLineHeightScale = minLineHeightScale;
            this._textStyleHostRepository.sendMinLineHeightScale(minLineHeightScale);
        }
    }

    /** Whether the lines of [doc] keep room for readings, the book's own or the reading aid's. */
    private _keepsReadingRoom(doc: Document): boolean {
        return this._docsWithRuby.has(doc)
            || this._readingAidService.findSpacingModeForDoc(doc) !== ReadingAidSpacingModeEnum.Off;
    }

    private _applyFontColor(color: string): void {
        if (color !== this._fontColor) {
            this._fontColor = color;
            // A theme change fades, so a colour comes on every frame. What the
            // section paints behind its text is not judged again for each: that
            // recalculates the styles of a whole chapter.
            this._writeStyleOnLoadedDocuments(this._findFontColor());
            // The readings capture the glyph color at annotate time, so without
            // this a dark-mode toggle leaves them in the old (now-invisible) color.
            // A colour lays nothing out again.
            this._readingAidService.recolorReadings();
        }
    }

    private _applyFontSize(fontSize: number): void {
        if (fontSize === this._fontSize) {
            return;
        }
        this._fontSize = fontSize;
        this._relayoutAfterDrag();
    }

    /**
     * Aligns the readings once [doc] is laid out, which foliate does right after it tells
     * of the load, and again once the book's own fonts are in: that layout asks for them.
     */
    private async _alignRubyReadingsOnLoadAsync(doc: Document): Promise<void> {
        await this._textStyleDocumentRepository.waitForFontsAsync(doc);
        this._textStyleDocumentRepository.alignRubyReadings(doc);
        await this._textStyleDocumentRepository.waitForFontsAsync(doc);
        this._textStyleDocumentRepository.alignRubyReadings(doc);
    }

    private _applyLineHeightScale(lineHeightScale: number): void {
        if (lineHeightScale === this._lineHeightScale) {
            return;
        }
        this._lineHeightScale = lineHeightScale;
        this._relayoutAfterDrag();
    }

    /**
     * Toggles full justification + automatic hyphenation. Stores
     * `_isJustified` FIRST (the single source of truth, alongside
     * `_fontSize` / `_lineHeightScale`), then asks the bridge to toggle
     * the `reader-justified` class on every loaded doc. Docs that load
     * later re-read this state in `applyStyleOnLoad`. The rule in
     * `book-content.sass` only matches when the class is present, so
     * toggling the root class is the entire mechanism. It moves the characters
     * along their lines, so the reading aid's overlays are held back until the
     * layout settles, as for a new font size.
     */
    private _applyJustified(isJustified: boolean): void {
        if (isJustified === this._isJustified) {
            return;
        }
        this._isJustified = isJustified;
        // A page laid out as one takes no class; only a paginator re-lays out.
        this._foliateReaderRepository.broadcastRootClass(JUSTIFIED_ROOT_CLASS, isJustified);
        const { view, isFixedLayout } = this._foliateReaderRepository;
        if (view.renderer && !isFixedLayout) {
            this._readingAidService.handleBaseStyleChanging();
            this._foliateReaderRepository.startLayoutSettleTimer();
        }
    }

    /**
     * A new font size or line height reflows the section in view at once, so the
     * text follows the drag, and the page keeps the text in view. Each tick lays
     * out every document it is written on, so the sections out of view wait for
     * the drag to end ({@link handleLayoutSettled}), and the text colour, which
     * no size changes, is not judged again: that recalculates the section's
     * styles. The reading aid's overlays are held back until the layout settles
     * too (no-op when the aid is off).
     */
    private _relayoutAfterDrag(): void {
        const { view, isFixedLayout } = this._foliateReaderRepository;
        if (!view.renderer || isFixedLayout) {
            // No section in view to follow the drag, so no settle comes either.
            this.applyStyleToLoadedDocuments();
            return;
        }
        this._foliateReaderRepository.anchorToTextInView();
        const fontColor = this._writtenFontColor ?? this._chooseFontColor();
        for (const { doc } of view.renderer.getContents()) {
            this._writeVariablesOnDocument(doc, fontColor);
        }
        this._readingAidService.handleBaseStyleChanging();
        this._foliateReaderRepository.startLayoutSettleTimer();
    }

    /**
     * Writes the reader's font size, line height and [fontColor] on the root
     * of [doc], where `book-content.sass` reads them.
     */
    private _writeVariablesOnDocument(doc: Document, fontColor: string): void {
        this._textStyleDocumentRepository.writeVariables(doc, new TextStyleVariablesEntity(
            this._fontSize,
            this._lineHeightScale,
            fontColor,
        ));
    }

    /**
     * The text colour every section takes: the reader's, unless the section in
     * view paints a solid background of its own and no image, where the book's
     * own text colour stays (`inherit`). A page laid out as one keeps the
     * judgement of the reflowed file before it.
     */
    private _chooseFontColor(): string {
        const doc = this._foliateReaderRepository.currentContentDoc;
        // Before the first file is in view there is nothing to judge.
        if (doc !== null && !this._foliateReaderRepository.isFixedLayoutDocument(doc)) {
            this._hasOwnBackground = this._readHasOwnBackground(doc);
        }
        return this._findFontColor();
    }

    /** The text colour, by what was last judged of the section in view. */
    private _findFontColor(): string {
        return this._hasOwnBackground ? 'inherit' : this._fontColor;
    }

    /** Whether [doc] paints a solid background of its own and no image. */
    private _readHasOwnBackground(doc: Document): boolean {
        const background = this._textStyleDocumentRepository.readBackground(doc);
        return background !== null
            && !background.color.isFullyTransparent
            && !background.hasImage;
    }
}
