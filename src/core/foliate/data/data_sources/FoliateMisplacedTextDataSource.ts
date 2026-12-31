/**
 * How far the browser's scroll may be from where a text's boxes say it goes,
 * in px: it rounds to device pixels, and the boxes don't.
 */
const SCROLL_TOLERANCE_PX = 2;

/** What `display` is of an element that is part of its parent's lines, a box of its own or not. */
const INLINE_DISPLAY = /inline|contents|ruby/;

/** What `position` is of an element the lines run on around. */
const OUT_OF_FLOW_POSITION = /absolute|fixed/;

/** What `display` is of an element whose text stands in its parent's lines. */
const TEXT_IN_PARENT_DISPLAY = /(inline|contents|ruby|ruby-text)$/;

/**
 * Text Chromium scrolls to the wrong page for (gotcha #58). A screen reader
 * takes a block with a link, a ruby, a `br` or an `abbr` in it piece by piece.
 * When the block goes on over a page break, Chromium takes the place of a piece
 * on a later page for the same place on the block's first page, and scrolls
 * there. What it scrolls to can be worked out from the boxes, and so can the
 * piece it meant.
 */
export class FoliateMisplacedTextDataSource {
    /**
     * The text the browser meant when [center], the middle of what it scrolled
     * to, is where it misplaces a text of the page from [pageStart] to
     * [pageEnd], or of the page before or after it. Null when the scroll went
     * where it should. Several texts may fit, as full lines all have the same
     * middle. A screen reader moves from one text to the one beside it, so the
     * nearest to the last one found wins. [lastTexts] are the last one and the
     * one before it, which tell the way it moves. Without them it is the first
     * that starts on the page. The page's text begins at or in [firstNode].
     */
    findText(
        firstNode: Node,
        lastTexts: Text[],
        center: number,
        pageStart: number,
        pageEnd: number,
        isVertical: boolean,
    ): Text | null {
        const size = pageEnd - pageStart;
        const texts = this._listTexts(firstNode, pageStart - size, pageEnd + size, isVertical);
        const [lastIndex, indexBeforeIt] = [0, 1].map((i) => texts.indexOf(lastTexts[i]));
        const firstOnPage = texts.findIndex(
            (text) => this.findStart(text, isVertical) >= pageStart,
        );
        const nearestFirst = lastIndex === -1
            ? [...texts.slice(firstOnPage), ...texts.slice(0, firstOnPage).reverse()]
            : this._sortByDistance(texts, lastIndex, indexBeforeIt > lastIndex);
        return nearestFirst.find((text) => this._isMisplacedAt(text, center, isVertical)) ?? null;
    }

    /** Where [text] starts, along the side pages follow one another on. */
    findStart(text: Text, isVertical: boolean): number {
        return this._listSidesOfContents(text, isVertical)[0][0];
    }

    /** [texts] from the ones beside the one at [index] outward, that one last. */
    private _sortByDistance(texts: Text[], index: number, isBackward: boolean): Text[] {
        const before = texts.slice(0, index).reverse();
        const after = texts.slice(index + 1);
        const [ahead, behind] = isBackward ? [before, after] : [after, before];
        const beside = texts.flatMap((_, i) => [ahead[i], behind[i]]).filter(Boolean);
        return [...beside, texts[index]];
    }

    /** The texts around [firstNode] with a line between [start] and [end], in reading order. */
    private _listTexts(firstNode: Node, start: number, end: number, isVertical: boolean): Text[] {
        const { body } = firstNode.ownerDocument!;
        const walker = body.ownerDocument.createTreeWalker(body, NodeFilter.SHOW_TEXT);
        walker.currentNode = firstNode;
        const before = this._listTextsUntil(
            () => walker.previousNode(), (middle) => middle < start, isVertical,
        );
        // One step back and one on comes to [firstNode] itself when it is a text.
        walker.currentNode = firstNode;
        if (!walker.previousNode()) {
            walker.currentNode = body;
        }
        const after = this._listTextsUntil(
            () => walker.nextNode(), (middle) => middle > end, isVertical,
        );
        return [...before.reverse(), ...after];
    }

    /** The texts with a box that [step] comes to, up to the first that is all past the end. */
    private _listTextsUntil(
        step: () => Node | null,
        isPastEnd: (middle: number) => boolean,
        isVertical: boolean,
    ): Text[] {
        const texts: Text[] = [];
        for (let node = step(); node; node = step()) {
            const lines = this._listSidesOfContents(node, isVertical);
            if (lines.length > 0) {
                if (lines.every(([start, end]) => isPastEnd((start + end) / 2))) {
                    break;
                }
                texts.push(node as Text);
            }
        }
        return texts;
    }

    /** Whether [center] is the middle of where the browser misplaces [text]. */
    private _isMisplacedAt(text: Text, center: number, isVertical: boolean): boolean {
        const lines = this._listSidesOfContents(text, isVertical);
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
        let node: Node | null = first;
        let lines: [number, number][] = [];
        for (; node && lines.length === 0; node = walker.nextNode()) {
            lines = this._listSidesOfContents(node, isVertical);
        }
        const [[start, end]] = lines;
        return (start + end) / 2;
    }

    private _listSidesOfContents(node: Node, isVertical: boolean): [number, number][] {
        const range = node.ownerDocument!.createRange();
        range.selectNodeContents(node);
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
