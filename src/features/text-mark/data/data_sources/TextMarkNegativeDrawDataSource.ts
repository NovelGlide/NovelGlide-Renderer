import type { BookTextBlockDataSource } from '../../../../core/book-text/data/data_sources/BookTextBlockDataSource';
import { BookTextViewportRectEntity } from '../../../../core/book-text/domain/entities/BookTextViewportRectEntity';
import type { TextMarkReadingAidAreasEntity } from '../../domain/entities/TextMarkReadingAidAreasEntity';
import { SHARED_SVG_NAMESPACE } from '../../../../core/shared/domain/entities/SharedSvgNamespace';

/**
 * How far each box reaches past its text on every side: half the 6 px stroke
 * of page colour `book-content.sass` draws the marked text with, which runs
 * along the glyph's outline, half of it outside.
 */
const STROKE_OUTSET_PX = 3;

/**
 * Computed `display` values of a box laid out inside its parent's line, so
 * not the block a float beside the text sits in.
 */
const INLINE_DISPLAYS: ReadonlySet<string> = new Set([
    'inline', 'contents', 'ruby', 'ruby-base', 'ruby-text', 'ruby-base-container', 'ruby-text-container',
]);

/**
 * The negative of a range of a section document: a group
 * filled white and blended by `difference`, so the page under it, the text
 * and the page colour behind it alike, is inverted, over one closed box per
 * piece of the range's text. The boxes are read from the layout on each
 * {@link draw}, so foliate's overlayer draws it again after a relayout.
 *
 * The blend is the group's, not each box's: boxes overlap (adjacent lines,
 * adjacent nodes), and a group composites its boxes into one white shape
 * first, so an overlap is inverted once.
 *
 * A box is a text node's box on one line, letter spacing inside it, so a
 * sentence is one band with no gap between its characters. The zhuyin the
 * reader draws is inverted with it: across, its column sits in the spacing
 * the reader opens after each character; in vertical text it sits right of
 * the characters, so while the document draws zhuyin each box reaches over
 * its column. Each box then reaches 3 px further on every side, over the
 * outer half of the stroke the marked text is drawn with, so the stroke is
 * inverted with the glyph. Text the reader cannot see is left out (it has no
 * box, its `visibility` hides it, or an ancestor cuts it away), as inverting
 * a place with no text leaves a block of the inverted page colour; so are
 * the readings a book writes (ruby's rt, rp and rtc) and the text an `svg`
 * draws.
 *
 * Reaching out must not invert a reading or a picture the book lays out
 * beside the text (the mark is on the text only), so their boxes
 * are cut out of each box. They are looked for near each text node, never
 * across the chapter: walking from the node each way up to the first
 * character past it, inside the range or not, and among the floated pictures
 * of the node's block, which may sit beside any of its lines. A float
 * reaching down from the block before, and the lines above and below, are
 * not looked at.
 *
 * The pinyin and kana the reading aid draws above the text (right of it in
 * vertical text), in the line gap, are no text either, yet their descenders
 * reach into the characters' own box and the box reaches 3 px further. So
 * each box then has every one of them it meets cut out, however much it
 * meets the characters (unlike a picture, such a reading is never under the
 * text), its own line's and the next line's alike: the aid answers their
 * boxes for the whole page, read from what it drew, and a box is compared
 * with each only once it meets their bounds. The aid's zhuyin is not cut
 * out: it is inverted with the text. Readings sit side by side along a line
 * with sub-pixel gaps between them, so a box is cut keeping its
 * whole-length bands along the line, in rows across and in columns down a
 * vertical page: cut the other way, a gap becomes a band too slim to keep
 * across the whole box, and the characters in it go with it.
 */
export class TextMarkNegativeDrawDataSource {
    constructor(private readonly _bookTextBlockDataSource: BookTextBlockDataSource) {}

    /**
     * The elements holding the text of [range] the negative inverts, each
     * once, in document order: the parent of each of its text nodes, the
     * readings a book writes and the text of an `svg` left out. Read from the
     * document alone, never the layout, so erasing finds the elements
     * painting found.
     */
    findElementsHoldingText(range: Range): Element[] {
        const elements = this._findTextNodes(range)
            .filter((node) => this._isMarkableText(node))
            // A text node in a section document's body has a parent element.
            .flatMap((node) => node.parentElement ?? []);
        return [...new Set(elements)];
    }

    /**
     * [range]'s negative, from the layout now, reaching over or around what
     * [readingAidAreas] gives; an empty group when none of its text shows.
     */
    draw(range: Range, readingAidAreas: TextMarkReadingAidAreasEntity): SVGGElement {
        const group = document.createElementNS(SHARED_SVG_NAMESPACE, 'g');
        group.setAttribute('fill', '#fff');
        group.style.setProperty('mix-blend-mode', 'difference');
        const path = document.createElementNS(SHARED_SVG_NAMESPACE, 'path');
        path.setAttribute('d', this._findShownBoxes(range, readingAidAreas).map((box) => this._buildBoxPathData(box)).join(''));
        group.append(path);
        return group;
    }

    /**
     * The boxes of every piece of [range]'s text that shows, cut to what
     * its ancestors leave, around the readings and pictures beside it and
     * around the readings the reading aid draws above it ([readingAidAreas]).
     */
    private _findShownBoxes(
        range: Range,
        readingAidAreas: TextMarkReadingAidAreasEntity,
    ): BookTextViewportRectEntity[] {
        const isDrawingZhuyin = readingAidAreas.isDrawingZhuyinInDocument;
        // A range of a section document starts in a node of it.
        const doc = range.startContainer.ownerDocument!;
        // Whether the body computes to `vertical-rl` reads the computed style, which
        // forces a layout; the same expression is in `FoliateReaderRepository` and
        // `ReadingAidService`.
        const isVertical = doc.defaultView
            ?.getComputedStyle(doc.body).writingMode === 'vertical-rl';
        const aboveReadingBoxes = readingAidAreas.findAboveReadingBoxes(doc);
        const aboveReadingBounds = this._buildBoundingBox(aboveReadingBoxes);
        // Each block's floated pictures, found once in this draw.
        const floatBoxesByBlock = new Map<Element, DOMRect[]>();
        return this._findNodeRanges(range)
            .filter((nodeRange) => {
                const node = nodeRange.startContainer as Text;
                return this._isMarkableText(node) && this._bookTextBlockDataSource.isShown(node);
            })
            .flatMap((nodeRange) => {
                const node = nodeRange.startContainer as Text;
                const uncutArea = this._bookTextBlockDataSource.findUncutArea(nodeRange);
                const besideBoxes = this._findBoxesBeside(
                    nodeRange,
                    floatBoxesByBlock,
                );
                // A box with no character in it is dropped before it reaches
                // out, or it would invert a band of empty page.
                return this._findCharacterBoxes(nodeRange).flatMap((glyphBox) => {
                    const box = isDrawingZhuyin
                        ? this._reachOverZhuyinColumn(node, glyphBox, readingAidAreas)
                        : glyphBox;
                    return this._cutOutBoxesBeside(
                        uncutArea.cutTo(this._buildStrokeOutsetBox(box)),
                        this._buildViewportRect(glyphBox),
                        besideBoxes,
                        isVertical,
                    ).flatMap((piece) => this._cutOutAboveReadings(
                        piece,
                        aboveReadingBoxes,
                        aboveReadingBounds,
                        isVertical,
                    ));
                });
            })
            .filter((box) => !box.isTooSlimToSee);
    }

    /**
     * One range per text node [range] holds a character of, over those
     * characters, in document order.
     */
    private _findNodeRanges(range: Range): Range[] {
        return this._findTextNodes(range)
            .map((node) => this._buildNodeRange(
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

    /**
     * The boxes of the readings and pictures beside the text of [nodeRange],
     * a range over characters of one text node: on each side
     * ({@link _findBoxesOnSide}), and the floated pictures of the node's
     * block, found once per block in [floatBoxesByBlock].
     */
    private _findBoxesBeside(
        nodeRange: Range,
        floatBoxesByBlock: Map<Element, DOMRect[]>,
    ): DOMRect[] {
        const node = nodeRange.startContainer as Text;
        const doc = node.ownerDocument;
        const walker = doc.createTreeWalker(
            // A section document has a body: the draw read its writing mode from it.
            doc.body!,
            NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
            (at) => this._filterNodeBeside(at),
        );
        return [
            ...this._findBoxesOnSide(
                this._buildNodeRange(node, 0, nodeRange.startOffset),
                walker,
                () => walker.previousNode(),
            ),
            ...this._findBoxesOnSide(
                this._buildNodeRange(node, nodeRange.endOffset, node.length),
                walker,
                () => walker.nextNode(),
            ),
            ...this._findFloatBoxes(node, floatBoxesByBlock),
        ];
    }

    /**
     * The boxes of the floated pictures of the block [node] is laid out in,
     * written before it or after it: a float may sit beside any line of its
     * block. Found once per block in [floatBoxesByBlock].
     */
    private _findFloatBoxes(
        node: Text,
        floatBoxesByBlock: Map<Element, DOMRect[]>,
    ): DOMRect[] {
        // A text node with boxes sits in a document a frame shows.
        const view = node.ownerDocument.defaultView!;
        const block = this._findLaidOutBlock(node, view);
        const found = floatBoxesByBlock.get(block);
        if (found !== undefined) {
            return found;
        }
        const boxes = this._bookTextBlockDataSource.findPicturesUnder(block)
            .filter((picture) => view.getComputedStyle(picture).getPropertyValue('float') !== 'none')
            .map((picture) => picture.getBoundingClientRect());
        floatBoxesByBlock.set(block, boxes);
        return boxes;
    }

    /**
     * [box], a box of [node] on one line holding a character, reaching right
     * over the zhuyin column the reading aid draws beside its characters
     * (`findZhuyinColumnBox` of [readingAidAreas]), where that column ends
     * further right than the box.
     */
    private _reachOverZhuyinColumn(
        node: Text,
        box: DOMRect,
        readingAidAreas: TextMarkReadingAidAreasEntity,
    ): DOMRect {
        // A text node with boxes sits in an element of a document a frame shows.
        const style = node.ownerDocument.defaultView!.getComputedStyle(node.parentElement!);
        const fontSize = parseFloat(style.fontSize);
        // `normal` parses as NaN: no spacing, as the reading aid reads it.
        const letterSpacing = parseFloat(style.letterSpacing) || 0;
        const column = readingAidAreas.findZhuyinColumnBox(box, fontSize, letterSpacing);
        const right = Math.max(box.right, column.right);
        return new DOMRect(box.left, box.top, right - box.left, box.height);
    }

    /** A range over characters [start] to [end] of [node]. */
    private _buildNodeRange(node: Text, start: number, end: number): Range {
        const range = node.ownerDocument.createRange();
        range.setStart(node, start);
        range.setEnd(node, end);
        return range;
    }

    /** A box on the page as the path data of one closed shape, wound clockwise. */
    private _buildBoxPathData(box: BookTextViewportRectEntity): string {
        return `M${box.left} ${box.top}H${box.right}V${box.bottom}H${box.left}Z`;
    }

    private _buildViewportRect(box: DOMRectReadOnly): BookTextViewportRectEntity {
        return new BookTextViewportRectEntity(box.left, box.top, box.right, box.bottom);
    }

    /** Whether [box] is too slim to hold a glyph (a line's end, a node of zero-width chars). */
    private _isBoxTooSlimToSee(box: DOMRectReadOnly): boolean {
        return this._buildViewportRect(box).isTooSlimToSee;
    }

    /** [box] reaching {@link STROKE_OUTSET_PX} further on every side. */
    private _buildStrokeOutsetBox(box: DOMRectReadOnly): DOMRect {
        return new DOMRect(
            box.left - STROKE_OUTSET_PX,
            box.top - STROKE_OUTSET_PX,
            box.width + 2 * STROKE_OUTSET_PX,
            box.height + 2 * STROKE_OUTSET_PX,
        );
    }

    /** The boxes of [range] on its lines that hold a character. */
    private _findCharacterBoxes(range: Range): DOMRect[] {
        return Array.from(range.getClientRects()).filter((box) => !this._isBoxTooSlimToSee(box));
    }

    /** The boxes of the characters of [node] on its lines that hold one. */
    private _findNodeCharacterBoxes(node: Text): DOMRect[] {
        return this._findCharacterBoxes(this._buildNodeRange(node, 0, node.length));
    }

    /**
     * Whether [node] is text the negative may invert: not a reading a book
     * writes (ruby's rt, rp and rtc), and not text an `svg` draws as a part of
     * its picture.
     */
    private _isMarkableText(node: Text): boolean {
        return !this._bookTextBlockDataSource.isUnderRubyReading(node)
            && !this._bookTextBlockDataSource.isUnderSvg(node);
    }

    /** Whether an ancestor of [node] is a picture. */
    private _isInsidePicture(node: Node): boolean {
        for (let at = node.parentElement; at !== null; at = at.parentElement) {
            if (this._bookTextBlockDataSource.isPicture(at)) {
                return true;
            }
        }
        return false;
    }

    /** The boxes of the readings of the ruby [node] sits in; none when it sits in no ruby. */
    private* _findRubyReadingBoxes(node: Text): Generator<DOMRect> {
        // A text node with boxes sits in an element.
        const ruby = node.parentElement!.closest('ruby');
        if (ruby === null) {
            return;
        }
        const walker = node.ownerDocument.createTreeWalker(ruby, NodeFilter.SHOW_TEXT);
        for (let at = walker.nextNode(); at !== null; at = walker.nextNode()) {
            if (this._bookTextBlockDataSource.isUnderRubyReading(at)) {
                yield* this._findNodeCharacterBoxes(at as Text);
            }
        }
    }

    /**
     * Whether the walk beside a node's text yields [at]: it yields text and
     * pictures, the only nodes it acts on, and walks into any other element
     * without yielding it. It rejects a picture's children, which keeps it out
     * of a picture both ways: walking back meets the last child of a picture
     * before the picture itself.
     */
    private _filterNodeBeside(at: Node): number {
        if (this._isInsidePicture(at)) {
            return NodeFilter.FILTER_REJECT;
        }
        return at.nodeType === Node.TEXT_NODE || this._bookTextBlockDataSource.isPicture(at)
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_SKIP;
    }

    /**
     * The boxes of the readings and pictures met walking from [node] one way,
     * [step] of [walker], up to the first character on the page past it, and
     * the readings of that character's ruby. A character is at least as wide
     * as a box reaches out, so nothing past it is beside [node]. The walk
     * yields only text and pictures ({@link _filterNodeBeside}). Walking back
     * passes [node]'s ancestors; a picture among them (an `object` showing its
     * fallback text) meets the characters' own box, so it is not cut out
     * ({@link _cutOutBoxesBeside}).
     */
    private* _findBoxesUpToCharacter(
        walker: TreeWalker,
        node: Text,
        step: () => Node | null,
    ): Generator<DOMRect> {
        walker.currentNode = node;
        for (let at = step(); at !== null; at = step()) {
            // The only element the walk yields is a picture.
            if (at.nodeType === Node.ELEMENT_NODE) {
                yield (at as Element).getBoundingClientRect();
            } else if (this._bookTextBlockDataSource.isUnderRubyReading(at)) {
                yield* this._findNodeCharacterBoxes(at as Text);
            } else if (this._findNodeCharacterBoxes(at as Text).length > 0) {
                yield* this._findRubyReadingBoxes(at as Text);
                return;
            }
        }
    }

    /**
     * The boxes of the readings and pictures beside a node's text on one side:
     * [rest] is the rest of the node on that side. When it holds a character,
     * the walk stops in the node itself, and only the readings of its ruby are
     * beside it; else what {@link _findBoxesUpToCharacter} meets walking [step].
     * Walked as they are read, so [walker] serves one side at a time.
     */
    private _findBoxesOnSide(
        rest: Range,
        walker: TreeWalker,
        step: () => Node | null,
    ): Generator<DOMRect> {
        const node = rest.startContainer as Text;
        return this._findCharacterBoxes(rest).length > 0
            ? this._findRubyReadingBoxes(node)
            : this._findBoxesUpToCharacter(walker, node, step);
    }

    /**
     * The block [node] is laid out in: its nearest ancestor whose computed
     * `display` lays it out in a box of its own, not in its parent's line. Read
     * from the layout, not from the tag, as a book may lay a `div` out inline.
     */
    private _findLaidOutBlock(node: Text, view: Window): Element {
        // A text node with boxes sits in an element.
        let block = node.parentElement!;
        while (block.parentElement !== null
            && INLINE_DISPLAYS.has(view.getComputedStyle(block).display)) {
            block = block.parentElement;
        }
        return block;
    }

    /**
     * The part of [piece] outside [box], cut the way the document's lines run:
     * {@link BookTextViewportRectEntity.splitAroundInRows} across,
     * {@link BookTextViewportRectEntity.splitAroundInColumns} down a vertical
     * page ([isVertical]).
     */
    private _splitAround(
        piece: BookTextViewportRectEntity,
        box: DOMRectReadOnly,
        isVertical: boolean,
    ): BookTextViewportRectEntity[] {
        return isVertical ? piece.splitAroundInColumns(box) : piece.splitAroundInRows(box);
    }

    /**
     * [box], one box of a node's text reaching out, with every one of
     * [besideBoxes] beside the text cut out of it: at most four pieces per box
     * cut out. One that meets [glyphBox], the box of the characters themselves,
     * by more than a sliver is under or over the text, not beside it (text a
     * book lays over a picture), and is left in.
     */
    private _cutOutBoxesBeside(
        box: BookTextViewportRectEntity,
        glyphBox: BookTextViewportRectEntity,
        besideBoxes: readonly DOMRect[],
        isVertical: boolean,
    ): BookTextViewportRectEntity[] {
        return besideBoxes
            .filter((beside) => glyphBox.cutTo(beside).isTooSlimToSee)
            .reduce(
                (pieces, beside) => pieces.flatMap((piece) => (
                    this._splitAround(piece, beside, isVertical)
                )),
                [box],
            );
    }

    /** The smallest box holding every one of [boxes]; null when there is none. */
    private _buildBoundingBox(boxes: readonly DOMRect[]): DOMRect | null {
        if (boxes.length === 0) {
            return null;
        }
        const left = Math.min(...boxes.map((box) => box.left));
        const top = Math.min(...boxes.map((box) => box.top));
        const right = Math.max(...boxes.map((box) => box.right));
        const bottom = Math.max(...boxes.map((box) => box.bottom));
        return new DOMRect(left, top, right - left, bottom - top);
    }

    /**
     * [piece] with every one of [readingBoxes], the readings the reading aid
     * draws above the text, cut out of it wherever they meet, however much they
     * meet the characters: a reading the aid draws is never under the text.
     * [readingBounds] holds them all, so a piece away from it, as most of an
     * element wrapping a whole chapter is, is compared with no single one.
     */
    private _cutOutAboveReadings(
        piece: BookTextViewportRectEntity,
        readingBoxes: readonly DOMRect[],
        readingBounds: DOMRect | null,
        isVertical: boolean,
    ): BookTextViewportRectEntity[] {
        if (readingBounds === null || !piece.hasOverlapWith(readingBounds)) {
            return [piece];
        }
        return readingBoxes.reduce(
            (pieces, reading) => pieces.flatMap((part) => (
                this._splitAround(part, reading, isVertical)
            )),
            [piece],
        );
    }
}
