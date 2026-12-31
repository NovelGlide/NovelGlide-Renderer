/**
 * How far the browser's scroll may be from where a text's boxes say it goes,
 * in px: it rounds to device pixels, and the boxes don't.
 */
const SCROLL_TOLERANCE_PX = 2;

/** What `display` is of an element that is part of its parent's lines, a box of its own or not. */
const INLINE_DISPLAY = /^(inline|contents|ruby)/;

/** What `position` is of an element the lines run on around. */
const OUT_OF_FLOW_POSITION = /^(absolute|fixed)$/;

/** What `display` is of an element whose text stands in its parent's lines. */
const TEXT_IN_PARENT_DISPLAY = /^(inline|contents|ruby|ruby-text)$/;

/**
 * Text Chromium scrolls to the wrong page for (gotcha #58). A screen reader
 * takes a paragraph with a link, a ruby or an `abbr` in it piece by piece.
 * When the paragraph goes on over a page break, Chromium takes the place of a
 * piece in the part after the break for the same place in the part before it,
 * and scrolls there. What it scrolls to can be worked out from the boxes, and
 * so can the piece it meant.
 */
export class FoliateMisplacedTextDataSource {
    /**
     * Where the text the browser meant starts in its document, along the side
     * pages follow one another on, when [center], the middle of what it
     * scrolled to, is where it misplaces a text of [shown] that has a line
     * between [pageStart] and [pageEnd]. The last such text wins: the page may
     * start with one from the page before. Null when the scroll went where it
     * should. [shown] alone doesn't tell the page: it may run on for pages
     * after a `br` the browser misplaces in the same way.
     */
    findStart(
        shown: Range,
        center: number,
        pageStart: number,
        pageEnd: number,
        isVertical: boolean,
    ): number | null {
        const { startContainer } = shown;
        const { body } = startContainer.ownerDocument!;
        const walker = body.ownerDocument.createTreeWalker(body, NodeFilter.SHOW_TEXT);
        walker.currentNode = startContainer;
        let start: number | null = null;
        let node = startContainer.nodeType === Node.TEXT_NODE ? startContainer : walker.nextNode();
        for (; node && shown.comparePoint(node, 0) <= 0; node = walker.nextNode()) {
            const lines = this._listSidesOfText(node as Text, isVertical);
            const isOnPage = lines.some(([lineStart, lineEnd]) => {
                const middle = (lineStart + lineEnd) / 2;
                return middle > pageStart && middle < pageEnd;
            });
            if (isOnPage && this._isMisplacedAt(node as Text, lines, center, isVertical)) {
                [[start]] = lines;
            }
        }
        return start;
    }

    /** Whether [center] is the middle of where the browser misplaces [text], which has [lines]. */
    private _isMisplacedAt(
        text: Text,
        lines: [number, number][],
        center: number,
        isVertical: boolean,
    ): boolean {
        const parts = this._listParts(text, isVertical);
        const shifts = lines.map(([start, end]) => {
            const passed = parts.filter((partStart) => partStart <= (start + end) / 2);
            return Math.max(...passed.map((partStart) => partStart - parts[0]), 0);
        });
        // A text of the first part, or of a paragraph on one page, is in its place.
        if (shifts[0] === 0) {
            return false;
        }
        const misplacedStart = Math.min(...lines.map(([start], i) => start - shifts[i]));
        const misplacedEnd = Math.max(...lines.map(([, end], i) => end - shifts[i]));
        return Math.abs((misplacedStart + misplacedEnd) / 2 - center) <= SCROLL_TOLERANCE_PX;
    }

    /**
     * Where each part of the block that holds the lines of [text] starts, one
     * per page or column it is on. Lines beside a block, as after a heading in
     * a `div`, stand in a block of their own that starts with the first of them,
     * so the parts of the element before that one are left out.
     */
    private _listParts(text: Text, isVertical: boolean): number[] {
        const view = text.ownerDocument.defaultView!;
        let first: ChildNode = text;
        let block = text.parentElement!;
        while (TEXT_IN_PARENT_DISPLAY.test(view.getComputedStyle(block).display)) {
            first = block;
            block = block.parentElement!;
        }
        while (first.previousSibling && !this._isBlock(first.previousSibling, view)) {
            first = first.previousSibling;
        }
        const starts = this._listSides(block, isVertical).map(([start]) => start);
        const firstLine = this._findFirstLine(first, isVertical);
        return starts.filter((_, i) => !(starts[i + 1] <= firstLine));
    }

    /**
     * Whether [node] ends the lines beside it. What floats, is positioned or is
     * hidden doesn't, though its `display` says `block` or `none`.
     */
    private _isBlock(node: Node, view: Window): boolean {
        if (node.nodeType !== Node.ELEMENT_NODE) {
            return false;
        }
        const { cssFloat, display, position } = view.getComputedStyle(node as Element);
        return cssFloat === 'none'
            && !OUT_OF_FLOW_POSITION.test(position)
            && display !== 'none'
            && !INLINE_DISPLAY.test(display);
    }

    /** The middle of the first line of text from [first] on. */
    private _findFirstLine(first: Node, isVertical: boolean): number {
        const { body } = first.ownerDocument!;
        const walker = body.ownerDocument.createTreeWalker(body, NodeFilter.SHOW_TEXT);
        walker.currentNode = first;
        let node = first.nodeType === Node.TEXT_NODE ? first : walker.nextNode();
        let lines: [number, number][] = [];
        for (; node && lines.length === 0; node = walker.nextNode()) {
            lines = this._listSidesOfText(node as Text, isVertical);
        }
        const [[start, end]] = lines;
        return (start + end) / 2;
    }

    private _listSidesOfText(text: Text, isVertical: boolean): [number, number][] {
        const range = text.ownerDocument.createRange();
        range.selectNodeContents(text);
        return this._listSides(range, isVertical);
    }

    /** The start and end of each box of [target], along the side pages follow one another on. */
    private _listSides(target: Range | Element, isVertical: boolean): [number, number][] {
        return Array.from(target.getClientRects())
            .map((rect): [number, number] => (
                isVertical ? [rect.top, rect.bottom] : [rect.left, rect.right]
            ))
            .filter(([start, end]) => end > start);
    }
}
