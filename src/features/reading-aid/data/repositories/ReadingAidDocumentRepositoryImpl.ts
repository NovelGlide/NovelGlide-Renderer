import { ReadingAidTextStyleEntity } from '../../domain/entities/ReadingAidTextStyleEntity';
import type { ReadingAidDocumentRepository } from '../../domain/repositories/ReadingAidDocumentRepository';

// How much wider a character is under zhuyin: `book-content.sass` sets it while
// the zhuyin class is on the root.
const CHARACTER_SCALE_VARIABLE = '--reader-zhuyin-character-scale';

// A `text-indent` that is one length, percentage or math function. A keyword
// (`inherit`, `hanging`) can't be multiplied.
const INDENT_LENGTH_PATTERN = /^(?:[-+.\d]+(?:[a-z]+|%)|(?:calc|min|max|clamp)\(.*\))$/i;

/**
 * Reads a section document's DOM and computed style, sets its edge reserve and
 * makes its first-line indents follow the width of a character.
 */
export class ReadingAidDocumentRepositoryImpl implements ReadingAidDocumentRepository {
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
            return new ReadingAidTextStyleEntity(0, 0, undefined);
        }
        return new ReadingAidTextStyleEntity(
            this._parsePx(style.fontSize),
            this._parsePx(style.letterSpacing),
            style.color,
        );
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

    /** A computed length in px; 0 when it is not a number. */
    private _parsePx(value: string): number {
        return parseFloat(value) || 0;
    }
}
