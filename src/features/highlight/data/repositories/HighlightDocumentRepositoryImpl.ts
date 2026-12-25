import { Overlayer } from '@foliate/overlayer.js';
import type { OverlayerDrawFn } from '@foliate/overlayer.js';
import type { View } from '@foliate/view.js';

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
        const start = view.resolveNavigation(highlight.cfi);
        const end = view.resolveNavigation(highlight.endCfi);
        if (!start || !end) {
            return null;
        }
        return new TextMarkRangeEntity(
            start.index,
            start.anchor as (d: Document) => Range,
            end.anchor as (d: Document) => Range,
        );
    }

    isOnRange(tap: HighlightTapEntity, range: TextMarkRangeEntity): boolean {
        const highlighted = range.resolveStartInDocument(tap.doc);
        const end = range.resolveEndInDocument(tap.doc);
        highlighted.setEnd(end.endContainer, end.endOffset);
        return Array.from(highlighted.getClientRects()).some((rect) => (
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
        const endResolved = view.resolveNavigation(data.endCfi);
        if (endResolved && doc) {
            const resolveEndRange = endResolved.anchor as ((d: Document) => Range);
            const endRange = resolveEndRange(doc);
            range.setEnd(endRange.endContainer, endRange.endOffset);
        }

        const drawFn = this._findDrawFn(view, doc, data.style);
        // foliate draws a line along the text only when told which way it runs.
        const writingMode = doc?.defaultView?.getComputedStyle(doc.body).writingMode;
        draw(drawFn, { color: data.color, writingMode });
    }

    /**
     * How [style] is drawn in [doc]. foliate draws the lines beside vertical
     * text on its right, where Chinese has the zhuyin, so in Chinese they go on
     * the left, where such lines are set in print.
     */
    private _findDrawFn(view: View, doc: Document | null, style: string): OverlayerDrawFn {
        const drawFn = STYLE_MAP[style] ?? Overlayer.highlight;
        const lineWidth = SIDE_LINE_WIDTHS[style];
        if (lineWidth === undefined || !this._isChinese(view, doc)) {
            return drawFn;
        }
        return (rects, options) => drawFn(
            options?.writingMode === 'vertical-rl'
                ? Array.from(rects, ({ left, top, height }) => new DOMRect(
                    left, top, lineWidth, height,
                ))
                : rects,
            options,
        );
    }

    /** By the file's own language, or else the book's. */
    private _isChinese(view: View, doc: Document | null): boolean {
        const bookLanguage = [view.book?.metadata?.language].flat()[0];
        const fileLanguage = doc?.documentElement.lang ?? '';
        const language = fileLanguage === '' ? bookLanguage : fileLanguage;
        return language?.toLowerCase().startsWith('zh') ?? false;
    }
}
