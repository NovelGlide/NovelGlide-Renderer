import type { Overlayer } from '@foliate/overlayer.js';

import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { TextMarkHostRepository } from '../repositories/TextMarkHostRepository';
import type { TextMarkLayerEnum } from '../entities/TextMarkLayerEnum';
import { TextMarkReadingAidAreasEntity } from '../entities/TextMarkReadingAidAreasEntity';
import { TextMarkLayerMarksEntity } from '../entities/TextMarkLayerMarksEntity';
import type { TextMarkRangeEntity } from '../entities/TextMarkRangeEntity';
import type { TextMarkStyleEnum } from '../entities/TextMarkStyleEnum';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import { TEXT_MARK_PAGE_COLOR_VARIABLE } from '../entities/TextMarkPageColorVariable';
import type { TextMarkDrawingRepository } from '../repositories/TextMarkDrawingRepository';

/** What the container hands a `TextMarkService`. */
export interface TextMarkServiceDependencies {
    readonly textMarkHostRepository: TextMarkHostRepository;
    readonly foliateReaderRepository: FoliateReaderRepository;
    readonly readingAidService: ReadingAidService;
    readonly textMarkDrawingRepository: TextMarkDrawingRepository;
}

/**
 * Marks over the book's text, layer by layer: keeps the ranges each layer
 * marks and shows them in every loaded document of their sections, the ones
 * in view, preloaded and kept for a voice alike. New drawing over the text
 * goes through here.
 *
 * Inbound (Flutter → renderer):
 * - `setPageColor` (a CSS colour): the page colour Flutter paints behind the
 *   transparent WebView, written as `--reader-page-color` on the outer page's
 *   root and on the root of each loaded section document. A mark that
 *   inverts what is under it needs the page colour inside the WebView: a
 *   blend there never reaches what Flutter paints. Only
 *   the frame of a document a mark is drawn in reads the outer root's
 *   variable (`TextMarkDrawingRepository`), so the WebView stays transparent elsewhere
 *   and a theme change leaves no seam there. The stroke around the marked
 *   text reads the section document's own: a frame's document inherits no
 *   variable of the outer page.
 */
export class TextMarkService {
    private readonly _foliateReaderRepository: FoliateReaderRepository;
    private readonly _readingAidService: ReadingAidService;

    private readonly _textMarkDrawingRepository: TextMarkDrawingRepository;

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

    constructor({
        textMarkHostRepository,
        foliateReaderRepository,
        readingAidService,
        textMarkDrawingRepository,
    }: TextMarkServiceDependencies) {
        this._foliateReaderRepository = foliateReaderRepository;
        this._readingAidService = readingAidService;
        this._textMarkDrawingRepository = textMarkDrawingRepository;
        this._readingAidAreas = new TextMarkReadingAidAreasEntity(
            () => readingAidService.isDrawingZhuyinInDocument,
            (doc) => readingAidService.findAboveReadingBoxes(doc),
            (glyphBox, baseFontSize, letterSpacing) => readingAidService
                .findZhuyinColumnBox(glyphBox, baseFontSize, letterSpacing),
        );
        this._readingAidService.addReadingsAddedListener((doc) => this.redrawLayersInDocument(doc));
        textMarkHostRepository.listenPageColor(
            this._onSetPageColor.bind(this),
            () => console.warn('setPageColor: malformed payload'),
        );
    }

    /**
     * Takes [color] as the page colour. Only the variables
     * change: the frame and the stroke of a marked document read them, and a
     * blend is worked out when the page is composited, so nothing is drawn
     * again.
     */
    private _onSetPageColor(color: string): void {
        // Flutter sends the theme again on every window size change.
        if (color === this._pageColor) {
            return;
        }
        this._pageColor = color;
        document.documentElement.style.setProperty(TEXT_MARK_PAGE_COLOR_VARIABLE, color);
        for (const { doc } of this._foliateReaderRepository.getAllLoadedContents()) {
            this._writePageColorOnDocument(doc);
        }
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
        doc.documentElement.style.setProperty(TEXT_MARK_PAGE_COLOR_VARIABLE, this._pageColor);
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
            this._paintLayerInDocument(layer, marks, index, doc, overlayer ?? null);
        }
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
                marks.findRangesInSection(index),
                doc,
                overlayer ?? null,
                this._readingAidAreas,
            );
        }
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
                    this._paintLayerInDocument(layer, marks, index, doc, overlayer ?? null);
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
            this._paintLayerInDocument(layer, marks, content.index, doc, content.overlayer ?? null);
        });
    }

    private _paintLayerInDocument(
        layer: TextMarkLayerEnum,
        marks: TextMarkLayerMarksEntity,
        sectionIndex: number,
        doc: Document,
        overlayer: Overlayer | null,
    ): void {
        const sectionRanges = marks.findRangesInSection(sectionIndex);
        if (sectionRanges.length > 0
            && this._textMarkDrawingRepository.canPaintInDocument(overlayer)) {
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
