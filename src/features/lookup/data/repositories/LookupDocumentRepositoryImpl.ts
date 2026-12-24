import type {
    BookTextDocumentRepository,
} from '../../../../core/book-text/domain/repositories/BookTextDocumentRepository';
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

/**
 * Elements that sit inside a line of text. The block a tap is in is the
 * nearest ancestor that is none of these, read by its tag rather than its
 * laid-out style: a book's own CSS rarely makes a paragraph inline, and the
 * tag needs no layout.
 */
const INLINE_TAGS: ReadonlySet<string> = new Set([
    'a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'data', 'del', 'dfn', 'em', 'font', 'i',
    'ins', 'kbd', 'mark', 'q', 'rb', 'rp', 'rt', 'ruby', 's', 'samp', 'small', 'span',
    'strong', 'sub', 'sup', 'time', 'tt', 'u', 'var',
]);

/** What a `<ruby>` holds beside its characters: their readings, and the brackets around those. */
const READING_TAGS: ReadonlySet<string> = new Set(['rp', 'rt', 'rtc']);

/** Reads taps, carets and word boxes from a section document's DOM and layout. */
export class LookupDocumentRepositoryImpl implements LookupDocumentRepository {
    constructor(private readonly _bookTextDocumentRepository: BookTextDocumentRepository) {}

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
        const caret = this._findVisibleTextCaret(tap.doc, tap.x, tap.y);
        if (!caret) {
            return null;
        }
        // _findVisibleTextCaret only hands out a caret inside a Text node.
        const node = caret.startContainer as Text;
        const offset = this._findCharOffsetAtPoint(tap.doc, node, caret.startOffset, tap.x, tap.y);
        return new LookupTextPointEntity(node, offset, node.data);
    }

    readBlockText(doc: Document, point: LookupTextPointEntity): LookupBlockTextEntity {
        const range = doc.createRange();
        range.selectNodeContents(this._findBlock(point));
        const text = range.toString();
        range.setEnd(point.node, point.offset);
        const offset = range.toString().length;
        return new LookupBlockTextEntity(text, offset, offset - point.offset);
    }

    readBlockTextWithoutReadings(
        doc: Document,
        point: LookupTextPointEntity,
    ): LookupBlockTextEntity | null {
        const walker = doc.createTreeWalker(
            this._findBlock(point),
            NodeFilter.SHOW_TEXT | NodeFilter.SHOW_CDATA_SECTION | NodeFilter.SHOW_ELEMENT,
            (node) => (READING_TAGS.has(this._readTagOf(node))
                ? NodeFilter.FILTER_REJECT
                : NodeFilter.FILTER_ACCEPT),
        );
        let text = '';
        let nodeStart: number | null = null;
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (node === point.node) {
                nodeStart = text.length;
            }
            if (node.nodeType !== Node.ELEMENT_NODE) {
                text += (node as Text).data;
            } else if (!INLINE_TAGS.has(this._readTagOf(node))) {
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
        const first = this._findBlockCharacter(doc, block, span.start);
        const last = this._findBlockCharacter(doc, block, span.start + span.length - 1);
        const range = doc.createRange();
        range.setStart(first.node, first.offset);
        range.setEnd(last.node, last.offset + 1);
        return range;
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

    /** Where the character at [index] of [block]'s text is, in the text node that holds it. */
    private _findBlockCharacter(
        doc: Document,
        block: Element,
        index: number,
    ): LookupTextPointEntity {
        // The text nodes in order, as `Range.toString()` joins them in readBlockText.
        const walker = doc.createTreeWalker(
            block,
            NodeFilter.SHOW_TEXT | NodeFilter.SHOW_CDATA_SECTION,
        );
        let node = walker.nextNode() as Text;
        let offset = index;
        while (offset >= node.length) {
            offset -= node.length;
            node = walker.nextNode() as Text;
        }
        return new LookupTextPointEntity(node, offset, node.data);
    }

    /** The tag of [node] in lower case; that of a text node is `#text`. */
    private _readTagOf(node: Node): string {
        return node.nodeName.toLowerCase();
    }

    /** The nearest element around [point] that is not inside a line of text. */
    private _findBlock(point: LookupTextPointEntity): Element {
        let block: Element = point.node.parentElement!;
        while (block.parentElement && INLINE_TAGS.has(block.localName.toLowerCase())) {
            block = block.parentElement;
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
