import { BookTextViewportRectEntity } from '../../../../core/book-text/domain/entities/BookTextViewportRectEntity';
import { SHARED_SVG_NAMESPACE } from '../../../../core/shared/domain/entities/SharedSvgNamespace';
import type { TextMarkReadingAidAreasEntity } from '../../domain/entities/TextMarkReadingAidAreasEntity';
import type { TextMarkTextBoxDataSource } from './TextMarkTextBoxDataSource';

/**
 * How far outside the text the middle of a frame's line runs, how thick that
 * line is and how round its corners. This leaves 2 px free between the two, so
 * the line doesn't touch the characters.
 */
const FRAME_OUTSET_PX = 3;
const FRAME_STROKE_PX = 2;
const FRAME_RADIUS_PX = 4;

/** What is drawn with no colour from the host yet. */
const FRAME_FALLBACK_COLOR = 'currentColor';

/**
 * The outline of a range of a section document: one frame round the range's
 * text on each line, whatever inline elements the line is made of.
 */
export class TextMarkOutlineDrawDataSource {
    constructor(private readonly _textMarkTextBoxDataSource: TextMarkTextBoxDataSource) {}

    /**
     * The frames of [range]'s text, from the layout now, in the colour
     * [colorVariable] holds on the outer page: the overlay is part of that
     * page, so a new colour shows with nothing drawn again.
     */
    draw(
        range: Range,
        readingAidAreas: TextMarkReadingAidAreasEntity,
        colorVariable: string,
    ): SVGGElement {
        const group = document.createElementNS(SHARED_SVG_NAMESPACE, 'g');
        group.setAttribute('fill', 'none');
        group.setAttribute('stroke-width', `${FRAME_STROKE_PX}`);
        group.style.setProperty('stroke', `var(${colorVariable}, ${FRAME_FALLBACK_COLOR})`);
        group.append(...this._findLineBoxes(range, readingAidAreas)
            .map((box) => this._drawFrame(box)));
        return group;
    }

    /** [range]'s text as one box per line, in document order. */
    private _findLineBoxes(
        range: Range,
        readingAidAreas: TextMarkReadingAidAreasEntity,
    ): BookTextViewportRectEntity[] {
        // A range of a section document starts in a node of it, and its frame shows it.
        const doc = range.startContainer.ownerDocument!;
        const isVertical = doc.defaultView!
            .getComputedStyle(doc.body).writingMode.startsWith('vertical');
        const lines: BookTextViewportRectEntity[] = [];
        for (const box of this._findTextBoxes(range, readingAidAreas)) {
            const line = lines[lines.length - 1];
            if (lines.length > 0 && this._isOnSameLine(line, box, isVertical)) {
                lines[lines.length - 1] = new BookTextViewportRectEntity(
                    Math.min(line.left, box.left),
                    Math.min(line.top, box.top),
                    Math.max(line.right, box.right),
                    Math.max(line.bottom, box.bottom),
                );
            } else {
                lines.push(new BookTextViewportRectEntity(
                    box.left,
                    box.top,
                    box.right,
                    box.bottom,
                ));
            }
        }
        return lines;
    }

    private _findTextBoxes(
        range: Range,
        readingAidAreas: TextMarkReadingAidAreasEntity,
    ): DOMRect[] {
        const isDrawingZhuyin = readingAidAreas.isDrawingZhuyinInDocument;
        return this._textMarkTextBoxDataSource.findShownNodeRanges(range).flatMap((nodeRange) => {
            const node = nodeRange.startContainer as Text;
            const boxes = this._textMarkTextBoxDataSource.findCharacterBoxes(nodeRange);
            return isDrawingZhuyin
                ? boxes.map((box) => this._textMarkTextBoxDataSource
                    .reachOverZhuyinColumn(node, box, readingAidAreas))
                : boxes;
        });
    }

    /**
     * Whether [box] goes on the line [line] covers: it is at the line's height
     * (across the page in vertical text) for most of the smaller of the two,
     * and starts no further on than a line is high. The same line of the next
     * column is at that height too, but a column gap away.
     */
    private _isOnSameLine(
        line: BookTextViewportRectEntity,
        box: DOMRect,
        isVertical: boolean,
    ): boolean {
        const [overlap, gap, lineSize, boxSize] = isVertical
            ? [
                Math.min(line.right, box.right) - Math.max(line.left, box.left),
                Math.max(line.top, box.top) - Math.min(line.bottom, box.bottom),
                line.right - line.left,
                box.width,
            ]
            : [
                Math.min(line.bottom, box.bottom) - Math.max(line.top, box.top),
                Math.max(line.left, box.left) - Math.min(line.right, box.right),
                line.bottom - line.top,
                box.height,
            ];
        return overlap > Math.min(lineSize, boxSize) / 2 && gap < Math.max(lineSize, boxSize);
    }

    private _drawFrame(box: BookTextViewportRectEntity): SVGRectElement {
        const frame = document.createElementNS(SHARED_SVG_NAMESPACE, 'rect');
        frame.setAttribute('x', `${box.left - FRAME_OUTSET_PX}`);
        frame.setAttribute('y', `${box.top - FRAME_OUTSET_PX}`);
        frame.setAttribute('width', `${box.right + FRAME_OUTSET_PX - (box.left - FRAME_OUTSET_PX)}`);
        frame.setAttribute('height', `${box.bottom + FRAME_OUTSET_PX - (box.top - FRAME_OUTSET_PX)}`);
        frame.setAttribute('rx', `${FRAME_RADIUS_PX}`);
        return frame;
    }
}
