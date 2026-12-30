/** Where `book-content.sass` reads the line height the book gives an element. */
const BOOK_LINE_HEIGHT_PROPERTY = '--reader-book-line-height';

/** The reader's, for a book that sets none; `book-content.sass` has the same on the root. */
const DEFAULT_LINE_HEIGHT = '1.5em';

/** A variable only the reader's own stylesheet reads, by which it is told from the book's. */
const READER_VARIABLE = 'var(--reader-font-size)';

/** Elements whose `style` attribute may set a line height, `font` being its shorthand. */
const INLINE_LINE_HEIGHT_SELECTOR = '[style*="line-height"], [style*="font"]';

/** CSS pixels in one of each unit that doesn't go by a font's size; `rem` by the usual 16 px. */
const PIXELS_BY_UNIT: Readonly<Record<string, number>> = {
    px: 1, pt: 4 / 3, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, q: 96 / 101.6, rem: 16,
};

/**
 * The styles a book gives its section document: its stylesheets and `style`
 * attributes, read and written through the CSSOM.
 */
export class TextStyleBookCssDataSource {
    /**
     * Repeats each line height the book sets in [doc] as a variable of the same
     * rule, so it reaches the same elements as the line height does, and
     * `book-content.sass` can multiply it.
     */
    exposeLineHeights(doc: Document): void {
        for (const sheet of doc.styleSheets) {
            if (sheet.ownerNode?.textContent?.includes(READER_VARIABLE) !== true) {
                this._exposeInSheet(sheet);
            }
        }
        for (const element of doc.querySelectorAll<HTMLElement>(INLINE_LINE_HEIGHT_SELECTOR)) {
            this._exposeInStyle(element.style);
        }
    }

    /**
     * The line height of [doc]'s body before the reader's multiple of it, in times
     * its font size, once {@link exposeLineHeights} ran. One the book sets in
     * pixels is taken by the browser's font size.
     */
    readBodyLineHeight(doc: Document): number {
        const value = doc.defaultView?.getComputedStyle(doc.body)
            .getPropertyValue(BOOK_LINE_HEIGHT_PROPERTY) ?? '';
        const [, amount, unit] = /([\d.]+)(em|px)/.exec(value) ?? [DEFAULT_LINE_HEIGHT, '1.5', 'em'];
        return parseFloat(amount) / (unit === 'px' ? PIXELS_BY_UNIT.rem : 1);
    }

    private _exposeInSheet(sheet: CSSStyleSheet): void {
        let rules: CSSRuleList;
        try {
            rules = sheet.cssRules;
        } catch (error: unknown) {
            // A sheet from another origin can't be read; the page's CSP lets none in.
            console.warn('[TextStyle] a stylesheet keeps its line heights', error);
            return;
        }
        this._exposeInRules(rules);
    }

    private _exposeInRules(rules: CSSRuleList): void {
        for (const rule of rules) {
            // Told by what a rule has: its class is another one in each frame.
            const { style, cssRules, styleSheet } = rule as Partial<
                CSSStyleRule & CSSGroupingRule & CSSImportRule
            >;
            if (style !== undefined) {
                this._exposeInStyle(style);
            }
            if (cssRules !== undefined) {
                this._exposeInRules(cssRules);
            }
            if (styleSheet != null) {
                this._exposeInSheet(styleSheet);
            }
        }
    }

    private _exposeInStyle(style: CSSStyleDeclaration): void {
        const lineHeight = style.getPropertyValue('line-height').trim();
        // Empty where a variable of the book's own is in it too, in a `font`.
        if (lineHeight === '' || lineHeight.includes('var(')) {
            return;
        }
        style.setProperty(
            BOOK_LINE_HEIGHT_PROPERTY,
            this._buildVariableValue(lineHeight, style.getPropertyValue('font-size')),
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
    private _buildVariableValue(lineHeight: string, fontSize: string): string {
        if (lineHeight === 'normal' || lineHeight === 'initial') {
            return DEFAULT_LINE_HEIGHT;
        }
        const [, amount, unit] = /^([\d.]+)([a-z%]*)$/i.exec(lineHeight) ?? [];
        if (amount === undefined) {
            // `inherit` and its like mean the same for a variable; a `calc()` may be a number.
            return /^calc\([^a-z%]*\)$/i.test(lineHeight) ? `calc(${lineHeight} * 1em)` : lineHeight;
        }
        if (unit === '') {
            return `${amount}em`;
        }
        if (unit === '%') {
            return `${parseFloat(amount) / 100}em`;
        }
        const pixels = this._readPixels(lineHeight);
        if (pixels === null) {
            return lineHeight;
        }
        const fontPixels = this._readPixels(fontSize.trim());
        return fontPixels === null || fontPixels === 0
            ? `calc(${pixels}px * var(--reader-font-scale))`
            : `${pixels / fontPixels}em`;
    }

    /** [length] in CSS pixels; null when it goes by a font's size or is no single length. */
    private _readPixels(length: string): number | null {
        const [, amount, unit] = /^([\d.]+)([a-z]+)$/i.exec(length) ?? [];
        const pixels = unit === undefined ? undefined : PIXELS_BY_UNIT[unit.toLowerCase()];
        return pixels === undefined ? null : parseFloat(amount) * pixels;
    }
}
