import { ReadingAidTextStyleEntity } from '../../domain/entities/ReadingAidTextStyleEntity';
import type { ReadingAidDocumentRepository } from '../../domain/repositories/ReadingAidDocumentRepository';

// A character whose strokes fill its frame, so their middle is the middle of any character.
const SAMPLE_GLYPH = '國';

// A box is as high as its font when they differ by less than this, in px: browsers
// round a box's ascent and descent to whole pixels.
const BOX_HEIGHT_TOLERANCE = 1.5;

// A character that isn't part of Chinese or Japanese text: a letter, a digit, a quotation
// mark, an ellipsis. In a justified line, a Chinese character after one has part of its
// spare space before it. The characters left out here are white space, characters with no
// width, symbols, Chinese and Japanese text, its punctuation and its full-width letters,
// and halves of a character past U+FFFF, rare Chinese characters among them. The
// full-width "－", "；", "＜" and "＞" aren't left out: browsers take them for Latin ones.
const OTHER_SCRIPT_PATTERN = new RegExp(
    '[^'
    + '\\t\\n\\f\\r \\u00A0\\u00AD\\u200B-\\u200F\\u2060-\\u206F'
    + '\\u2020\\u2021\\u2030\\u203B\\u2103\\u2109\\u2116\\u2121\\u212B\\u2156-\\u215A\\u2160-\\u216B'
    + '\\u2170-\\u217B\\u2460-\\u2492\\u249C-\\u24FF\\u25A0-\\u27BF'
    + '\\u2E80-\\u9FFF\\uF900-\\uFAFF\\uFE30-\\uFE4F'
    + '\\uFF00-\\uFF0C\\uFF0E-\\uFF1A\\uFF1D\\uFF1F-\\uFFEF\\uD800-\\uDFFF'
    + ']',
);

const HAN_PATTERN = /\p{Script=Han}/u;

/** A character 1em wide: white space and ASCII are not. */
const WIDE_PATTERN = /[^\s!-~]/u;

/** The `display` of an element whose text is in the lines of the element around it; '' for none. */
const INLINE_DISPLAY_PATTERN = /^(inline|contents|ruby|$)/;

const LETTER_PATTERN = /[\p{L}\p{N}]/u;

// A first letter's box this many times as thick as the next character's is enlarged.
const ENLARGED_BOX_SCALE = 1.2;

const XML_NAMESPACE = 'http://www.w3.org/XML/1998/namespace';

// How much wider a character is under zhuyin: `book-content.sass` sets it while
// the zhuyin class is on the root.
const CHARACTER_SCALE_VARIABLE = '--reader-zhuyin-character-scale';

// A `text-indent` that is one length, percentage or math function. A keyword
// (`inherit`, `hanging`) can't be multiplied.
const INDENT_LENGTH_PATTERN = /^(?:[-+.\d]+(?:[a-z]+|%)|(?:calc|min|max|clamp)\(.*\))$/i;

/**
 * Reads a section document's DOM, computed style and fonts, sets its edge reserve
 * and makes its first-line indents follow the width of a character.
 */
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

    findRoomBeside(node: Text, offset: number, isAfter: boolean): number {
        const ownText = isAfter ? node.data.slice(offset) : node.data.slice(0, offset);
        let room = 0;
        for (const text of this._walkLineText(node, ownText, isAfter)) {
            if (text === null) {
                return room;
            }
            const characters = Array.from(text);
            for (const character of isAfter ? characters : characters.reverse()) {
                if (HAN_PATTERN.test(character)) {
                    return room / 2;
                }
                room += WIDE_PATTERN.test(character) ? 1 : 0;
            }
        }
        return Infinity;
    }

    readTextColors(nodes: readonly Text[]): (string | undefined)[] {
        const colorMap = new Map<Element, string | undefined>();
        return nodes.map((node) => {
            const parent = node.parentElement;
            if (parent === null) {
                return undefined;
            }
            if (!colorMap.has(parent)) {
                const style = node.ownerDocument.defaultView?.getComputedStyle(parent);
                colorMap.set(parent, style?.color);
            }
            return colorMap.get(parent);
        });
    }

    readTextStyle(node: Text): ReadingAidTextStyleEntity {
        const parent = node.parentElement;
        const style = parent
            ? node.ownerDocument.defaultView?.getComputedStyle(parent)
            : undefined;
        if (!style) {
            return new ReadingAidTextStyleEntity(0, 0, undefined, '', '', false);
        }
        return new ReadingAidTextStyleEntity(
            this._parsePx(style.fontSize),
            this._parsePx(style.letterSpacing),
            style.color,
            style.fontFamily,
            this._readLanguage(node),
            this._isEmphasized(style),
        );
    }

    /**
     * Whether [style] sets emphasis marks above the text (right of it in vertical
     * text), where the readings stand too.
     */
    private _isEmphasized(style: CSSStyleDeclaration): boolean {
        const marks = style.getPropertyValue('text-emphasis-style');
        const otherSide = style.writingMode.startsWith('vertical') ? 'left' : 'under';
        // Empty where the engine doesn't know the property.
        return marks !== '' && marks !== 'none'
            && !style.getPropertyValue('text-emphasis-position').includes(otherSide);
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
        const glyphLength = style.fontSize * this._findEnlargement(range, box, style, isVertical);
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

    widenFirstLineIndents(doc: Document): void {
        // The declarations are multiplied, not each element's computed indent, so
        // an indent in em still follows the reader's font size.
        for (const sheet of Array.from(doc.styleSheets)) {
            this._widenIndentsInRules(this._listSheetRules(sheet));
        }
        const elements = doc.querySelectorAll<HTMLElement>('[style*="text-indent" i]');
        for (const element of Array.from(elements)) {
            this._widenIndent(element.style);
        }
    }

    reserveVerticalEdge(doc: Document, reserve: string): void {
        // foliate re-asserts html padding (inline !important) on every
        // render, so a stylesheet rule never wins.
        doc.documentElement.style.setProperty('padding-block-start', reserve, 'important');
    }

    releaseVerticalEdge(doc: Document): void {
        doc.documentElement.style.removeProperty('padding-block-start');
    }

    /** A sheet's rules; none when the page may not read them (a sheet from another origin). */
    private _listSheetRules(sheet: CSSStyleSheet): CSSRule[] {
        try {
            return Array.from(sheet.cssRules);
        } catch (error) {
            if ((error as Error).name !== 'SecurityError') {
                throw error;
            }
            return [];
        }
    }

    /** Widens the indents in [rules] and in the rules they hold (`@media`, `@import`). */
    private _widenIndentsInRules(rules: CSSRule[]): void {
        for (const rule of rules) {
            if ('style' in rule) {
                this._widenIndent((rule as CSSStyleRule).style);
            }
            if ('cssRules' in rule) {
                this._widenIndentsInRules(Array.from((rule as CSSGroupingRule).cssRules));
            }
            // Only an `@import` has one, and none when the imported sheet didn't load.
            const { styleSheet } = rule as CSSImportRule;
            if (styleSheet) {
                this._widenIndentsInRules(this._listSheetRules(styleSheet));
            }
        }
    }

    /**
     * Multiplies one declaration's indent. `max` keeps a negative one as it
     * is: the margin it hangs into doesn't widen, so a wider one would run
     * off the column.
     */
    private _widenIndent(style: CSSStyleDeclaration): void {
        const indent = style.getPropertyValue('text-indent');
        if (!INDENT_LENGTH_PATTERN.test(indent) || indent.includes(CHARACTER_SCALE_VARIABLE)) {
            return;
        }
        style.setProperty(
            'text-indent',
            `max(${indent}, ${indent} * var(${CHARACTER_SCALE_VARIABLE}, 1))`,
            style.getPropertyPriority('text-indent'),
        );
    }

    /**
     * How much of its spare space the character in [range] has before it, from 0 to 1.
     * None, but after another script on the same line: as much as after it then, or all
     * of it at the end of the line.
     */
    private _findLeadingShare(range: Range, box: DOMRect, isVertical: boolean): number {
        const previous = this._findContentBefore(range);
        if (
            previous === null
            || !this._isOtherScript(previous, isVertical)
            || !this._isOnLineOf(box, previous, isVertical)
        ) {
            return 0;
        }
        return this._isOnLineOf(box, this._findCharacterAfter(range), isVertical) ? 0.5 : 1;
    }

    /**
     * How many times its font size the character in [range] is drawn in: more than 1
     * for an enlarged first letter, which its style says nothing of. A next character in
     * another font tells nothing: boxes differ in height from font to font.
     */
    private _findEnlargement(
        range: Range,
        box: DOMRect,
        style: ReadingAidTextStyleEntity,
        isVertical: boolean,
    ): number {
        const node = range.startContainer as Text;
        if (LETTER_PATTERN.test(node.data.slice(0, range.startOffset))) {
            return 1;
        }
        const next = this._findCharacterAfter(range);
        const nextBox = next?.getClientRects()[0];
        if (!next || !nextBox) {
            return 1;
        }
        const nextStyle = this.readTextStyle(next.startContainer as Text);
        if (nextStyle.fontFamily !== style.fontFamily || nextStyle.language !== style.language) {
            return 1;
        }
        const enlargement = (this._readThickness(box, isVertical) / style.fontSize)
            / (this._readThickness(nextBox, isVertical) / nextStyle.fontSize);
        return enlargement > ENLARGED_BOX_SCALE ? enlargement : 1;
    }

    /**
     * What comes right before the character in [range]: a character, an image, or a ruby
     * of the book's that the character isn't in. Null at the start of the document.
     */
    private _findContentBefore(range: Range): Range | Element | null {
        const node = range.startContainer as Text;
        if (range.startOffset > 0) {
            return this._buildCharacterRange(node, range.startOffset - 1);
        }
        const walker = this._createWalker(node, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        let previous = walker.previousNode();
        while (previous !== null) {
            const ruby = this._findRuby(previous);
            if (ruby !== null && !ruby.contains(node)) {
                return ruby;
            }
            if (!this._isText(previous)) {
                if ((previous as Element).matches('img, svg')) {
                    return previous as Element;
                }
            } else if (previous.length > 0) {
                return this._buildCharacterRange(previous, previous.length - 1);
            }
            previous = walker.previousNode();
        }
        return null;
    }

    /** Whether a justified line puts space between [content] and a Chinese character after it. */
    private _isOtherScript(content: Range | Element, isVertical: boolean): boolean {
        if ('matches' in content) {
            return !isVertical || !content.matches('ruby');
        }
        return OTHER_SCRIPT_PATTERN.test(content.toString());
    }

    /**
     * The first character after [range] in whichever element, leaving out white space; null
     * when there is none.
     */
    private _findCharacterAfter(range: Range): Range | null {
        const walker = this._createWalker(range.endContainer, NodeFilter.SHOW_TEXT);
        let node: Text | null = range.endContainer as Text;
        let start = range.endOffset;
        while (node !== null) {
            const spaceLength = node.data.slice(start).search(/\S/);
            if (spaceLength !== -1) {
                return this._buildCharacterRange(node, start + spaceLength);
            }
            // SHOW_TEXT hands the walker text nodes only.
            node = walker.nextNode() as Text | null;
            start = 0;
        }
        return null;
    }

    /** A walker over what [whatToShow] names in the body, standing on [node]. */
    private _createWalker(node: Node, whatToShow: number): TreeWalker {
        const doc = node.ownerDocument!;
        const walker = doc.createTreeWalker(doc.body, whatToShow);
        walker.currentNode = node;
        return walker;
    }

    private _isText(node: Node): node is Text {
        return node.nodeType === Node.TEXT_NODE;
    }

    /**
     * [ownText], then the text nodes after [node] ([isAfter]) or before it, going away
     * from it, as far as its paragraph or line goes; null, last, for text the book gives
     * a reading of its own.
     */
    private* _walkLineText(
        node: Text,
        ownText: string,
        isAfter: boolean,
    ): Generator<string | null> {
        yield ownText;
        const view = node.ownerDocument.defaultView;
        if (view === null) {
            return;
        }
        const walker = this._createWalker(node, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        const block = this._findBlock(view, node);
        while (isAfter ? walker.nextNode() : walker.previousNode()) {
            const current = walker.currentNode;
            if (this._isText(current)) {
                if (this._findRuby(current)?.querySelector('rt')) {
                    yield null;
                    return;
                }
                if (this._findBlock(view, current) !== block) {
                    return;
                }
                yield current.data;
            } else if ((current as Element).matches('br')) {
                return;
            }
        }
    }

    /** The element whose lines [node]'s text is in. */
    private _findBlock(view: Window, node: Text): Element {
        let element = node.parentElement!;
        while (element.parentElement !== null
            && INLINE_DISPLAY_PATTERN.test(view.getComputedStyle(element).display)) {
            element = element.parentElement;
        }
        return element;
    }

    /** The book's own ruby [node] is in; null when it's in none. */
    private _findRuby(node: Node): Element | null {
        return node.parentElement!.closest('ruby');
    }

    private _buildCharacterRange(node: Text, offset: number): Range {
        const range = node.ownerDocument.createRange();
        range.setStart(node, offset);
        range.setEnd(node, offset + 1);
        return range;
    }

    /**
     * Whether [other] ends on the line of the character whose box is [box]; not when it's
     * null. The middle of one is in the other then, whichever is the taller.
     */
    private _isOnLineOf(box: DOMRect, other: Range | Element | null, isVertical: boolean): boolean {
        const boxes = other?.getClientRects();
        const otherBox = boxes?.[boxes.length - 1];
        if (otherBox === undefined) {
            return false;
        }
        return this._isMiddleIn(otherBox, box, isVertical)
            || this._isMiddleIn(box, otherBox, isVertical);
    }

    /** Whether the middle of [inner], across the line, is in [outer]. */
    private _isMiddleIn(inner: DOMRect, outer: DOMRect, isVertical: boolean): boolean {
        const middle = isVertical ? inner.left + inner.width / 2 : inner.top + inner.height / 2;
        return isVertical
            ? middle > outer.left && middle < outer.right
            : middle > outer.top && middle < outer.bottom;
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
