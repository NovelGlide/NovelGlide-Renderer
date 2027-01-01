import { BOOK_TEXT_INLINE_TAGS } from '../../../../core/book-text/domain/entities/BookTextInlineTags';
import type { BookTextBlockDataSource } from '../../../../core/book-text/data/data_sources/BookTextBlockDataSource';
import type { FoliatePageDocumentEntity } from '../../../../core/foliate/domain/entities/FoliatePageDocumentEntity';
import { ScreenReaderPieceEntity } from '../../domain/entities/ScreenReaderPieceEntity';
import { ScreenReaderPieceKindEnum } from '../../domain/entities/ScreenReaderPieceKindEnum';

/** Elements with nothing to read in them: never shown, or a reading over a ruby's text. */
const UNREAD_TAGS: ReadonlySet<string> = new Set([
    'rt', 'rp', 'rtc', 'script', 'style', 'noscript', 'title', 'desc', 'metadata',
]);

/** Computed `display` values of a box that stands in its parent's line. */
const INLINE_DISPLAY = /inline|contents|ruby|none/;

/** A table's cells, each read as one piece whatever it is laid out of. */
const CELL_SELECTOR = 'td, th';

const LINK_SELECTOR = 'a[href]';
const HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6';

/** What the book says is there for its looks alone. */
const DECORATION_SELECTOR = '[aria-hidden="true"], [role="presentation"], [role="none"]';

/** A `math` element, by whatever prefix the book writes it with (gotcha #50). */
const FORMULA_TAG = /(^|:)math$/;

const LOW_SURROGATE = /^[\uDC00-\uDFFF]/;

/** Between two pieces: what follows starts one of its own. */
const BREAK = null;

/**
 * Cuts what a page shows into the pieces a screen reader stops at, in the
 * order of the document: a paragraph, or the line a `br` ends, is one, and is
 * cut again where a column ends, and around a link, a picture and a formula.
 *
 * It is cut anew each time and only as far as the page shows it: a book's
 * layout changes under it, and a piece's key comes out the same.
 */
export class ScreenReaderPieceDataSource {
    constructor(private readonly _bookTextBlockDataSource: BookTextBlockDataSource) {}

    /**
     * The pieces of what [page] shows, with each of [badges], by the table or
     * formula it opens, beside that: a table's before it and a formula's after it.
     *
     * Where there is nothing else, the pictures the book says are for looks
     * alone are pieces too: the page isn't blank.
     */
    cutPage(
        page: FoliatePageDocumentEntity,
        badges: ReadonlyMap<Element, Element>,
    ): ScreenReaderPieceEntity[] {
        const pieces = this._cut(page, badges, false);
        return pieces.length > 0 ? pieces : this._cut(page, badges, true);
    }

    private _cut(
        page: FoliatePageDocumentEntity,
        badges: ReadonlyMap<Element, Element>,
        hasDecorations: boolean,
    ): ScreenReaderPieceEntity[] {
        const pieces: (ScreenReaderPieceEntity | null)[] = [];
        // A fixed-layout page of an SVG has no `body`.
        const root = page.doc.body ?? page.doc.documentElement;
        this._cutNode(root, page, badges, hasDecorations, pieces);
        return pieces.filter((piece) => piece !== BREAK)
            .filter((piece) => !piece.isBlank)
            .map((piece) => piece.trim());
    }

    /** Adds to [pieces] what [page] shows of [node]. */
    private _cutNode(
        node: Node,
        page: FoliatePageDocumentEntity,
        badges: ReadonlyMap<Element, Element>,
        hasDecorations: boolean,
        pieces: (ScreenReaderPieceEntity | null)[],
    ): void {
        // What a closed `<details>` folds away has boxes too in a recent WebView.
        if (this._bookTextBlockDataSource.isFolded(node)) {
            return;
        }
        if (node.nodeType === Node.TEXT_NODE) {
            this._cutText(node as Text, page, pieces);
            return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) {
            return;
        }
        const element = node as Element;
        if (this._isUnread(element, hasDecorations)) {
            return;
        }
        if (['br', 'hr'].includes(element.localName)) {
            this._endPiece(element, pieces);
        } else if (this._isPicture(element)) {
            this._cutPicture(element, page, hasDecorations, pieces);
        } else if (FORMULA_TAG.test(element.localName)) {
            this._addFormula(element, page, pieces);
            this._addBadge(element, page, badges, pieces);
        } else if (
            element.closest('svg') !== null || page.hasPartOf(this._readContentBox(element))
        ) {
            this._cutChildren(element, page, badges, hasDecorations, pieces);
        }
    }

    private _cutChildren(
        element: Element,
        page: FoliatePageDocumentEntity,
        badges: ReadonlyMap<Element, Element>,
        hasDecorations: boolean,
        pieces: (ScreenReaderPieceEntity | null)[],
    ): void {
        const isBlock = this._isBlock(element);
        if (isBlock) {
            this._endPiece(element, pieces);
        }
        // `content-visibility: hidden` draws nothing in the element, and keeps the boxes.
        if (this._readStyle(element).getPropertyValue('content-visibility') !== 'hidden') {
            this._addBadge(element, page, badges, pieces);
            for (const child of Array.from(element.childNodes)) {
                this._cutNode(child, page, badges, hasDecorations, pieces);
            }
        }
        if (isBlock) {
            this._endPiece(element, pieces);
        }
    }

    /** Whether nothing in [element] is read. */
    private _isUnread(element: Element, hasDecorations: boolean): boolean {
        if (UNREAD_TAGS.has(element.localName)) {
            return true;
        }
        // A role that is for looks takes nothing from the text in it.
        const isLeftOut = element.getAttribute('aria-hidden') === 'true'
            || this._isPicture(element);
        return !hasDecorations && isLeftOut && element.matches(DECORATION_SELECTOR);
    }

    /** Adds what [page] shows of [text], one piece for each column. */
    private _cutText(
        text: Text,
        page: FoliatePageDocumentEntity,
        pieces: (ScreenReaderPieceEntity | null)[],
    ): void {
        const range = text.ownerDocument.createRange();
        range.selectNodeContents(text);
        const boxes = this._listBoxes(range);
        if (boxes.length === 0) {
            // White space between two elements, which takes no room at a line's end.
            if (text.data !== '') {
                this._addSpace(pieces);
            }
            return;
        }
        const columns = new Set(boxes.map((box) => page.findColumn(box)));
        const lastColumn = Math.max(...columns);
        for (const column of Array.from(columns)) {
            if (page.hasColumn(column) && this._isVisible(text.parentElement!)) {
                const start = this._findColumnStart(text, page, column);
                const end = column === lastColumn
                    ? text.length
                    : this._findColumnStart(text, page, column + 1);
                const ownBoxes = boxes.filter((box) => page.findColumn(box) === column);
                this._addText(text, text.data.slice(start, end), ownBoxes, column, page, pieces);
            }
        }
    }

    /** Where in [text] its part in [column] and after starts, found by halves. */
    private _findColumnStart(text: Text, page: FoliatePageDocumentEntity, column: number): number {
        let low = 0;
        let high = text.length;
        while (low < high) {
            const middle = Math.floor((low + high) / 2);
            if (this._findColumnAt(text, middle, page) >= column) {
                high = middle;
            } else {
                low = middle + 1;
            }
        }
        return LOW_SURROGATE.test(text.data.slice(low)) ? low + 1 : low;
    }

    /** The column of the first character from [offset] on that has a box; infinite for none. */
    private _findColumnAt(text: Text, offset: number, page: FoliatePageDocumentEntity): number {
        const range = text.ownerDocument.createRange();
        for (let at = offset; at < text.length; at++) {
            range.setStart(text, at);
            range.setEnd(text, at + 1);
            const [box] = this._listBoxes(range);
            if (box !== undefined) {
                return page.findColumn(box);
            }
        }
        return Infinity;
    }

    private _addText(
        node: Text,
        text: string,
        boxes: readonly DOMRect[],
        column: number,
        page: FoliatePageDocumentEntity,
        pieces: (ScreenReaderPieceEntity | null)[],
    ): void {
        const parent = node.parentElement!;
        const link = parent.closest(LINK_SELECTOR);
        const textKind = parent.closest(HEADING_SELECTOR) === null
            ? ScreenReaderPieceKindEnum.Text
            : ScreenReaderPieceKindEnum.Heading;
        const kind = link === null ? textKind : ScreenReaderPieceKindEnum.Link;
        const piece = this._buildPiece(node, kind, text, boxes, column, page, link);
        const before = pieces[pieces.length - 1];
        if (before?.isContinuedBy(piece)) {
            pieces.splice(-1, 1, before.join(piece));
        } else {
            pieces.push(piece);
        }
    }

    /** Adds the picture [element] is or holds, and the text an SVG draws. */
    private _cutPicture(
        element: Element,
        page: FoliatePageDocumentEntity,
        hasDecorations: boolean,
        pieces: (ScreenReaderPieceEntity | null)[],
    ): void {
        const label = this._readPictureLabel(element);
        if (element.localName !== 'svg') {
            // An empty `alt` says the picture is for its looks alone.
            if (label !== '' || element.getAttribute('alt') === null || hasDecorations) {
                this._addElement(
                    element, page, ScreenReaderPieceKindEnum.Image, label, element, pieces,
                );
            }
            return;
        }
        const images = Array.from(element.querySelectorAll('image'));
        if (images.length > 0 || label !== '' || hasDecorations) {
            this._addElement(
                element, page, ScreenReaderPieceKindEnum.Image, label, images[0] ?? null, pieces,
            );
        }
        if (label !== '') {
            return;
        }
        for (const text of Array.from(element.querySelectorAll('text, foreignObject'))) {
            this._cutNode(text, page, new Map(), hasDecorations, pieces);
        }
    }

    /** What the book calls the picture [element]; empty when it says nothing. */
    private _readPictureLabel(element: Element): string {
        const title = Array.from(element.children).find((child) => child.localName === 'title')
            ?? element.querySelector('image > title');
        const label = element.getAttribute('aria-label')
            ?? element.getAttribute('alt')
            ?? title?.textContent;
        return label?.trim() ?? '';
    }

    private _addElement(
        element: Element,
        page: FoliatePageDocumentEntity,
        kind: ScreenReaderPieceKindEnum,
        text: string,
        target: Element | null,
        pieces: (ScreenReaderPieceEntity | null)[],
    ): void {
        const boxes = this._listBoxes(element);
        if (boxes.length === 0) {
            return;
        }
        const column = page.findColumn(boxes[0]);
        if (page.hasColumn(column) && this._isVisible(element)) {
            pieces.push(this._buildPiece(element, kind, text, boxes, column, page, target));
        }
    }

    private _addFormula(
        element: Element,
        page: FoliatePageDocumentEntity,
        pieces: (ScreenReaderPieceEntity | null)[],
    ): void {
        const label = element.getAttribute('aria-label') ?? element.getAttribute('alttext') ?? '';
        this._addElement(element, page, ScreenReaderPieceKindEnum.Formula, label, null, pieces);
    }

    /** Adds the badge of [content], on the page [content] starts on. */
    private _addBadge(
        content: Element,
        page: FoliatePageDocumentEntity,
        badges: ReadonlyMap<Element, Element>,
        pieces: (ScreenReaderPieceEntity | null)[],
    ): void {
        const badge = badges.get(content);
        const [start] = this._listBoxes(content);
        if (badge === undefined || start === undefined || !page.hasColumn(page.findColumn(start))) {
            return;
        }
        // It is drawn outside the document, over its frame.
        const box = badge.getBoundingClientRect();
        const frame = page.doc.defaultView!.frameElement!.getBoundingClientRect();
        const ownBox = new DOMRect(
            box.left - frame.left, box.top - frame.top, box.width, box.height,
        );
        pieces.push(this._buildPiece(
            content,
            ScreenReaderPieceKindEnum.Badge,
            badge.getAttribute('aria-label')!,
            [ownBox],
            page.findColumn(start),
            page,
            badge,
        ));
    }

    private _buildPiece(
        node: Node,
        kind: ScreenReaderPieceKindEnum,
        text: string,
        boxes: readonly DOMRect[],
        column: number,
        page: FoliatePageDocumentEntity,
        target: Element | null,
    ): ScreenReaderPieceEntity {
        return new ScreenReaderPieceEntity(
            `${page.sectionIndex}:${this._readPath(node)}:${kind}:${column}`,
            kind,
            text,
            // The app's words for a badge are in the app's language.
            kind === ScreenReaderPieceKindEnum.Badge ? '' : this._readLanguage(node),
            column,
            page.toScreenX(Math.min(...boxes.map((box) => box.left))),
            page.toScreenY(Math.min(...boxes.map((box) => box.top))),
            page.toScreenX(Math.max(...boxes.map((box) => box.right))),
            page.toScreenY(Math.max(...boxes.map((box) => box.bottom))),
            target,
        );
    }

    /** Ends the piece before or after [element]; inside a table's cell, only its word. */
    private _endPiece(element: Element, pieces: (ScreenReaderPieceEntity | null)[]): void {
        const cell = element.closest(CELL_SELECTOR);
        if (cell === null || cell === element) {
            pieces.push(BREAK);
        } else {
            this._addSpace(pieces);
        }
    }

    private _addSpace(pieces: (ScreenReaderPieceEntity | null)[]): void {
        const last = pieces[pieces.length - 1];
        if (last) {
            pieces.splice(-1, 1, last.withText(`${last.text} `));
        }
    }

    private _isPicture(element: Element): boolean {
        return ['img', 'svg'].includes(element.localName);
    }

    /**
     * Whether [element] starts a line of its own. A first letter the book
     * floats beside its paragraph doesn't: its text goes on there.
     */
    private _isBlock(element: Element): boolean {
        if (element.matches(CELL_SELECTOR)) {
            return true;
        }
        const style = this._readStyle(element);
        const isFloatingLetter = style.float !== 'none'
            && BOOK_TEXT_INLINE_TAGS.has(element.localName);
        return !INLINE_DISPLAY.test(style.display) && !isFloatingLetter;
    }

    private _isVisible(element: Element): boolean {
        return this._readStyle(element).visibility !== 'hidden';
    }

    private _readStyle(element: Element): CSSStyleDeclaration {
        return element.ownerDocument.defaultView!.getComputedStyle(element);
    }

    /** The box around all that is in [element], which its own box may be smaller than. */
    private _readContentBox(element: Element): DOMRect {
        const range = element.ownerDocument.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect();
    }

    private _listBoxes(measured: Element | Range): DOMRect[] {
        return Array.from(measured.getClientRects())
            .filter((rect) => rect.width > 0 && rect.height > 0);
    }

    /**
     * The language the book gives [node]. foliate fills in an empty `lang` with
     * the book's own language, so `xml:lang`, which it leaves alone, comes first.
     */
    private _readLanguage(node: Node): string {
        const isElement = node.nodeType === Node.ELEMENT_NODE;
        let element = isElement ? node as Element : node.parentElement;
        for (; element !== null; element = element.parentElement) {
            const ownLanguage = element.getAttribute('xml:lang') ?? '';
            const language = ownLanguage === '' ? element.getAttribute('lang') ?? '' : ownLanguage;
            if (language !== '') {
                return language;
            }
        }
        return '';
    }

    /** Where [node] is in its document, the same in each view that holds the section. */
    private _readPath(node: Node): string {
        const steps: number[] = [];
        for (let at: Node = node; at.parentNode !== null; at = at.parentNode) {
            steps.unshift(Array.from<Node>(at.parentNode.childNodes).indexOf(at));
        }
        return steps.join('/');
    }
}
