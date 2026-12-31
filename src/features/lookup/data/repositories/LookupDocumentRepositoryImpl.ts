import { BOOK_TEXT_INLINE_TAGS } from '../../../../core/book-text/domain/entities/BookTextInlineTags';
import type {
    BookTextDocumentRepository,
} from '../../../../core/book-text/domain/repositories/BookTextDocumentRepository';
import type {
    FoliateFootnoteDataSource,
} from '../../../../core/foliate/data/data_sources/FoliateFootnoteDataSource';
import { SHARED_TAPPED_CONTROL_SELECTOR } from '../../../../core/shared/domain/entities/SharedTappedControlSelector';
import { LookupBlockTextEntity } from '../../domain/entities/LookupBlockTextEntity';
import { LookupPointerEntity } from '../../domain/entities/LookupPointerEntity';
import { LookupRectEntity } from '../../domain/entities/LookupRectEntity';
import { LookupTapEntity } from '../../domain/entities/LookupTapEntity';
import { LookupTextPointEntity } from '../../domain/entities/LookupTextPointEntity';
import type { LookupTextSpanEntity } from '../../domain/entities/LookupTextSpanEntity';
import { LookupWordPlaceEntity } from '../../domain/entities/LookupWordPlaceEntity';
import type { LookupDocumentRepository } from '../../domain/repositories/LookupDocumentRepository';
import type { LookupTapListener } from '../../domain/repositories/LookupTapListener';
import type { LookupCaretDocument } from '../../types/LookupCaretDocument';

/** What a `<ruby>` holds beside its characters: their readings, and the brackets around those. */
const READING_TAGS: ReadonlySet<string> = new Set(['rp', 'rt', 'rtc']);

/** Matches the elements of {@link READING_TAGS}. */
const READING_SELECTOR = Array.from(READING_TAGS).join(',');

/** What the block's text has where two pieces of text stand apart. */
const GAP = ' ';

/** Reads taps, carets and word boxes from a section document's DOM and layout. */
export class LookupDocumentRepositoryImpl implements LookupDocumentRepository {
    constructor(
        private readonly _bookTextDocumentRepository: BookTextDocumentRepository,
        private readonly _foliateFootnoteDataSource: FoliateFootnoteDataSource,
    ) {}

    listenTaps(doc: Document, listener: LookupTapListener): void {
        doc.addEventListener('pointerdown', (event) => {
            const { clientX, clientY, timeStamp } = event;
            listener.onTapStart(new LookupPointerEntity(clientX, clientY, timeStamp));
        });
        doc.addEventListener('pointerup', (event) => {
            const {
                clientX, clientY, target, timeStamp,
            } = event;
            listener.onTapEnd(new LookupTapEntity(doc, clientX, clientY, target, timeStamp));
        });
    }

    hasSelection(doc: Document): boolean {
        const sel = doc.getSelection();
        return !!sel && !sel.isCollapsed;
    }

    isOnControl(tap: LookupTapEntity): boolean {
        return (tap.target as Element).closest(SHARED_TAPPED_CONTROL_SELECTOR) !== null;
    }

    findTappedText(tap: LookupTapEntity): LookupTextPointEntity | null {
        if (this._isInReading(tap.target as Element)) {
            return null;
        }
        const caret = this._findVisibleTextCaret(tap.doc, tap.x, tap.y);
        if (!caret || this._isInReading(caret.startContainer.parentElement!)) {
            return null;
        }
        // _findVisibleTextCaret only hands out a caret inside a Text node.
        const node = caret.startContainer as Text;
        const offset = this._findCharOffsetAtPoint(tap.doc, node, caret.startOffset, tap.x, tap.y);
        return new LookupTextPointEntity(node, offset, node.data);
    }

    readBlockText(point: LookupTextPointEntity): LookupBlockTextEntity {
        return this._joinTexts(this._listBlockTextNodes(this._findBlock(point)), point);
    }

    readUnbrokenText(point: LookupTextPointEntity): LookupBlockTextEntity {
        const nodes = this._listBlockTextNodes(this._findBlock(point));
        const index = nodes.indexOf(point.node);
        const before = nodes.slice(0, index);
        const after = nodes.slice(index);
        return this._joinTexts([
            ...before.slice(before.lastIndexOf(null) + 1),
            ...after.slice(0, [...after, null].indexOf(null)),
        ], point);
    }

    readBlockLines(doc: Document, point: LookupTextPointEntity): LookupBlockTextEntity | null {
        const walker = this._buildWalkerPastReadings(doc, this._findBlock(point));
        let text = '';
        let nodeStart: number | null = null;
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (node === point.node) {
                nodeStart = text.length;
            }
            if (node.nodeType !== Node.ELEMENT_NODE) {
                text += (node as Text).data;
            } else if (!this._isInsideLine(node)) {
                text += '\n';
            }
        }
        return nodeStart === null
            ? null
            : new LookupBlockTextEntity(text, nodeStart + point.offset, nodeStart);
    }

    buildBlockRange(
        doc: Document,
        point: LookupTextPointEntity,
        span: LookupTextSpanEntity,
    ): Range {
        const block = this._findBlock(point);
        const first = this._findBlockCharacter(block, span.start);
        const last = this._findBlockCharacter(block, span.start + span.length - 1);
        const range = doc.createRange();
        range.setStart(first.node, first.offset);
        range.setEnd(last.node, last.offset + 1);
        return range;
    }

    listTextBoxes(range: Range): DOMRect[] {
        const root = range.commonAncestorContainer;
        if (root.nodeType !== Node.ELEMENT_NODE) {
            return Array.from(range.getClientRects());
        }
        const walker = this._buildWalkerPastReadings(root.ownerDocument!, root as Element);
        const boxes: DOMRect[] = [];
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (node.nodeType !== Node.ELEMENT_NODE && range.intersectsNode(node)) {
                const part = range.cloneRange();
                if (node !== range.startContainer) {
                    part.setStart(node, 0);
                }
                if (node !== range.endContainer) {
                    part.setEnd(node, (node as Text).length);
                }
                boxes.push(...part.getClientRects());
            }
        }
        return boxes;
    }

    clearSelection(doc: Document): void {
        doc.getSelection()?.removeAllRanges();
    }

    findWordPlace(
        doc: Document,
        point: LookupTextPointEntity,
        start: number,
        length: number,
        scale: number,
    ): LookupWordPlaceEntity | null {
        const range = doc.createRange();
        range.setStart(point.node, start);
        range.setEnd(point.node, start + length);
        const domRect = range.getBoundingClientRect();
        if (domRect.width === 0 && domRect.height === 0) {
            return null;
        }
        return new LookupWordPlaceEntity(range, this._convertToTopLevelRect(doc, domRect, scale));
    }

    /** The text of [nodes], null being a gap, with where [point], in one of them, falls. */
    private _joinTexts(
        nodes: readonly (Text | null)[],
        point: LookupTextPointEntity,
    ): LookupBlockTextEntity {
        const texts = nodes.map((node) => node?.data ?? GAP);
        const nodeStart = texts.slice(0, nodes.indexOf(point.node)).join('').length;
        return new LookupBlockTextEntity(texts.join(''), nodeStart + point.offset, nodeStart);
    }

    /** Where the character at [index] of [block]'s text is, in the text node that holds it. */
    private _findBlockCharacter(block: Element, index: number): LookupTextPointEntity {
        const nodes = this._listBlockTextNodes(block);
        const texts = nodes.map((node) => node?.data ?? GAP);
        let position = 0;
        let offset = index;
        while (offset >= texts[position].length) {
            offset -= texts[position].length;
            position += 1;
        }
        // A span starts and ends on a character of a word, never on a gap.
        return new LookupTextPointEntity(nodes[position] as Text, offset, texts[position]);
    }

    /**
     * The text nodes under [parent] in order, but for those of the readings
     * the book writes, with null for a gap: where the text on the two sides is
     * not one word. There is one on each side of every element that is not
     * inside a line of text (`<br>`, an image, a block), except `<wbr>`, which
     * only allows a line to break, and of every link to a footnote, whose number
     * follows the word it is about. A reading leaves none: the word it is
     * written beside goes on after it (<ruby>面喰<rt>めんくら</rt></ruby>った).
     */
    private _listBlockTextNodes(parent: Element): readonly (Text | null)[] {
        return Array.from(parent.childNodes).flatMap((child) => {
            if (child.nodeType === Node.TEXT_NODE || child.nodeType === Node.CDATA_SECTION_NODE) {
                return [child as Text];
            }
            if (child.nodeType !== Node.ELEMENT_NODE) {
                return [];
            }
            const element = child as Element;
            if (READING_TAGS.has(this._readTagOf(element))) {
                return [];
            }
            const nodes = this._listBlockTextNodes(element);
            if (!this._isInsideLine(element)) {
                return [null, ...nodes, null];
            }
            return element.matches('a[href]')
                && this._foliateFootnoteDataSource.isFootnoteReference(element)
                ? [null, ...nodes, null]
                : nodes;
        });
    }

    /** Walks the elements and the text under [root], but for the readings the book writes. */
    private _buildWalkerPastReadings(doc: Document, root: Element): TreeWalker {
        return doc.createTreeWalker(
            root,
            NodeFilter.SHOW_TEXT | NodeFilter.SHOW_CDATA_SECTION | NodeFilter.SHOW_ELEMENT,
            (node) => (READING_TAGS.has(this._readTagOf(node))
                ? NodeFilter.FILTER_REJECT
                : NodeFilter.FILTER_ACCEPT),
        );
    }

    /**
     * Whether the text goes on past the element [node] on the same line:
     * `<wbr>` too, which only allows a line to break.
     */
    private _isInsideLine(node: Node): boolean {
        const tag = this._readTagOf(node);
        return tag === 'wbr' || BOOK_TEXT_INLINE_TAGS.has(tag);
    }

    /** Whether [element] is, or sits in, a reading the book writes beside its characters. */
    private _isInReading(element: Element): boolean {
        return element.closest(READING_SELECTOR) !== null;
    }

    /** The tag of [node] in lower case; that of a text node is `#text`. */
    private _readTagOf(node: Node): string {
        return node.nodeName.toLowerCase();
    }

    /**
     * The nearest element around [point] that is not inside a line of text,
     * nor a reading beside one: a point in a reading is in the block of its word.
     */
    private _findBlock(point: LookupTextPointEntity): Element {
        let block: Element = point.node.parentElement!;
        let tag = block.localName.toLowerCase();
        while (block.parentElement
            && (BOOK_TEXT_INLINE_TAGS.has(tag) || READING_TAGS.has(tag))) {
            block = block.parentElement;
            tag = block.localName.toLowerCase();
        }
        return block;
    }

    /**
     * The caret under the finger when it falls in text the reader can see
     * there; a tap on any other is a tap on empty space. The caret falls in
     * the text nearest the finger on its line, painted or not; text under
     * `inert` shows, but HTML takes it out of every interaction.
     */
    private _findVisibleTextCaret(doc: Document, x: number, y: number): Range | null {
        const caret = this._findCaretRangeFromPoint(doc, x, y);
        if (!caret) {
            return null;
        }
        const node = caret.startContainer;
        if (node.nodeType !== Node.TEXT_NODE
            || !this._bookTextDocumentRepository.isVisibleOnPage(node as Text)
            || node.parentElement!.closest('[inert]') !== null) {
            return null;
        }
        return caret;
    }

    /**
     * Map the iframe-local range rect to the top-level WebView viewport by
     * adding the section iframe's own position. In paginated column layout
     * the iframe spans ALL columns inside a scrolling container, so the
     * iframe-local rect is column-shifted (often off-screen) relative to
     * what's visible; `frameElement`'s rect (same-origin) reflects that
     * scroll + offset. A fixed-layout frame is drawn scaled to fit (gotcha
     * #43), and the rect is in the document's own pixels, so it is scaled
     * the same way. Flutter then adds the WebView's global origin. Falls
     * back to the raw rect if the frame element is unreachable.
     */
    private _convertToTopLevelRect(
        doc: Document,
        domRect: DOMRect,
        scale: number,
    ): LookupRectEntity {
        const frameRect = doc.defaultView?.frameElement?.getBoundingClientRect();
        const originX = frameRect?.left ?? 0;
        const originY = frameRect?.top ?? 0;
        return new LookupRectEntity(
            originX + domRect.left * scale,
            originY + domRect.top * scale,
            domRect.width * scale,
            domRect.height * scale,
        );
    }

    /**
     * Caret hit-test. `caretRangeFromPoint` is the WebKit / Blink standard
     * (both engine families this app ships on); `caretPositionFromPoint`
     * is the spec name some engines expose instead, used as a fallback.
     */
    private _findCaretRangeFromPoint(doc: Document, x: number, y: number): Range | null {
        const docWithCaret: LookupCaretDocument = doc;
        if (typeof docWithCaret.caretRangeFromPoint === 'function') {
            return docWithCaret.caretRangeFromPoint(x, y);
        }
        if (typeof docWithCaret.caretPositionFromPoint === 'function') {
            const pos = docWithCaret.caretPositionFromPoint(x, y);
            if (!pos) {
                return null;
            }
            const range = doc.createRange();
            // Only the start is read; a start past the new range's end moves the end too.
            range.setStart(pos.offsetNode, pos.offset);
            return range;
        }
        return null;
    }

    /**
     * The offset of the character under (x, y), given the caret the hit-test
     * returned. `caretRangeFromPoint` answers with the nearest caret
     * boundary, so a point on the far half of a glyph (right half across a
     * line, lower half in vertical-rl) puts the caret AFTER that glyph: the
     * character before the caret is the tapped one when one of its boxes
     * holds the point. A point in neither glyph (the gap between lines) keeps
     * the character after the caret. Works in UTF-16 units, like the rest of
     * this file.
     */
    private _findCharOffsetAtPoint(
        doc: Document,
        node: Text,
        caretOffset: number,
        x: number,
        y: number,
    ): number {
        if (caretOffset === 0) {
            return caretOffset;
        }
        const before = doc.createRange();
        before.setStart(node, caretOffset - 1);
        before.setEnd(node, caretOffset);
        const isBeforeTapped = Array.from(before.getClientRects())
            .some((rect) => this._isPointInRect(x, y, rect));
        return isBeforeTapped ? caretOffset - 1 : caretOffset;
    }

    // Edges count as inside, so a point on the line two glyphs share goes to the
    // one before the caret.
    private _isPointInRect(x: number, y: number, rect: DOMRect): boolean {
        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    }
}
