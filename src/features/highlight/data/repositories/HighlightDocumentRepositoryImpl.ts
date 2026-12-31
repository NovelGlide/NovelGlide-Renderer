import { Overlayer } from '@foliate/overlayer.js';
import type { OverlayerDrawFn } from '@foliate/overlayer.js';
import type { View } from '@foliate/view.js';

import type { BookTextBlockDataSource } from '../../../../core/book-text/data/data_sources/BookTextBlockDataSource';
import {
    BOOK_TEXT_DRAWN_FORMULA_SELECTOR,
} from '../../../../core/book-text/domain/entities/BookTextDrawnFormulaClass';
import type { FoliateCfiRangeEntity } from '../../../../core/foliate/domain/entities/FoliateCfiRangeEntity';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import { SHARED_TAPPED_CONTROL_SELECTOR } from '../../../../core/shared/domain/entities/SharedTappedControlSelector';
import { TextMarkRangeEntity } from '../../../text-mark/domain/entities/TextMarkRangeEntity';
import type { TextMarkColorRepository } from '../../../text-mark/domain/repositories/TextMarkColorRepository';
import type { HighlightEntity } from '../../domain/entities/HighlightEntity';
import { HighlightSelectionEntity } from '../../domain/entities/HighlightSelectionEntity';
import { HighlightTapEntity } from '../../domain/entities/HighlightTapEntity';
import type { HighlightAnnotationListener } from '../../domain/repositories/HighlightAnnotationListener';
import type { HighlightDocumentRepository } from '../../domain/repositories/HighlightDocumentRepository';

/**
 * Maps the names of the highlight styles that are lines to Overlayer draw functions;
 * any other is filled.
 */
const LINE_STYLE_MAP: Record<string, OverlayerDrawFn> = {
    underline: Overlayer.underline,
    squiggly: Overlayer.squiggly,
    strikethrough: Overlayer.strikethrough,
};

/** How wide the lines that run beside vertical text are, in px. */
const SIDE_LINE_WIDTHS: Record<string, number> = {
    underline: 2,
    squiggly: 3,
};

/** The elements that take a tap for themselves: what a tap acts on, and the pictures. */
const TAP_TAKING_SELECTOR = `${SHARED_TAPPED_CONTROL_SELECTOR}, img, image`;

/**
 * Listens to foliate's annotation events and the page's taps, and reads the
 * DOM selection. foliate's own hit test (`show-annotation`) is not used: it
 * answers the drawing on top, which under a highlight's text is the reading
 * aid's as soon as it draws a reading there.
 */
export class HighlightDocumentRepositoryImpl implements HighlightDocumentRepository {
    constructor(
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _bookTextBlockDataSource: BookTextBlockDataSource,
        private readonly _textMarkColorRepository: TextMarkColorRepository,
    ) {}

    listenAnnotations(view: View, listener: HighlightAnnotationListener): void {
        view.addEventListener('create-overlay', (e: Event) => {
            const { index } = (e as CustomEvent).detail;
            listener.onSectionOverlayCreated(view, index);
        });
        view.addEventListener('draw-annotation', (e: Event) => this._drawAnnotation(view, e, listener));
    }

    listenSelectionChanges(doc: Document, onChange: () => void): void {
        doc.addEventListener('selectionchange', () => onChange());
    }

    readSelection(doc: Document): HighlightSelectionEntity | null {
        const sel = doc.getSelection();
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
            return null;
        }
        const range = sel.getRangeAt(0);

        // A collapsed range at each end of the selection, for its CFIs; the
        // selection's own range is left as the reader made it.
        const startRange = range.cloneRange();
        startRange.collapse(true);
        const endRange = range.cloneRange();
        endRange.collapse(false);

        return new HighlightSelectionEntity(sel.toString().trim(), startRange, endRange);
    }

    clearSelection(doc: Document): void {
        doc.getSelection()?.removeAllRanges();
    }

    listenTaps(doc: Document, onTap: (tap: HighlightTapEntity) => void): void {
        // `click`, as foliate listens for: no swipe or long press ends in one.
        doc.addEventListener('click', ({ clientX, clientY, target }) => {
            const isTakenByElement = (target as Element).closest(TAP_TAKING_SELECTOR) !== null;
            onTap(new HighlightTapEntity(doc, clientX, clientY, isTakenByElement));
        });
    }

    listenMarginTaps(view: View, onTap: () => void): void {
        // No event crosses a section's iframe (gotcha #45), so a tap on the
        // text never gets here.
        view.addEventListener('click', () => onTap());
    }

    findHighlightRange(view: View, highlight: HighlightEntity): TextMarkRangeEntity | null {
        const { start, end } = this._resolveCfiRange(view, highlight);
        if (start === null || end === null) {
            return null;
        }
        return new TextMarkRangeEntity(start.index, start.anchor, end.anchor);
    }

    isOnRange(tap: HighlightTapEntity, range: TextMarkRangeEntity): boolean {
        const highlighted = range.resolveStartInDocument(tap.doc);
        this._extendRange(highlighted, range.resolveEndInDocument(tap.doc));
        return this._findHighlightableRects(highlighted).some((rect) => (
            tap.x >= rect.left && tap.x < rect.right && tap.y >= rect.top && tap.y < rect.bottom
        ));
    }

    /** Apply style + color when foliate asks to draw an annotation. */
    private _drawAnnotation(view: View, e: Event, listener: HighlightAnnotationListener): void {
        const {
            draw, annotation, doc, range,
        } = (e as CustomEvent).detail;
        const data = listener.findHighlightToDraw(annotation.value);
        if (!data) return;

        // Extend the range to the end CFI for multi-node selections.
        const { end } = this._resolveCfiRange(view, data);
        if (end !== null && doc) {
            this._extendRange(range, end.anchor(doc));
        }

        // foliate draws a line along the text only when told which way it runs.
        const writingMode = doc?.defaultView?.getComputedStyle(doc.body).writingMode;
        const drawFn = writingMode !== undefined && data.style in SIDE_LINE_WIDTHS
            ? this._buildSideLineDrawFn(view, data, range, writingMode)
            : this._buildAreaDrawFn(data, range);
        draw(drawFn, { color: data.color, writingMode });
    }

    /**
     * Draws [highlight] over the boxes of [range]. Not the boxes foliate hands
     * over: those cover the formulas too. foliate draws again after a
     * re-layout, and the range still leads there.
     */
    private _buildAreaDrawFn({ style, color }: HighlightEntity, range: Range): OverlayerDrawFn {
        const findBoxes = this._findHighlightableRects.bind(this);
        return style in LINE_STYLE_MAP
            ? this._textMarkColorRepository
                .buildLineDrawFn(range, color, LINE_STYLE_MAP[style], findBoxes)
            : this._textMarkColorRepository.buildFillDrawFn(range, color, findBoxes);
    }

    /**
     * The boxes of [range] a highlight covers: all but those of the formulas
     * drawn as pictures, which take no highlight. The range is read piece by
     * piece, up to each formula and on from it.
     */
    private _findHighlightableRects(range: Range): DOMRect[] {
        const page = range.commonAncestorContainer.getRootNode() as Document;
        const formulas = Array.from(page.querySelectorAll(BOOK_TEXT_DRAWN_FORMULA_SELECTOR))
            .filter((formula) => range.intersectsNode(formula));
        const rest = range.cloneRange();
        const rects: DOMRect[] = [];
        for (const formula of formulas) {
            const piece = rest.cloneRange();
            // A range that starts inside the formula has no piece before it:
            // moving its end back takes its start along, and leaves it empty.
            piece.setEndBefore(formula);
            rects.push(...piece.getClientRects());
            rest.setStartAfter(formula);
        }
        return [...rects, ...rest.getClientRects()];
    }

    /** Where [highlight]'s two CFIs lead; one that can't be resolved is reported. */
    private _resolveCfiRange(view: View, highlight: HighlightEntity): FoliateCfiRangeEntity {
        const cfiRange = this._foliateReaderRepository
            .resolveCfiRange(view, highlight.cfi, highlight.endCfi);
        if (cfiRange.start === null || cfiRange.end === null) {
            console.error('[Highlight] a CFI could not be resolved');
        }
        return cfiRange;
    }

    /** Moves the end of [range] to the end of [endRange]. */
    private _extendRange(range: Range, endRange: Range): void {
        range.setEnd(endRange.endContainer, endRange.endOffset);
    }

    /**
     * Draws the line of [highlight] along the text of [range]. A reading the book
     * writes over its text takes no line: it would run between the two. Reads
     * the boxes of the text itself on each draw, as the ones foliate hands
     * over hold the readings' too and don't tell the font size.
     */
    private _buildSideLineDrawFn(
        view: View,
        { style, color }: HighlightEntity,
        range: Range,
        writingMode: string,
    ): OverlayerDrawFn {
        const { lang } = range.startContainer.ownerDocument!.documentElement;
        const isVertical = writingMode.startsWith('vertical');
        const isVerticalChinese = isVertical && this._isChinese(view, lang);
        return this._textMarkColorRepository.buildLineDrawFn(
            range,
            color,
            LINE_STYLE_MAP[style],
            (stretch) => this._listTextNodes(stretch).flatMap((node) => {
                const boxes = Array.from(this._buildRangeWithin(node, stretch).getClientRects());
                return isVertical
                    ? this._buildSideLineBoxes(boxes, style, node, isVerticalChinese)
                    : boxes;
            }),
        );
    }

    /**
     * Where the line [style] goes along the [boxes] of vertical [text], on the
     * edge of its characters: the left one in Chinese, where such lines are
     * set in print (the zhuyin is on the right), else the right one, in the
     * room the readings leave (`SHARED_VERTICAL_LINE_ROOM`).
     */
    private _buildSideLineBoxes(
        boxes: readonly DOMRect[],
        style: string,
        text: Text,
        isChinese: boolean,
    ): DOMRect[] {
        const fontSize = this._readFontSize(text);
        const lineWidth = SIDE_LINE_WIDTHS[style];
        return boxes.map(({
            left, width, top, height,
        }) => new DOMRect(
            // A character is centred in its box, which is wider in some fonts.
            isChinese
                ? left + (width - fontSize) / 2 - lineWidth
                : left + (width + fontSize) / 2,
            top,
            lineWidth,
            height,
        ));
    }

    /** The text nodes in [range] that are no reading of the book's own and in no formula. */
    private _listTextNodes(range: Range): Text[] {
        const root = range.commonAncestorContainer;
        const walker = root.ownerDocument!.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        // From the start of the range, not of the root, which may be a whole chapter.
        walker.currentNode = range.startContainer;
        const nodes: Text[] = [];
        let node: Node | null = range.startContainer.nodeType === Node.TEXT_NODE
            ? range.startContainer
            : walker.nextNode();
        while (node !== null && range.comparePoint(node, 0) <= 0) {
            if (range.comparePoint(node, (node as Text).length) >= 0
                && !this._bookTextBlockDataSource.isUnderRubyReading(node)
                && !this._bookTextBlockDataSource.isUnderDrawnFormula(node)) {
                nodes.push(node as Text);
            }
            node = walker.nextNode();
        }
        return nodes;
    }

    /** The part of [node] inside [range]. */
    private _buildRangeWithin(node: Text, range: Range): Range {
        const part = node.ownerDocument.createRange();
        part.selectNodeContents(node);
        if (node === range.startContainer) {
            part.setStart(node, range.startOffset);
        }
        if (node === range.endContainer) {
            part.setEnd(node, range.endOffset);
        }
        return part;
    }

    private _readFontSize(node: Text): number {
        // Text in a range of a shown document has a parent and a window.
        const style = node.ownerDocument.defaultView!.getComputedStyle(node.parentElement!);
        return parseFloat(style.fontSize);
    }

    /** By the file's own language, or else the book's. */
    private _isChinese(view: View, fileLanguage: string | undefined): boolean {
        const language = [fileLanguage, view.book?.metadata?.language].flat().find(Boolean);
        return language?.toLowerCase().startsWith('zh') ?? false;
    }
}
