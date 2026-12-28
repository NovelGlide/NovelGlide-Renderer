import { ReadingAidTextStyleEntity } from '../../domain/entities/ReadingAidTextStyleEntity';
import type { ReadingAidDocumentRepository } from '../../domain/repositories/ReadingAidDocumentRepository';

// A character whose strokes fill its frame, so their middle is the middle of any character.
const SAMPLE_GLYPH = '國';

// A box is as high as its font when they differ by less than this, in px: browsers
// round a box's ascent and descent to whole pixels.
const BOX_HEIGHT_TOLERANCE = 1.5;

// A character a justified line gives no spare space of its own: not white space, and
// none of the Chinese or Japanese characters and symbols. The space between it and a
// Chinese character after it then goes to that character. The first ranges are
// letterlike symbols and Roman numerals, then enclosed numbers and dingbats; the last
// one is half of a character past U+FFFF, rare Chinese characters among them.
const OTHER_SCRIPT_PATTERN = /[^\s\u203B\u2100-\u218F\u2460-\u27BF\u2E80-\u9FFF\uF900-\uFFEF\uD800-\uDFFF]/;

const LETTER_PATTERN = /[\p{L}\p{N}]/u;

// A first letter's box this many times as thick as the next character's is enlarged.
const ENLARGED_BOX_SCALE = 1.2;

const XML_NAMESPACE = 'http://www.w3.org/XML/1998/namespace';

/** Reads a section document's DOM, computed style and fonts, and sets its edge reserve. */
export class ReadingAidDocumentRepositoryImpl implements ReadingAidDocumentRepository {
    /** Contexts that know the fonts a book brings: those are only known in its own document. */
    private readonly _sectionContexts = new WeakMap<Document, CanvasRenderingContext2D | null>();

    /**
     * Contexts of canvases in the reader's own page, by language. `serif`, or no font
     * at all, is another font in each language, and a canvas only follows its language
     * while it's in a page; the book's own page takes no added node.
     */
    private readonly _languageContexts = new Map<string, CanvasRenderingContext2D | null>();

    hasBody(doc: Document): boolean {
        return !!doc.body;
    }

    readWritingMode(doc: Document): string {
        return doc.defaultView?.getComputedStyle(doc.body).writingMode ?? '';
    }

    readBodyText(doc: Document): string | undefined {
        return doc.body?.textContent;
    }

    listTextNodes(doc: Document): Text[] {
        const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
        const nodes: Text[] = [];
        // SHOW_TEXT hands the walker text nodes only.
        let node = walker.nextNode() as Text | null;
        while (node) {
            nodes.push(node);
            node = walker.nextNode() as Text | null;
        }
        return nodes;
    }

    readTextStyle(node: Text): ReadingAidTextStyleEntity {
        const parent = node.parentElement;
        const style = parent
            ? node.ownerDocument.defaultView?.getComputedStyle(parent)
            : undefined;
        if (!style) {
            return new ReadingAidTextStyleEntity(0, 0, undefined, '', '');
        }
        return new ReadingAidTextStyleEntity(
            this._parsePx(style.fontSize),
            this._parsePx(style.letterSpacing),
            style.color,
            style.fontFamily,
            this._readLanguage(node),
        );
    }

    measureGlyphBox(
        range: Range,
        style: ReadingAidTextStyleEntity,
        isVertical: boolean,
    ): DOMRect | null {
        const [box] = range.getClientRects();
        if (!box) {
            return null;
        }
        const length = (isVertical ? box.height : box.width) - style.letterSpacing;
        // An enlarged first letter is larger than its style says: its box is taken whole.
        const glyphLength = this._isEnlargedFirstLetter(range, box, isVertical)
            ? length
            : style.fontSize;
        const spareSpace = Math.max(0, length - glyphLength);
        const leadingSpace = spareSpace * this._findLeadingShare(range, box, isVertical);
        return isVertical
            ? new DOMRect(box.left, box.top + leadingSpace, box.width, glyphLength)
            : new DOMRect(box.left + leadingSpace, box.top, glyphLength, box.height);
    }

    measureGlyphMiddle(node: Text, style: ReadingAidTextStyleEntity, boxHeight: number): number {
        const sectionContext = this._findSectionContext(node.ownerDocument);
        const languageContext = this._findLanguageContext(style.language);
        // Text with no font set computes to one name whatever its language, but is laid
        // out in the language's own font: its `serif` or its `sans-serif`.
        const glyphs = [
            this._measureGlyph(sectionContext, style.fontSize, style.fontFamily),
            this._measureGlyph(languageContext, style.fontSize, style.fontFamily),
            this._measureGlyph(languageContext, style.fontSize, 'serif'),
            this._measureGlyph(languageContext, style.fontSize, 'sans-serif'),
        ].filter((glyph) => glyph !== null);

        // The font the text is in is the one as high as the text's box.
        let middle = boxHeight / 2;
        let smallestGap = BOX_HEIGHT_TOLERANCE;
        for (const glyph of glyphs) {
            const fontHeight = glyph.fontBoundingBoxAscent + glyph.fontBoundingBoxDescent;
            const gap = Math.abs(fontHeight - boxHeight);
            if (gap < smallestGap) {
                smallestGap = gap;
                middle = glyph.fontBoundingBoxAscent
                    - (glyph.actualBoundingBoxAscent - glyph.actualBoundingBoxDescent) / 2;
            }
        }
        return middle;
    }

    buildReadingRange(node: Text, start: number, length: number): Range | null {
        const range = node.ownerDocument.createRange();
        range.setStart(node, start);
        range.setEnd(node, start + length);
        return range.getClientRects().length === 0 ? null : range;
    }

    reserveVerticalEdge(doc: Document, reserve: string): void {
        // foliate re-asserts html padding (inline !important) on every
        // render, so a stylesheet rule never wins.
        doc.documentElement.style.setProperty('padding-block-start', reserve, 'important');
    }

    releaseVerticalEdge(doc: Document): void {
        doc.documentElement.style.removeProperty('padding-block-start');
    }

    /**
     * How much of its spare space the character in [range] has before it, from 0 to 1.
     * None, but after another script on the same line: as much as after it then, or
     * all of it at the end of the line, where none follows.
     */
    private _findLeadingShare(range: Range, box: DOMRect, isVertical: boolean): number {
        const previous = this._findCharacterBefore(range);
        if (
            previous === null
            || !OTHER_SCRIPT_PATTERN.test(previous.toString())
            || !this._isOnLineOf(box, previous, isVertical)
        ) {
            return 0;
        }
        const next = this._findCharacterAfter(range);
        return next !== null && this._isOnLineOf(box, next, isVertical) ? 0.5 : 1;
    }

    /** Whether the character in [range] opens its text, in a larger size than the rest. */
    private _isEnlargedFirstLetter(range: Range, box: DOMRect, isVertical: boolean): boolean {
        const node = range.startContainer as Text;
        if (
            LETTER_PATTERN.test(node.data.slice(0, range.startOffset))
            || range.endOffset === node.length
        ) {
            return false;
        }
        const [nextBox] = this._buildCharacterRange(node, range.endOffset).getClientRects();
        return nextBox !== undefined
            && this._readThickness(box, isVertical)
                > this._readThickness(nextBox, isVertical) * ENLARGED_BOX_SCALE;
    }

    /** The character before [range] in the document, in whichever element; null at its start. */
    private _findCharacterBefore(range: Range): Range | null {
        if (range.startOffset > 0) {
            return this._buildCharacterRange(range.startContainer as Text, range.startOffset - 1);
        }
        const node = this._findTextNodeFrom(
            range.startContainer,
            (walker) => walker.previousNode(),
        );
        return node && this._buildCharacterRange(node, node.length - 1);
    }

    /** The character after [range] in the document, in whichever element; null at its end. */
    private _findCharacterAfter(range: Range): Range | null {
        const container = range.endContainer as Text;
        if (range.endOffset < container.length) {
            return this._buildCharacterRange(container, range.endOffset);
        }
        const node = this._findTextNodeFrom(container, (walker) => walker.nextNode());
        return node && this._buildCharacterRange(node, 0);
    }

    /** The first text node with a character that [step] reaches from [start]; null when none is. */
    private _findTextNodeFrom(start: Node, step: (walker: TreeWalker) => Node | null): Text | null {
        const walker = start.ownerDocument!.createTreeWalker(
            start.ownerDocument!.body,
            NodeFilter.SHOW_TEXT,
        );
        walker.currentNode = start;
        // SHOW_TEXT hands the walker text nodes only.
        let node = step(walker) as Text | null;
        while (node?.length === 0) {
            node = step(walker) as Text | null;
        }
        return node;
    }

    private _buildCharacterRange(node: Text, offset: number): Range {
        const range = node.ownerDocument.createRange();
        range.setStart(node, offset);
        range.setEnd(node, offset + 1);
        return range;
    }

    /** Whether the character in [other] is on the line of the one whose box is [box]. */
    private _isOnLineOf(box: DOMRect, other: Range, isVertical: boolean): boolean {
        const [otherBox] = other.getClientRects();
        if (!otherBox) {
            return false;
        }
        const middle = isVertical
            ? otherBox.left + otherBox.width / 2
            : otherBox.top + otherBox.height / 2;
        return isVertical
            ? middle > box.left && middle < box.right
            : middle > box.top && middle < box.bottom;
    }

    /** How far [box] reaches across its line. */
    private _readThickness(box: DOMRect, isVertical: boolean): number {
        return isVertical ? box.width : box.height;
    }

    /** The language [node], inside an element, is marked with; empty when none is. */
    private _readLanguage(node: Text): string {
        const marked = node.parentElement!.closest('[*|lang]');
        return marked?.getAttributeNS(XML_NAMESPACE, 'lang') ?? marked?.getAttribute('lang') ?? '';
    }

    /** {@link SAMPLE_GLYPH} in one font; null when the canvas gave no [context]. */
    private _measureGlyph(
        context: CanvasRenderingContext2D | null,
        fontSize: number,
        fontFamily: string,
    ): TextMetrics | null {
        if (context === null) {
            return null;
        }
        context.font = `${fontSize}px ${fontFamily}`;
        return context.measureText(SAMPLE_GLYPH);
    }

    private _findSectionContext(doc: Document): CanvasRenderingContext2D | null {
        const context = this._sectionContexts.get(doc) ?? doc.createElement('canvas').getContext('2d');
        this._sectionContexts.set(doc, context);
        return context;
    }

    private _findLanguageContext(language: string): CanvasRenderingContext2D | null {
        const known = this._languageContexts.get(language);
        if (known !== undefined) {
            return known;
        }
        const canvas = document.createElement('canvas');
        canvas.hidden = true;
        canvas.lang = language;
        document.body.append(canvas);
        const context = canvas.getContext('2d');
        this._languageContexts.set(language, context);
        return context;
    }

    /** A computed length in px; 0 when it is not a number. */
    private _parsePx(value: string): number {
        return parseFloat(value) || 0;
    }
}
