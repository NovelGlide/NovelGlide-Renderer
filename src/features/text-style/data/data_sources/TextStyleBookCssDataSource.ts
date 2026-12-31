import { TextStyleBookSizesEntity } from '../../domain/entities/TextStyleBookSizesEntity';

/** Where `book-content.sass` reads the line height the book gives an element. */
const BOOK_LINE_HEIGHT_PROPERTY = '--reader-book-line-height';

/** The reader's, for a book that sets none; `book-content.sass` has the same on the root. */
const DEFAULT_LINE_HEIGHT_RATIO = 1.5;

/** The same as the variable holds it. */
const DEFAULT_LINE_HEIGHT = `${DEFAULT_LINE_HEIGHT_RATIO}em`;

/** A variable only the reader's own stylesheet reads, by which it is told from the book's. */
const READER_VARIABLE = 'var(--reader-font-size)';

/** The line height `book-content.sass` gives the text. */
const SCALED_LINE_HEIGHT = `calc(var(${BOOK_LINE_HEIGHT_PROPERTY}) * var(--reader-line-scale))`;

/** A selector for a drop cap or a first line, which no rule of `book-content.sass` reaches. */
const FIRST_TEXT_PATTERN = /:first-(letter|line)/;

/** Elements whose `style` attribute may set a line height, `font` being its shorthand. */
const INLINE_LINE_HEIGHT_SELECTOR = '[style*="line-height" i], [style*="font" i]';

/** The font size a browser starts from, in px. */
const BROWSER_FONT_SIZE = 16;

/** CSS pixels in one of each unit that goes by no font's size. */
const PIXELS_BY_UNIT: ReadonlyMap<string, number> = new Map([
    ['px', 1], ['pt', 4 / 3], ['pc', 16], ['in', 96], ['cm', 96 / 2.54], ['mm', 96 / 25.4],
]);

/**
 * The styles a book gives its section document: its stylesheets and `style`
 * attributes, read and written through the CSSOM.
 */
export class TextStyleBookCssDataSource {
    /**
     * The sizes the book itself gives [doc]: the reader's stylesheet is out of force
     * while they are read. A document whose frame is gone has the browser's.
     */
    readBookSizes(doc: Document): TextStyleBookSizesEntity {
        const readerSheets = Array.from(doc.styleSheets)
            .filter((sheet) => this._isReaderSheet(sheet));
        for (const sheet of readerSheets) {
            sheet.disabled = true;
        }
        const rootStyle = doc.defaultView?.getComputedStyle(doc.documentElement);
        const bodyStyle = doc.defaultView?.getComputedStyle(doc.body);
        const bodyFontSize = this._parseSize(bodyStyle?.fontSize, BROWSER_FONT_SIZE);
        const sizes = new TextStyleBookSizesEntity(
            this._parseSize(rootStyle?.fontSize, BROWSER_FONT_SIZE),
            bodyFontSize,
            // `normal` where the book sets none.
            this._parseSize(
                bodyStyle?.lineHeight, DEFAULT_LINE_HEIGHT_RATIO * bodyFontSize,
            ) / bodyFontSize,
        );
        for (const sheet of readerSheets) {
            sheet.disabled = false;
        }
        return sizes;
    }

    /**
     * Repeats each line height the book sets in [doc] as a variable of the same
     * rule, so it reaches the same elements as the line height does, and
     * `book-content.sass` can multiply it. A `rem` is [rootFontSize] px.
     */
    exposeLineHeights(doc: Document, rootFontSize: number): void {
        for (const sheet of doc.styleSheets) {
            if (!this._isReaderSheet(sheet)) {
                this._exposeInSheet(sheet, rootFontSize);
            }
        }
        for (const { style } of doc.querySelectorAll<HTMLElement>(INLINE_LINE_HEIGHT_SELECTOR)) {
            // An element of a namespace the browser doesn't know has none.
            if (style !== undefined) {
                this._exposeInStyle(style, rootFontSize);
            }
        }
    }

    private _isReaderSheet(sheet: CSSStyleSheet): boolean {
        return String(sheet.ownerNode?.textContent).includes(READER_VARIABLE);
    }

    /** [size] in px; [fallback] where it is no length, or 0, which nothing can be taken by. */
    private _parseSize(size: string | undefined, fallback: number): number {
        return parseFloat(String(size)) || fallback;
    }

    private _exposeInSheet(sheet: CSSStyleSheet, rootFontSize: number): void {
        let rules: CSSRuleList;
        try {
            rules = sheet.cssRules;
        } catch (error: unknown) {
            // A sheet from another origin can't be read; the page's CSP lets none in.
            console.warn('[TextStyle] a stylesheet keeps its line heights', error);
            return;
        }
        this._exposeInRules(rules, rootFontSize);
    }

    private _exposeInRules(rules: CSSRuleList, rootFontSize: number): void {
        for (const rule of rules) {
            // Told by what a rule has: its class is another one in each frame.
            const {
                selectorText, style, cssRules, styleSheet,
            } = rule as Partial<
                CSSStyleRule & CSSGroupingRule & CSSImportRule
            >;
            if (style !== undefined) {
                this._exposeInStyle(style, rootFontSize);
                if (FIRST_TEXT_PATTERN.test(String(selectorText))) {
                    // It would inherit the length its paragraph has, not take it by its own size.
                    style.setProperty('line-height', SCALED_LINE_HEIGHT, 'important');
                }
            }
            if (cssRules !== undefined) {
                this._exposeInRules(cssRules, rootFontSize);
            }
            if (styleSheet != null) {
                this._exposeInSheet(styleSheet, rootFontSize);
            }
        }
    }

    private _exposeInStyle(style: CSSStyleDeclaration, rootFontSize: number): void {
        const lineHeight = style.getPropertyValue('line-height');
        // Empty where a variable of the book's own is in it too, in a `font`.
        if (lineHeight === '' || lineHeight.includes('var(')) {
            return;
        }
        style.setProperty(
            BOOK_LINE_HEIGHT_PROPERTY,
            this._buildVariableValue(lineHeight, style.getPropertyValue('font-size'), rootFontSize),
            style.getPropertyPriority('line-height'),
        );
        // An `!important` one would outweigh the reader's multiple of it.
        style.setProperty('line-height', lineHeight);
    }

    /**
     * [lineHeight] as a length. One that goes by the font's size is in em, which
     * each element reads by its own size, as it does a bare number. One that
     * doesn't is taken by the size the same rule sets, [fontSize]; without one it
     * grows with the reader's font size, or lines would run into each other.
     */
    private _buildVariableValue(
        lineHeight: string, fontSize: string, rootFontSize: number,
    ): string {
        if (lineHeight === 'normal' || lineHeight === 'initial') {
            return DEFAULT_LINE_HEIGHT;
        }
        const amount = parseFloat(lineHeight);
        if (Number.isNaN(amount)) {
            // `inherit` and its like mean the same for a variable; a function of
            // bare numbers is one itself.
            const isNumber = /\d/.test(lineHeight) && !/\d[a-z%]/.test(lineHeight);
            return isNumber ? `calc(${lineHeight} * 1em)` : lineHeight;
        }
        const unit = this._readUnit(lineHeight);
        if (unit === '') {
            return `${amount}em`;
        }
        if (unit === '%') {
            return `${amount / 100}em`;
        }
        const pixels = this._readPixels(lineHeight, rootFontSize);
        if (pixels === undefined) {
            return lineHeight;
        }
        const fontPixels = this._readPixels(fontSize, rootFontSize);
        return fontPixels === undefined || fontPixels === 0
            ? `calc(${pixels}px * var(--reader-font-scale))`
            : `${pixels / fontPixels}em`;
    }

    /** [length] in CSS pixels; undefined when it goes by a font's size or is no single length. */
    private _readPixels(length: string, rootFontSize: number): number | undefined {
        const unit = this._readUnit(length);
        const pixels = unit === 'rem' ? rootFontSize : PIXELS_BY_UNIT.get(unit);
        return pixels === undefined ? undefined : parseFloat(length) * pixels;
    }

    private _readUnit(length: string): string {
        return length.replace(/[\d.]+/, '');
    }
}
