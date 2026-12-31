import { Paginator } from '@foliate/paginator.js';

/** The virtual pages foliate counts besides a section's own: one before it and one after it. */
const VIRTUAL_PAGE_COUNT = 2;

/** Elements that draw something of their own, whatever their style. */
const DRAWN_ELEMENT_SELECTOR = 'img, svg, video, audio, hr, canvas, iframe, object, embed, math, input';

/** How far, in px, a box may reach over a page's edge by rounding alone. */
const EDGE_TOLERANCE = 1;

/**
 * Leaves the blank pages at the end of a section out of its page count
 * (gotcha #51). foliate counts the columns the section's boxes reach into, so
 * a box taller than the page, such as one of `height: 100vh` around a
 * picture, adds a page with nothing on it.
 *
 * Every reader of a page count, foliate's own page turns included, asks
 * `Paginator.pages`, so `install()` wraps that getter, and `scrollToAnchor`
 * with it, once for every view. Nothing in the section's document changes.
 *
 * A page counts as blank only when nothing starts on it and nothing is drawn
 * on it: an empty paragraph with a height keeps its page after a page break.
 * Only the pages after the last one with something on it go, so a blank page
 * in the middle stays, and so does the first page of an empty section. A
 * right-to-left section keeps foliate's count, because foliate places its
 * pages from the section's end by that same count.
 */
export class FoliateTrailingBlankPageDataSource {
    /**
     * Each paginator's count by the layout it was made for, kept only until
     * the task's microtasks run: foliate reads `pages` several times in one
     * page turn, and a count can walk the whole section. A new layout drops it:
     * its boxes may end elsewhere under the same count of foliate's.
     */
    private readonly _filledPageCounts = new Map<Paginator, Map<string, number>>();
    private _isInstalled: boolean = false;

    /**
     * Wraps `pages`, `scrollToAnchor` and `render` of every `Paginator`. Must
     * run before any book opens, and before `FoliatePictureLimitDataSource`
     * wraps `render`, which lays out twice in one call.
     */
    install(): void {
        // Idempotence guard: the patch is global — installing twice would
        // wrap the wrapped members.
        if (this._isInstalled) {
            return;
        }
        this._isInstalled = true;

        const readNativePages = Object.getOwnPropertyDescriptor(Paginator.prototype, 'pages')!
            .get as () => number;
        const countPages = this._countPages.bind(this);
        Object.defineProperty(Paginator.prototype, 'pages', {
            configurable: true,
            get(this: Paginator): number {
                return countPages(this, readNativePages.call(this));
            },
        });

        const renderNative = Paginator.prototype.render;
        const filledPageCounts = this._filledPageCounts;
        Paginator.prototype.render = function render(this: Paginator): void {
            filledPageCounts.delete(this);
            renderNative.call(this);
        };

        const scrollToNativeAnchorAsync = Paginator.prototype.scrollToAnchor;
        const isPastLastPage = this._isPastLastPage.bind(this);
        Paginator.prototype.scrollToAnchor = function scrollToAnchor(
            this: Paginator,
            anchor: unknown,
            select?: boolean,
        ): Promise<void> {
            const isBlankPage = this.pages < readNativePages.call(this)
                && isPastLastPage(this, anchor);
            // A fraction of 1 is the section's last page.
            return scrollToNativeAnchorAsync.call(this, isBlankPage ? 1 : anchor, select);
        };
    }

    /** How many pages the section [paginator] holds has. */
    countSectionPages(paginator: Paginator): number {
        return paginator.pages - VIRTUAL_PAGE_COUNT;
    }

    /**
     * Whether nothing is on the last column of the last page of the section
     * [paginator] holds, by what makes a page blank. Walks the section from its
     * end, only as far back as the last thing on an earlier page.
     */
    isLastColumnBlank(paginator: Paginator): boolean {
        const doc = paginator.getContents()[0]?.doc;
        const columnCount = paginator.columnCount ?? 1;
        const lastColumn = this.countSectionPages(paginator) * columnCount;
        if (!doc?.body) {
            return false;
        }
        const walker = this._buildWalkerFromEnd(doc);
        for (
            let node: Node | null = walker.currentNode;
            node && node !== doc.body;
            node = walker.previousNode()
        ) {
            const column = this._findLastColumnOf(node, paginator, columnCount);
            if (column >= lastColumn) {
                return false;
            }
            if (column > 0 && column <= lastColumn - columnCount) {
                return true;
            }
        }
        return true;
    }

    /**
     * [nativePages], foliate's count for the section [paginator] holds, less
     * the blank pages at the section's end. Both counts include the virtual pages.
     */
    private _countPages(paginator: Paginator, nativePages: number): number {
        const pageCount = nativePages - VIRTUAL_PAGE_COUNT;
        if (paginator.scrolled || !(pageCount > 1)) {
            return nativePages;
        }
        const { size, sideProp, columnCount } = paginator;
        const layoutKey = [pageCount, size, sideProp, columnCount].join();
        const cachedCount = this._filledPageCounts.get(paginator)?.get(layoutKey);
        if (cachedCount !== undefined) {
            return cachedCount + VIRTUAL_PAGE_COUNT;
        }
        const filledPageCount = this._countFilledPages(paginator, pageCount);
        this._filledPageCounts.set(paginator, new Map([[layoutKey, filledPageCount]]));
        queueMicrotask(this._filledPageCounts.clear.bind(this._filledPageCounts));
        return filledPageCount + VIRTUAL_PAGE_COUNT;
    }

    /**
     * How many of the [pageCount] pages of the section [paginator] holds are
     * left once the blank ones at its end go; at least 1. Walks the section
     * from its end and stops as soon as the last page has something on it.
     */
    private _countFilledPages(paginator: Paginator, pageCount: number): number {
        const doc = paginator.getContents()[0]?.doc;
        if (!doc?.body || this._isRightToLeft(doc)) {
            return pageCount;
        }
        const walker = this._buildWalkerFromEnd(doc);
        let filledPageCount = 1;
        for (
            let node: Node | null = walker.currentNode;
            node && node !== doc.body && filledPageCount < pageCount;
            node = walker.previousNode()
        ) {
            filledPageCount = Math.max(filledPageCount, this._findLastColumnOf(node, paginator, 1));
        }
        return Math.min(filledPageCount, pageCount);
    }

    /** A walker over the elements and texts of [doc]'s body, at the last one. */
    private _buildWalkerFromEnd(doc: Document): TreeWalker {
        const walker = doc.createTreeWalker(
            doc.body,
            NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
        );
        while (walker.lastChild()) {
            // Down to the section's last node.
        }
        return walker;
    }

    /**
     * The last column [node] keeps, counted from 1, where a page has
     * [columnCount]; 0 for a node with no box. With one it is the last page.
     */
    private _findLastColumnOf(node: Node, paginator: Paginator, columnCount: number): number {
        const rects = this._listVisibleRects(node);
        if (rects.length === 0) {
            return 0;
        }
        const isVertical = this._isVertical(paginator);
        const size = paginator.size / columnCount;
        const doc = node.ownerDocument!;
        const rootRect = doc.documentElement.getBoundingClientRect();
        if (!isVertical && this._isRightToLeft(doc)) {
            return this._findLastColumnFromRight(node, rects, rootRect.right, size);
        }
        const rootStart = isVertical ? rootRect.top : rootRect.left;
        if (node.nodeType === Node.ELEMENT_NODE && !this._isDrawn(node as Element)) {
            // Its box shows nothing, so only the page it starts on counts.
            const start = (isVertical ? rects[0].top : rects[0].left) - rootStart;
            return Math.floor((start + EDGE_TOLERANCE) / size) + 1;
        }
        const ends = rects.map((rect) => (isVertical ? rect.bottom : rect.right) - rootStart);
        return Math.ceil((Math.max(...ends) - EDGE_TOLERANCE) / size);
    }

    /** The same where columns of [size] follow one another leftward from [rootStart]. */
    private _findLastColumnFromRight(
        node: Node,
        rects: readonly DOMRect[],
        rootStart: number,
        size: number,
    ): number {
        if (node.nodeType === Node.ELEMENT_NODE && !this._isDrawn(node as Element)) {
            return Math.floor((rootStart - rects[0].right + EDGE_TOLERANCE) / size) + 1;
        }
        const ends = rects.map((rect) => rootStart - rect.left);
        return Math.ceil((Math.max(...ends) - EDGE_TOLERANCE) / size);
    }

    /** The boxes of [node] with an area; none for a text node of white space only. */
    private _listVisibleRects(node: Node): DOMRect[] {
        let measured: Element | Range = node as Element;
        if (node.nodeType === Node.TEXT_NODE) {
            // A no-break space is text the book put there, so it counts.
            if (!/[^ \t\r\n\f]/.test((node as Text).data)) {
                return [];
            }
            measured = node.ownerDocument!.createRange();
            measured.selectNodeContents(node);
        }
        return Array.from(measured.getClientRects())
            .filter((rect) => rect.width > 0 && rect.height > 0);
    }

    /** Whether [element] shows something itself, apart from its children. */
    private _isDrawn(element: Element): boolean {
        if (element.matches(DRAWN_ELEMENT_SELECTOR)) {
            return true;
        }
        const view = element.ownerDocument.defaultView!;
        if (this._isPainted(view.getComputedStyle(element))) {
            return true;
        }
        return ['::before', '::after'].some((pseudoElement) => {
            const style = view.getComputedStyle(element, pseudoElement);
            if (['', 'none', 'normal'].includes(style.content)) {
                return false;
            }
            // A clearfix's `content: " "` shows nothing.
            return /[^\s"']/.test(style.content) || this._isPainted(style);
        });
    }

    /** Whether a box of [style] shows a background, a border, an outline or a shadow. */
    private _isPainted(style: CSSStyleDeclaration): boolean {
        const borderWidths = [
            style.borderTopWidth,
            style.borderRightWidth,
            style.borderBottomWidth,
            style.borderLeftWidth,
        ];
        // A computed colour is `rgba(…, 0)` when it is fully transparent.
        const isTransparent = style.backgroundColor.startsWith('rgba')
            && style.backgroundColor.endsWith(', 0)');
        return style.backgroundImage !== 'none'
            || !isTransparent
            || style.boxShadow !== 'none'
            || (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0)
            || borderWidths.some((width) => parseFloat(width) > 0);
    }

    /** Whether [anchor], a target foliate scrolls to, stands on a page left out of the count. */
    private _isPastLastPage(paginator: Paginator, anchor: unknown): boolean {
        const target = this._findMeasurableTarget(anchor);
        if (target === null) {
            return false;
        }
        // The box foliate itself scrolls to (`Paginator.#scrollToAnchor`).
        const rects = Array.from(target.getClientRects());
        const rect = rects.find(({ width, height }) => width > 0 && height > 0) ?? rects[0];
        if (rect === undefined) {
            return false;
        }
        const start = this._isVertical(paginator) ? rect.top : rect.left;
        return Math.floor(start / paginator.size) + 1 > this.countSectionPages(paginator);
    }

    /**
     * What [anchor] is measured by; null for a fraction. A collapsed range may
     * have no box, so the node at it stands in, as in foliate's `uncollapse`.
     */
    private _findMeasurableTarget(anchor: unknown): Element | Range | null {
        if (typeof anchor !== 'object' || anchor === null) {
            return null;
        }
        // An element has no `collapsed`, so it is measured as it is, too.
        const range = anchor as Range;
        if (!range.collapsed) {
            return range;
        }
        const { endContainer, endOffset } = range;
        if (endContainer.nodeType !== Node.ELEMENT_NODE) {
            return endContainer.parentElement;
        }
        const node = endContainer.childNodes[endOffset];
        return (node?.nodeType === Node.ELEMENT_NODE ? node : endContainer) as Element;
    }

    /** Whether pages follow one another downward, as they do in vertical text. */
    private _isVertical(paginator: Paginator): boolean {
        return paginator.sideProp === 'height';
    }

    /** Whether foliate lays [doc] out right to left (`getDirection` in `paginator.js`). */
    private _isRightToLeft(doc: Document): boolean {
        return doc.body.dir === 'rtl'
            || doc.documentElement.dir === 'rtl'
            || doc.defaultView!.getComputedStyle(doc.body).direction === 'rtl';
    }
}
