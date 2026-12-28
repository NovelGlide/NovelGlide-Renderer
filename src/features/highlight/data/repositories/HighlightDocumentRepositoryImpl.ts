import { Overlayer } from '@foliate/overlayer.js';
import type { OverlayerDrawFn } from '@foliate/overlayer.js';
import type { View } from '@foliate/view.js';

import {
    BOOK_TEXT_DRAWN_FORMULA_SELECTOR,
} from '../../../../core/book-text/domain/entities/BookTextDrawnFormulaClass';
import type { FoliateCfiRangeEntity } from '../../../../core/foliate/domain/entities/FoliateCfiRangeEntity';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import { SHARED_TAPPED_CONTROL_SELECTOR } from '../../../../core/shared/domain/entities/SharedTappedControlSelector';
import { TextMarkRangeEntity } from '../../../text-mark/domain/entities/TextMarkRangeEntity';
import type { HighlightEntity } from '../../domain/entities/HighlightEntity';
import { HighlightSelectionEntity } from '../../domain/entities/HighlightSelectionEntity';
import { HighlightTapEntity } from '../../domain/entities/HighlightTapEntity';
import type { HighlightAnnotationListener } from '../../domain/repositories/HighlightAnnotationListener';
import type { HighlightDocumentRepository } from '../../domain/repositories/HighlightDocumentRepository';

/**
 * Maps highlight style names to Overlayer draw functions.
 */
const STYLE_MAP: Record<string, OverlayerDrawFn> = {
    highlight: Overlayer.highlight,
    underline: Overlayer.underline,
    squiggly: Overlayer.squiggly,
    strikethrough: Overlayer.strikethrough,
};

/** How far the lines that run beside the text reach into its box, in px. */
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
    constructor(private readonly _foliateReaderRepository: FoliateReaderRepository) {}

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
        const isVerticalChinese = this._isChinese(view, doc?.documentElement.lang)
            && writingMode === 'vertical-rl';
        const drawFn = this._findDrawFn(data.style, isVerticalChinese);
        // Not the boxes foliate hands over: those cover the formulas too. It
        // draws again after a re-layout, and the range still leads there.
        draw(
            (_rects: unknown, options: Record<string, unknown>) => (
                drawFn(this._findHighlightableRects(range), options)
            ),
            { color: data.color, writingMode },
        );
    }

    /**
     * The boxes of [range] a highlight covers: all but those of the formulas
     * drawn as pictures, which take no highlight. The range is read piece by
     * piece, up to each formula and on from it.
     */
    private _findHighlightableRects(range: Range): DOMRect[] {
        const container = range.commonAncestorContainer;
        // None when the range runs over the whole document.
        const root = container.nodeType === Node.ELEMENT_NODE
            ? container as Element
            : container.parentElement;
        if (root?.closest(BOOK_TEXT_DRAWN_FORMULA_SELECTOR)) {
            return [];
        }
        const formulas = Array.from(root?.querySelectorAll(BOOK_TEXT_DRAWN_FORMULA_SELECTOR) ?? [])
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
     * How [style] is drawn. foliate draws the lines beside vertical text on its
     * right, where Chinese has the zhuyin, so in Chinese they go on the left,
     * where such lines are set in print.
     */
    private _findDrawFn(style: string, isVerticalChinese: boolean): OverlayerDrawFn {
        const drawFn = STYLE_MAP[style] ?? Overlayer.highlight;
        const lineWidth = SIDE_LINE_WIDTHS[style];
        if (lineWidth === undefined || !isVerticalChinese) {
            return drawFn;
        }
        return (rects, options) => drawFn(
            Array.from(rects, ({ left, top, height }) => new DOMRect(left, top, lineWidth, height)),
            options,
        );
    }

    /** By the file's own language, or else the book's. */
    private _isChinese(view: View, fileLanguage: string | undefined): boolean {
        const language = [fileLanguage, view.book?.metadata?.language].flat().find(Boolean);
        return language?.toLowerCase().startsWith('zh') ?? false;
    }
}
