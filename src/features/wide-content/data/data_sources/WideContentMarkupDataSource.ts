import { BOOK_TEXT_DRAWN_FORMULA_SELECTOR } from '../../../../core/book-text/domain/entities/BookTextDrawnFormulaClass';
import { BOOK_TEXT_FAILED_FORMULA_SELECTOR } from '../../../../core/book-text/domain/entities/BookTextFailedFormulaClass';
import type { FoliateBlobDataSource } from '../../../../core/foliate/data/data_sources/FoliateBlobDataSource';
import type { WideContentFormulaDataSource } from './WideContentFormulaDataSource';

const HTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** The elements kept as they are: what a table is made of, and what gives its cells their lines. */
const KEPT_TAGS = new Set([
    'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th',
    'p', 'br', 'hr', 'ul', 'ol', 'li', 'ruby', 'rt', 'sup', 'sub',
]);

/** What the host can't draw: a formula not drawn here either, and a picture in a drawing. */
const UNREADABLE_SELECTOR = `${BOOK_TEXT_FAILED_FORMULA_SELECTOR}, svg image`;

const UNDRAWN_FORMULA_SELECTOR = `math:not(${BOOK_TEXT_DRAWN_FORMULA_SELECTOR})`;

/** Text at least this heavy is bold. */
const BOLD_WEIGHT = 600;

/**
 * Reads a table or a formula as HTML that stands on its own. The book's styles stay behind
 * with the section, so an element comes out as what it looks like, not as what
 * it's called: a `<span class="b">` the book draws bold is bold in the HTML
 * too, a link is plain text, and what the page hides isn't there.
 */
export class WideContentMarkupDataSource {
    constructor(
        private readonly _foliateBlobDataSource: FoliateBlobDataSource,
        private readonly _wideContentFormulaDataSource: WideContentFormulaDataSource,
    ) {}

    /**
     * Whether [content] can be handed over whole: neither is it nor does it hold a
     * formula that couldn't be drawn, or a drawing around a picture, which the host can't draw.
     */
    isReadable(content: Element): boolean {
        return !content.matches(UNREADABLE_SELECTOR)
            && content.querySelector(UNREADABLE_SELECTOR) === null
            && !this._hasUndrawnFormula(content);
    }

    /**
     * [content], drawn at [ratio] of its own size, as HTML; null when it isn't readable
     * ({@link isReadable}). A picture whose bytes are gone is left out, as
     * the page shows none either.
     */
    async readMarkupAsync(content: Element, ratio: number): Promise<string | null> {
        if (!this.isReadable(content)) {
            return null;
        }
        // Made in a document no frame shows, so nothing in it loads or runs.
        const copyDoc = document.implementation.createHTMLDocument();
        const copies = new Map<HTMLImageElement, HTMLImageElement>();
        const copy = this._copyElement(content, copyDoc, ratio, copies);
        await Promise.all(Array.from(copies, ([picture, pictureCopy]) => (
            this._embedPictureAsync(picture, pictureCopy)
        )));
        return copy.outerHTML;
    }

    /** Whether a formula in [content] shows as the book has it; an empty one shows nothing. */
    private _hasUndrawnFormula(content: Element): boolean {
        return Array.from(content.querySelectorAll(UNDRAWN_FORMULA_SELECTOR))
            .some((formula) => formula.textContent!.trim() !== '');
    }

    /** Gives [copy] the bytes of [picture], or takes it out where they can't be read. */
    private async _embedPictureAsync(
        picture: HTMLImageElement,
        copy: HTMLImageElement,
    ): Promise<void> {
        const dataUrl = await this._foliateBlobDataSource
            .readDataUrlAsync(picture.currentSrc || picture.src);
        if (dataUrl === null) {
            copy.remove();
            return;
        }
        copy.setAttribute('src', dataUrl);
    }

    private _copyElement(
        element: Element,
        copyDoc: Document,
        ratio: number,
        copies: Map<HTMLImageElement, HTMLImageElement>,
    ): Element {
        if (element.matches(BOOK_TEXT_DRAWN_FORMULA_SELECTOR)) {
            return this._wideContentFormulaDataSource.buildCopy(element, copyDoc);
        }
        if (element.namespaceURI === SVG_NAMESPACE) {
            // A drawing means nothing taken apart, but for a page inside it,
            // which could load anything.
            const copy = copyDoc.importNode(element, true);
            copy.removeAttribute('style');
            copy.querySelectorAll('foreignObject').forEach((page) => page.remove());
            return copy;
        }
        if (element.namespaceURI === HTML_NAMESPACE && element.localName === 'img') {
            const copy = this._copyPicture(element as HTMLImageElement, copyDoc, ratio);
            copies.set(element as HTMLImageElement, copy);
            return copy;
        }
        const style = this._readStyle(element);
        const copy = copyDoc.createElement(this._chooseTag(element, style));
        this._copySpans(element, copy);
        this._copyTextStyle(element, copy);
        for (const child of Array.from(element.childNodes)) {
            if (child.nodeType === Node.TEXT_NODE) {
                copy.append(child.textContent!);
            } else if (child.nodeType === Node.ELEMENT_NODE
                && this._readStyle(child as Element).display !== 'none') {
                copy.append(this._copyElement(child as Element, copyDoc, ratio, copies));
            }
        }
        return copy;
    }

    private _chooseTag(element: Element, { display, verticalAlign }: CSSStyleDeclaration): string {
        if (KEPT_TAGS.has(element.localName)) {
            return element.localName;
        }
        if (verticalAlign === 'super') {
            return 'sup';
        }
        if (verticalAlign === 'sub') {
            return 'sub';
        }
        return display.startsWith('inline') ? 'span' : 'div';
    }

    /**
     * Says whether [copy] is bold or italic and whether it keeps its line breaks,
     * where HTML alone would have it otherwise.
     */
    private _copyTextStyle(element: Element, copy: HTMLElement): void {
        const parent = element.localName === 'table' ? null : element.parentElement;
        if (this._hasKeptBreaks(element) && (parent === null || !this._hasKeptBreaks(parent))) {
            copy.style.whiteSpace = 'pre';
        }
        const isBold = this._isBold(element);
        const isBoldInHtml = element.localName === 'th' || (parent !== null && this._isBold(parent));
        if (isBold !== isBoldInHtml) {
            copy.style.fontWeight = isBold ? 'bold' : 'normal';
        }
        const isItalic = this._isItalic(element);
        if (isItalic !== (parent !== null && this._isItalic(parent))) {
            copy.style.fontStyle = isItalic ? 'italic' : 'normal';
        }
    }

    private _hasKeptBreaks(element: Element): boolean {
        return this._readStyle(element).whiteSpace.startsWith('pre');
    }

    private _isBold(element: Element): boolean {
        return parseFloat(this._readStyle(element).fontWeight) >= BOLD_WEIGHT;
    }

    private _isItalic(element: Element): boolean {
        return /italic|oblique/.test(this._readStyle(element).fontStyle);
    }

    /** How many columns and rows a cell covers. */
    private _copySpans(element: Element, copy: Element): void {
        for (const name of ['colspan', 'rowspan']) {
            const value = element.getAttribute(name);
            if (value !== null) {
                copy.setAttribute(name, value);
            }
        }
    }

    /**
     * The copy of [picture], at the size the unshrunk table has it: one sized
     * by the text shrank with it, one the cell squeezed did too, and neither is
     * ever larger than the picture itself.
     */
    private _copyPicture(
        picture: HTMLImageElement,
        copyDoc: Document,
        ratio: number,
    ): HTMLImageElement {
        const copy = copyDoc.createElement('img');
        copy.alt = picture.alt;
        const { width, height } = picture.getBoundingClientRect();
        const ownWidth = Math.min(picture.naturalWidth, width / ratio);
        copy.width = Math.round(ownWidth);
        // With both, the host keeps the picture's place while it reads it.
        copy.height = Math.round((ownWidth * height) / width);
        return copy;
    }

    private _readStyle(element: Element): CSSStyleDeclaration {
        return element.ownerDocument.defaultView!.getComputedStyle(element);
    }
}
