import type { Overlayer } from '@foliate/overlayer.js';

import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import type { TextMarkColorRepository } from '../repositories/TextMarkColorRepository';
import type { TextMarkHostRepository } from '../repositories/TextMarkHostRepository';
import type { TextMarkLayerEnum } from '../entities/TextMarkLayerEnum';
import { TextMarkReadingAidAreasEntity } from '../entities/TextMarkReadingAidAreasEntity';
import { TextMarkLayerMarksEntity } from '../entities/TextMarkLayerMarksEntity';
import type { TextMarkRangeEntity } from '../entities/TextMarkRangeEntity';
import type { TextMarkStyleEnum } from '../entities/TextMarkStyleEnum';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { TextMarkDrawingRepository } from '../repositories/TextMarkDrawingRepository';

/**
 * Marks over the book's text, layer by layer: keeps the ranges each layer
 * marks and shows them in every loaded document of their sections, the ones
 * in view, preloaded and kept for a voice alike. New drawing over the text
 * goes through here.
 *
 * Inbound (Flutter → renderer):
 * - `setPageColor` (a CSS colour): the page colour Flutter paints behind the
 *   transparent WebView, written as `--reader-page-color` on the outer page's
 *   root and on the root of each section document a mark is drawn in or a
 *   page change finds loaded. A mark that inverts what is under it needs the
 *   page colour inside the WebView: a blend there never reaches what Flutter
 *   paints. Only the frame of a document a mark is drawn in reads the outer root's
 *   variable (`TextMarkDrawingRepository`), so the WebView stays transparent elsewhere
 *   and a theme change leaves no seam there. The solid colour behind the
 *   marked text is chosen from the section document's own: a frame's document
 *   inherits no variable of the outer page.
 * - `setMarkOutlineColor` (a CSS colour): the colour of every mark drawn as an
 *   outline, darker or lighter where it can't be made out on the page.
 */
export class TextMarkService {
    /** What the reading aid draws beside the text, read on every draw. */
    private readonly _readingAidAreas: TextMarkReadingAidAreasEntity;

    private readonly _layerMarksMap = new Map<TextMarkLayerEnum, TextMarkLayerMarksEntity>();

    /**
     * The documents each layer is painted in, so a page change paints only
     * the documents loaded since: finding a range in a chapter of ten thousand
     * paragraphs is slow enough to more than double the time a page turn takes.
     */
    private readonly _drawnDocumentsMap = new Map<TextMarkLayerEnum, WeakSet<Document>>();

    /** The page colour last written; null until Flutter sends one. */
    private _pageColor: string | null = null;

    private readonly _pageColorListeners: (() => void)[] = [];

    /** Whether the marks are about to be coloured again. */
    private _isRecolorPending: boolean = false;

    constructor(
        private readonly _textMarkHostRepository: TextMarkHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _readingAidService: ReadingAidService,
        private readonly _textMarkDrawingRepository: TextMarkDrawingRepository,
        private readonly _textMarkColorRepository: TextMarkColorRepository,
    ) {
        this._readingAidAreas = new TextMarkReadingAidAreasEntity(
            () => this._readingAidService.isDrawingZhuyinInDocument,
            (doc) => this._readingAidService.findAboveReadingBoxes(doc),
            (glyphBox, baseFontSize, letterSpacing) => this._readingAidService
                .findZhuyinColumnBox(glyphBox, baseFontSize, letterSpacing),
        );
        this._readingAidService.addReadingsAddedListener((doc) => this.redrawLayersInDocument(doc));
        this._textMarkHostRepository.listenPageColor(this._applyPageColor.bind(this));
        this._textMarkHostRepository.listenOutlineColor((color) => {
            this._textMarkDrawingRepository.writeOutlineColorOnPage(color);
            this._recolorMarks();
        });
    }

    /** The page colour Flutter paints; null until it sends one. */
    get pageColor(): SharedCssColorEntity | null {
        return this._pageColor === null ? null : new SharedCssColorEntity(this._pageColor);
    }

    /** Has [listener] called on each new page colour, before the marks are drawn again by it. */
    addPageColorListener(listener: () => void): void {
        this._pageColorListeners.push(listener);
    }

    /**
     * Takes [color] as the page colour. The frame of a marked document reads
     * the variable, but the solid colour behind the marked text is chosen when
     * it's drawn, so every layer is drawn again, which writes the colour on the
     * documents that have one. The others get it when a mark is drawn in them:
     * a theme change fades, so a colour comes on every frame, and writing it on
     * a root recalculates the styles of the whole chapter.
     */
    private _applyPageColor(color: string): void {
        // Flutter sends the theme again on every window size change.
        if (color === this._pageColor) {
            return;
        }
        this._pageColor = color;
        this._textMarkDrawingRepository.writePageColorOnPage(color);
        for (const listener of this._pageColorListeners) {
            listener();
        }
        this.redrawLayers();
    }

    /**
     * Writes the page colour on the root of [doc], unless none has come.
     * Nothing records which roots hold it: the root itself does, and writing
     * the same value again costs WebKit no style work.
     */
    private _writePageColorOnDocument(doc: Document): void {
        if (this._pageColor === null) {
            return;
        }
        this._textMarkDrawingRepository.writePageColorOnDocument(doc, this._pageColor);
    }

    /** Marks [ranges] with [layer], shown in [style], in place of what it marked. */
    setLayerRanges(
        layer: TextMarkLayerEnum,
        ranges: readonly TextMarkRangeEntity[],
        style: TextMarkStyleEnum,
    ): void {
        this.clearLayer(layer);
        const marks = new TextMarkLayerMarksEntity(ranges, style);
        this._layerMarksMap.set(layer, marks);
        const contents = this._foliateReaderRepository.getAllLoadedContents();
        for (const { index, doc, overlayer } of contents) {
            this._paintLayerInDocument(layer, marks, index, doc, overlayer);
        }
        this._recolorMarks();
    }

    /** Erases [layer] from every loaded document. */
    clearLayer(layer: TextMarkLayerEnum): void {
        const marks = this._layerMarksMap.get(layer);
        // A layer never set, or cleared already, shows nothing to erase.
        if (marks === undefined) {
            return;
        }
        this._layerMarksMap.delete(layer);
        this._drawnDocumentsMap.delete(layer);
        const contents = this._foliateReaderRepository.getAllLoadedContents();
        for (const { index, doc, overlayer } of contents) {
            this._textMarkDrawingRepository.eraseLayerFromDocument(
                layer,
                marks.style,
                marks.findRangesInSection(index),
                doc,
                overlayer,
            );
        }
        this._recolorMarks();
    }

    /**
     * Writes the page colour on every loaded document, and draws
     * each layer in the loaded documents it is not yet recorded as drawn in.
     * A document that could not be painted is not recorded, so it is tried
     * again.
     */
    drawInNewlyLoadedDocuments(): void {
        const loadedContents = this._foliateReaderRepository.getAllLoadedContents();
        for (const { doc } of loadedContents) {
            this._writePageColorOnDocument(doc);
        }
        this._layerMarksMap.forEach((marks, layer) => {
            const drawnDocuments = this._findOrCreateDrawnDocuments(layer);
            for (const { index, doc, overlayer } of loadedContents) {
                if (!drawnDocuments.has(doc)) {
                    this._paintLayerInDocument(layer, marks, index, doc, overlayer);
                }
            }
        });
    }

    /**
     * Adds each layer drawn in [doc] again, so it sits over what was added
     * there since: the zhuyin the reading aid draws is inverted with the
     * read-aloud sentence only from under the mark, and foliate
     * stacks its drawings in the order added.
     */
    redrawLayersInDocument(doc: Document): void {
        const content = this._foliateReaderRepository.getAllLoadedContents()
            .find((loaded) => loaded.doc === doc);
        // The reading aid awaits its dictionaries before adding the readings;
        // the document may have been unloaded meanwhile.
        if (content === undefined) {
            return;
        }
        this._layerMarksMap.forEach((marks, layer) => {
            this._paintLayerInDocument(layer, marks, content.index, doc, content.overlayer);
        });
    }

    /**
     * Draws every mark in [doc] again, those of the other features too, in the same
     * order: what is behind the text has changed, and a mark is drawn apart over each
     * background.
     */
    redrawMarksInDocument(doc: Document): void {
        this._foliateReaderRepository.getAllLoadedContents()
            .find((loaded) => loaded.doc === doc)
            ?.overlayer?.redraw();
    }

    /**
     * Draws every layer again in every loaded document, and colours the marks the other
     * features draw again: the solid colour behind the marked text, a fill and
     * a line depend on the page's and the text's colours.
     */
    redrawLayers(): void {
        for (const { doc } of this._foliateReaderRepository.getAllLoadedContents()) {
            this.redrawLayersInDocument(doc);
        }
        this._recolorMarks();
    }

    /**
     * Colours the fills and lines on every loaded page again, each where it stands. Once
     * just before the next paint, however many colours come until then, as
     * `ReadingAidService.recolorReadings` does and for the same reason. A layer set or
     * cleared asks for it too: a negative has the frame paint the page the fills blend with.
     */
    private _recolorMarks(): void {
        if (this._isRecolorPending) {
            return;
        }
        this._isRecolorPending = true;
        this._textMarkColorRepository.recolorBeforeNextPaint(() => {
            this._isRecolorPending = false;
            this._textMarkColorRepository.recolorMarks(
                this._foliateReaderRepository.getAllLoadedContents()
                    .flatMap(({ overlayer }) => overlayer ?? []),
            );
        });
    }

    private _paintLayerInDocument(
        layer: TextMarkLayerEnum,
        marks: TextMarkLayerMarksEntity,
        sectionIndex: number,
        doc: Document,
        overlayer: Overlayer | undefined,
    ): void {
        const sectionRanges = marks.findRangesInSection(sectionIndex);
        // A document foliate has given no overlayer yet cannot be painted.
        if (sectionRanges.length > 0 && overlayer !== undefined) {
            // A preloaded or voice document loaded since the last page change
            // is drawn in before a page change writes the colour there.
            this._writePageColorOnDocument(doc);
            this._textMarkDrawingRepository.paintLayerInDocument(
                layer,
                marks.style,
                sectionRanges,
                doc,
                overlayer,
                this._readingAidAreas,
            );
            this._findOrCreateDrawnDocuments(layer).add(doc);
        }
    }

    /**
     * The documents [layer] is drawn in; `clearLayer` drops them, so a layer
     * set anew starts from none.
     */
    private _findOrCreateDrawnDocuments(layer: TextMarkLayerEnum): WeakSet<Document> {
        const drawnDocuments = this._drawnDocumentsMap.get(layer);
        if (drawnDocuments !== undefined) {
            return drawnDocuments;
        }
        const newDrawnDocuments = new WeakSet<Document>();
        this._drawnDocumentsMap.set(layer, newDrawnDocuments);
        return newDrawnDocuments;
    }
}
