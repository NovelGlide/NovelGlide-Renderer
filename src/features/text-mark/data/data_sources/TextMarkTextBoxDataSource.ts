import type { BookTextBlockDataSource } from '../../../../core/book-text/data/data_sources/BookTextBlockDataSource';
import { BookTextViewportRectEntity } from '../../../../core/book-text/domain/entities/BookTextViewportRectEntity';
import type { TextMarkReadingAidAreasEntity } from '../../domain/entities/TextMarkReadingAidAreasEntity';

/**
 * Where the text a mark is drawn over is, read from the layout of a section
 * document: the text nodes of a range the reader sees, and the box of their
 * characters on each line. Every style of mark finds its text here.
 */
export class TextMarkTextBoxDataSource {
    constructor(private readonly _bookTextBlockDataSource: BookTextBlockDataSource) {}

    /**
     * One range per text node [range] holds a character of that shows and that
     * a mark may cover, over those characters, in document order.
     */
    findShownNodeRanges(range: Range): Range[] {
        return this._findNodeRanges(range).filter((nodeRange) => {
            const node = nodeRange.startContainer as Text;
            return this._isMarkableText(node) && this._bookTextBlockDataSource.isShown(node);
        });
    }

    /** A range over characters [start] to [end] of [node]. */
    buildNodeRange(node: Text, start: number, end: number): Range {
        const range = node.ownerDocument.createRange();
        range.setStart(node, start);
        range.setEnd(node, end);
        return range;
    }

    /** The boxes of [range] on its lines that hold a character. */
    findCharacterBoxes(range: Range): DOMRect[] {
        return Array.from(range.getClientRects()).filter((box) => !this._isBoxTooSlimToSee(box));
    }

    /**
     * [box], a box of [node] on one line holding a character, reaching right
     * over the zhuyin column the reading aid draws beside its characters
     * (`findZhuyinColumnBox` of [readingAidAreas]), where that column ends
     * further right than the box.
     */
    reachOverZhuyinColumn(
        node: Text,
        box: DOMRect,
        readingAidAreas: TextMarkReadingAidAreasEntity,
    ): DOMRect {
        // A text node with boxes sits in an element of a document a frame shows.
        const style = node.ownerDocument.defaultView!.getComputedStyle(node.parentElement!);
        const fontSize = parseFloat(style.fontSize);
        // `normal` parses as NaN: no spacing, as the reading aid reads it. In vertical
        // text the spacing is down the line, not across it.
        const letterSpacing = style.writingMode.startsWith('vertical')
            ? 0
            : parseFloat(style.letterSpacing) || 0;
        const column = readingAidAreas.findZhuyinColumnBox(box, fontSize, letterSpacing);
        const right = Math.max(box.right, column.right);
        return new DOMRect(box.left, box.top, right - box.left, box.height);
    }

    /**
     * One range per text node [range] holds a character of, over those
     * characters, in document order.
     */
    private _findNodeRanges(range: Range): Range[] {
        return this._findTextNodes(range)
            .map((node) => this.buildNodeRange(
                node,
                node === range.startContainer ? range.startOffset : 0,
                node === range.endContainer ? range.endOffset : node.length,
            ));
    }

    /**
     * The text nodes [range] holds a character of, in document order. A node
     * taken out of the document since the range was built is not in it any
     * more: the range moved off it.
     */
    private _findTextNodes(range: Range): Text[] {
        const root = range.commonAncestorContainer;
        if (root.nodeType === Node.TEXT_NODE) {
            return [root as Text];
        }
        const nodes: Text[] = [];
        // The range sits in a section document, so its container has one.
        const walker = root.ownerDocument!.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
            if (range.intersectsNode(node)) {
                nodes.push(node as Text);
            }
        }
        return nodes;
    }

    /** Whether [box] is too slim to hold a glyph (a line's end, a node of zero-width chars). */
    private _isBoxTooSlimToSee(box: DOMRectReadOnly): boolean {
        return new BookTextViewportRectEntity(box.left, box.top, box.right, box.bottom)
            .isTooSlimToSee;
    }

    /**
     * Whether [node] is text a mark may cover: not a reading a book
     * writes (ruby's rt, rp and rtc), and not text an `svg` draws as a part of
     * its picture, nor the text of a formula drawn as one.
     */
    private _isMarkableText(node: Text): boolean {
        return !this._bookTextBlockDataSource.isUnderRubyReading(node)
            && !this._bookTextBlockDataSource.isUnderSvg(node)
            && !this._bookTextBlockDataSource.isUnderDrawnFormula(node);
    }
}
