import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { FoliateReaderRepositoryImpl } from '../../../../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import { SharedColorTransparencyDetector } from '../../../../core/shared/domain/services/SharedColorTransparencyDetector';

/** What the container hands a `TextStyleService`. */
export interface TextStyleServiceDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
    readonly foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
    readonly readingAidService: ReadingAidService;
}

/** The class every document's root takes while text is justified. */
const JUSTIFIED_ROOT_CLASS = 'reader-justified';

/**
 * The reader's text style: Flutter's `setFontColor`, `setFontSize`,
 * `setLineHeight` and `setJustified` routes. It keeps the values and writes
 * them where `book-content.sass` reads them: on the root of every loaded
 * document when one changes, and on a document when it loads.
 */
export class TextStyleService {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;
    private readonly _foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
    private readonly _readingAidService: ReadingAidService;
    private readonly _colorTransparencyDetector = new SharedColorTransparencyDetector();

    private _fontColor: string = 'unset';
    private _fontSize: number = 16;
    private _lineHeight: number = 1.5;
    private _isJustified: boolean = false;

    constructor({
        flutterChannelDataSource,
        foliateReaderRepositoryImpl,
        readingAidService,
    }: TextStyleServiceDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
        this._foliateReaderRepositoryImpl = foliateReaderRepositoryImpl;
        this._readingAidService = readingAidService;

        this._flutterChannelDataSource.register('setFontColor', this._onSetFontColor.bind(this));
        this._flutterChannelDataSource.register('setFontSize', this._onSetFontSize.bind(this));
        this._flutterChannelDataSource.register('setLineHeight', this._onSetLineHeight.bind(this));
        this._flutterChannelDataSource.register('setJustified', this._onSetJustified.bind(this));
    }

    /**
     * Applies the current justify state and variables to [doc] at its own
     * load time — covers preload / future-section docs that open after the
     * last broadcast. The bridge owns the slots' docs; this service owns the
     * state, read live here. Before the document's first layout, so the
     * section never lays out in the book's own font size first.
     */
    applyStyleOnLoad(doc: Document): void {
        this._foliateReaderRepositoryImpl.applyRootClass(doc, JUSTIFIED_ROOT_CLASS, this._isJustified);
        this._writeVariablesOnDocument(doc, this._chooseFontColor());
    }

    /**
     * Writes the variables on every loaded document again, so each takes the
     * text colour judged from the section now in view. Judges the font colour
     * once for the whole round: judging reads a computed style, which
     * recalculates styles early when it runs between two writes.
     */
    applyStyleToLoadedDocuments(): void {
        // A fixed-layout page is shown as the book drew it: no stylesheet
        // reads these variables, and an SVG page has no `body` to judge
        // the colour from (gotcha #43).
        if (this._foliateReaderRepositoryImpl.isFixedLayout) {
            return;
        }
        const fontColor = this._chooseFontColor();
        for (const { doc } of this._foliateReaderRepositoryImpl.getAllLoadedContents()) {
            this._writeVariablesOnDocument(doc, fontColor);
        }
    }

    private _onSetFontColor(color: string): void {
        if (color !== this._fontColor) {
            this._fontColor = color;
            this.applyStyleToLoadedDocuments();
            // Re-color the reading overlays: they capture the glyph color at
            // annotate time, so a dark-mode toggle must redraw them or they keep
            // the old (now-invisible) color. A colour lays nothing out again.
            this._readingAidService.redrawReadings();
        }
    }

    private _onSetFontSize(fontSize: number): void {
        if (fontSize === this._fontSize) {
            return;
        }
        this._fontSize = fontSize;
        this._relayoutAfterDrag();
    }

    private _onSetLineHeight(lineHeight: number): void {
        if (lineHeight === this._lineHeight) {
            return;
        }
        this._lineHeight = lineHeight;
        this._relayoutAfterDrag();
    }

    /**
     * Toggles full justification + automatic hyphenation. Stores
     * `_isJustified` FIRST (the single source of truth, alongside
     * `_fontSize` / `_lineHeight`), then asks the bridge to toggle
     * the `reader-justified` class on every loaded doc. Docs that load
     * later re-read this state in `applyStyleOnLoad`. The rule in
     * `book-content.sass` only matches when the class is present, so
     * toggling the root class is the entire mechanism.
     */
    private _onSetJustified(isJustified: boolean): void {
        if (isJustified === this._isJustified) {
            return;
        }
        this._isJustified = isJustified;
        if (this._foliateReaderRepositoryImpl.isFixedLayout) {
            return;
        }
        this._foliateReaderRepositoryImpl.broadcastRootClass(JUSTIFIED_ROOT_CLASS, isJustified);
        if (this._foliateReaderRepositoryImpl.view.renderer) {
            this._foliateReaderRepositoryImpl.startLayoutSettleTimer();
        }
    }

    /**
     * A new font size or line height reflows the book: written on every loaded
     * document, with the reading aid's overlays held back until the layout
     * settles (no-op when the aid is off), so a live drag keeps the per-tick
     * reflow cheap.
     */
    private _relayoutAfterDrag(): void {
        this.applyStyleToLoadedDocuments();
        if (this._foliateReaderRepositoryImpl.view.renderer && !this._foliateReaderRepositoryImpl.isFixedLayout) {
            this._readingAidService.handleBaseStyleChanging();
            this._foliateReaderRepositoryImpl.startLayoutSettleTimer();
        }
    }

    /**
     * Writes the reader's font size, line height, [fontColor] and the theme's
     * text colour on the root of [doc], where `book-content.sass` reads them.
     * The theme's colour stays the theme's while [fontColor] is `inherit`:
     * the read-aloud text is drawn in it whatever the book paints under it.
     */
    private _writeVariablesOnDocument(doc: Document, fontColor: string): void {
        const { style } = doc.documentElement;
        style.setProperty('--reader-font-size', `${this._fontSize}px`);
        style.setProperty('--reader-line-height', `${this._lineHeight}`);
        style.setProperty('--reader-font-color', fontColor);
        style.setProperty('--reader-theme-font-color', this._fontColor);
    }

    /**
     * The text colour every section takes: the reader's, unless the section in
     * view paints a solid background of its own and no image, where the book's
     * own text colour stays (`inherit`).
     */
    private _chooseFontColor(): string {
        const { currentContentDoc } = this._foliateReaderRepositoryImpl;
        if (currentContentDoc) {
            // A document whose frame is gone has no window to compute a style in.
            const computedStyle = currentContentDoc.defaultView
                ?.getComputedStyle(currentContentDoc.body);
            if (computedStyle) {
                const { backgroundColor, backgroundImage } = computedStyle;
                const hasSolidBackground = !this._colorTransparencyDetector
                    .isTransparent(backgroundColor)
                    && backgroundImage === 'none';
                if (hasSolidBackground) {
                    return 'inherit';
                }
            }
        }
        return this._fontColor;
    }
}
