import { ReadingAidTextStyleEntity } from '../../domain/entities/ReadingAidTextStyleEntity';
import type { ReadingAidDocumentRepository } from '../../domain/repositories/ReadingAidDocumentRepository';

// A character whose strokes fill its frame, so their middle is the middle of any character.
const SAMPLE_GLYPH = '國';

// A box is as high as its font when they differ by less than this, in px: browsers
// round a box's ascent and descent to whole pixels.
const BOX_HEIGHT_TOLERANCE = 1.5;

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
