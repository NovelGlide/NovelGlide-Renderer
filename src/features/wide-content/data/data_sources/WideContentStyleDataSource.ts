import type { WideContentShrinkEntity } from '../../domain/entities/WideContentShrinkEntity';
import { WideContentShrunkStateEntity } from '../../domain/entities/WideContentShrunkStateEntity';
import { WideContentStyleEntity } from '../../domain/entities/WideContentStyleEntity';
import type { WideContentLayoutDataSource } from './WideContentLayoutDataSource';

const FONT_SIZE = 'font-size';
const MAX_INLINE_SIZE = 'max-inline-size';
const MIN_INLINE_SIZE = 'min-inline-size';
const TABLE_LAYOUT = 'table-layout';
const BREAK_INSIDE = 'break-inside';
const DISPLAY = 'display';
/** What an element's own size is made of, but for its text. */
const BOX_SIZES = [
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'margin-top', 'margin-right', 'margin-bottom', 'margin-left', MIN_INLINE_SIZE,
];
/** What holds a table to the page: written at any ratio, a size only at one other than 1. */
const LIMITS = new Set([MIN_INLINE_SIZE, MAX_INLINE_SIZE, TABLE_LAYOUT, BREAK_INSIDE]);
/** The two halves of a table's `border-spacing`, which has no other names for them. */
const TABLE_SIZES = ['-webkit-border-horizontal-spacing', '-webkit-border-vertical-spacing'];

/** Whose insides follow their own font size: a formula and a drawing. */
const SELF_SCALED_SELECTOR = 'math *, svg *';

const TABLE_SELECTOR = 'table';

/**
 * Marks what is drawn smaller: `vertical` where its text is written down the page, else
 * `horizontal`. `book-content.sass` keeps room for the badge above it, and as much below.
 * A table written down a page of horizontal text isn't marked: it fills the page's height.
 */
const SHRUNK_ATTRIBUTE = 'data-reader-shrunk';

/**
 * Holds a table or a formula to the page and draws it smaller by the `style` attribute of its
 * elements: the widths the book asked for give way, so the table is no wider
 * than the page unless its text is, and every font size and white space in it
 * goes by one ratio, so it keeps its proportions. At a ratio of 1 only the
 * widths change, and the sizes are the book's, so they follow the text around.
 * A drawn formula has nothing but its font size: its whole box
 * is measured in it. No node is added (it would shift foliate's CFIs), and no `zoom`
 * or `transform` is used: the rectangles read from inside one don't match the
 * page, and every mark over the text is drawn from those.
 */
export class WideContentStyleDataSource {
    /** What is held to the page now, and how. */
    private readonly _shrunkStates = new WeakMap<Element, WideContentShrunkStateEntity>();

    constructor(private readonly _wideContentLayoutDataSource: WideContentLayoutDataSource) {}

    readRatio(content: Element): number {
        return this._shrunkStates.get(content)?.ratio ?? 1;
    }

    isLimited(content: Element): boolean {
        return this._shrunkStates.has(content);
    }

    isOutdated(content: Element): boolean {
        const state = this._shrunkStates.get(content);
        return state !== undefined
            && state.parentTextStyle !== this._readTextStyle(content.parentElement!);
    }

    readTextScale(content: Element): number {
        const state = this._shrunkStates.get(content);
        // The font size comes first in a text style.
        return state === undefined || state.ratio === 1
            ? 1
            : this._readFontSize(content.parentElement!) / parseFloat(state.parentTextStyle);
    }

    /**
     * Counts the ratio of each of [formulas], held to the page and drawn as large as it is,
     * from the size the text around it asks for now. All of a formula is measured in its font
     * size, so that is known without giving it back its own size first, which would lay the
     * page out again.
     */
    rebaseRatios(formulas: readonly Element[]): void {
        for (const formula of formulas.filter((candidate) => this.isOutdated(candidate))) {
            const { ratio, styles, parentTextStyle } = this._shrunkStates.get(formula)!;
            const [style] = styles;
            const parentPixels = this._readFontSize(formula.parentElement!);
            const nextRatio = (ratio * style.ownPixels) / parentPixels;
            const followsText = style.ownPixels === parseFloat(parentTextStyle);
            // At its own size it is as large as the text is by itself.
            if (ratio !== 1 && followsText && nextRatio < 1) {
                this._shrunkStates.set(formula, new WideContentShrunkStateEntity(
                    nextRatio,
                    [new WideContentStyleEntity(
                        style.element,
                        style.property,
                        style.ownValue,
                        style.ownPriority,
                        parentPixels,
                    )],
                    this._readTextStyle(formula.parentElement!),
                ));
            }
        }
    }

    /** Every read comes before the first write, which would lay the page out again. */
    applyRatios(shrinks: readonly WideContentShrinkEntity[]): void {
        // What was only held to the page followed the text around it since its sizes were read.
        this.restore(shrinks
            .map(({ content }) => content)
            .filter((content) => this.readRatio(content) === 1 && this.isOutdated(content)));
        const ownStates = shrinks.map(({ content }) => this._shrunkStates.get(content) ?? {
            styles: this._readOwnStyles(content as HTMLElement | MathMLElement),
            parentTextStyle: this._readTextStyle(content.parentElement!),
        });
        const marks = shrinks.map(({ content }) => this._chooseMark(content));
        shrinks.forEach((shrink, index) => {
            const { content, ratio } = shrink;
            const { styles, parentTextStyle } = ownStates[index];
            const [limits, sizes] = [true, false].map((isLimit) => (
                styles.filter(({ property }) => LIMITS.has(property) === isLimit)
            ));
            limits.forEach((style) => this._writeStyle(style, shrink));
            if (ratio === 1) {
                this._restoreStyles(sizes);
                content.removeAttribute(SHRUNK_ATTRIBUTE);
            } else {
                this._mark(content, marks[index]);
                sizes.forEach((style) => this._writeStyle(style, shrink));
            }
            this._shrunkStates.set(
                content,
                new WideContentShrunkStateEntity(ratio, styles, parentTextStyle),
            );
        });
    }

    /** Gives [contents], all held to the page now, the book's own styles back. */
    restore(contents: readonly Element[]): void {
        contents.forEach((content) => {
            this._restoreStyles(this._shrunkStates.get(content)!.styles);
            content.removeAttribute(SHRUNK_ATTRIBUTE);
            this._shrunkStates.delete(content);
        });
    }

    /** What the book gives [content], not held to the page now, of everything that changes. */
    private _readOwnStyles(content: HTMLElement | MathMLElement): WideContentStyleEntity[] {
        return content.matches(TABLE_SELECTOR)
            ? this._readTableStyles(content as HTMLTableElement)
            : [this._readStyle(content, FONT_SIZE, this._readFontSize(content))];
    }

    private _readTableStyles(table: HTMLTableElement): WideContentStyleEntity[] {
        const elements = Array.from(table.querySelectorAll<HTMLElement>('*'))
            // An old Android WebView has no `style` object on a formula.
            .filter((element) => !element.matches(SELF_SCALED_SELECTOR) && 'style' in element);
        const fontSizes = [table, ...this._findResizedElements(elements)]
            .map((element) => this._readStyle(element, FONT_SIZE, this._readFontSize(element)));
        const boxSizes = this._readBoxSizes(table, elements);
        // WebKit would split a table written across the page between two pages,
        // even one that fits on the second.
        const limitProperties = this._wideContentLayoutDataSource.isAcrossPage(table)
            ? [MIN_INLINE_SIZE, MAX_INLINE_SIZE, TABLE_LAYOUT, BREAK_INSIDE]
            : [MIN_INLINE_SIZE, MAX_INLINE_SIZE, TABLE_LAYOUT];
        const limits = limitProperties
            .map((property) => this._readStyle(table, property, 0));
        return [...fontSizes, ...boxSizes, ...limits];
    }

    /** Those of [elements] with another font size than the text around them. */
    private _findResizedElements(elements: readonly HTMLElement[]): HTMLElement[] {
        return elements.filter((element) => (
            this._readFontSize(element) !== this._readFontSize(element.parentElement!)
        ));
    }

    /**
     * The white space and least widths of [elements], all in [table]. They are
     * read while nothing draws it: only then does a browser answer `auto` and a
     * percentage as such, which follow the table by themselves.
     */
    private _readBoxSizes(
        table: HTMLTableElement,
        elements: readonly HTMLElement[],
    ): WideContentStyleEntity[] {
        const display = this._readStyle(table, DISPLAY, 0);
        table.style.setProperty(DISPLAY, 'none', 'important');
        const tables = [table, ...elements.filter(({ localName }) => localName === 'table')];
        const sizes = [
            ...elements.flatMap((element) => this._readSizes(element, BOX_SIZES)),
            ...tables.flatMap((element) => this._readSizes(element, TABLE_SIZES)),
        ];
        this._restoreStyles([display]);
        return sizes;
    }

    /** Those of [properties] that give [element] a length in px. */
    private _readSizes(
        element: HTMLElement,
        properties: readonly string[],
    ): WideContentStyleEntity[] {
        const computed = element.ownerDocument.defaultView!.getComputedStyle(element);
        return properties.flatMap((property) => {
            const value = computed.getPropertyValue(property);
            const pixels = parseFloat(value);
            return value.endsWith('px') && pixels !== 0
                ? [this._readStyle(element, property, pixels)]
                : [];
        });
    }

    private _readStyle(
        element: HTMLElement | MathMLElement,
        property: string,
        ownPixels: number,
    ): WideContentStyleEntity {
        return new WideContentStyleEntity(
            element,
            property,
            element.style.getPropertyValue(property),
            element.style.getPropertyPriority(property),
            ownPixels,
        );
    }

    /** What [element] hands down to its text that makes it longer or shorter. */
    private _readTextStyle(element: Element): string {
        const { fontSize, letterSpacing } = element.ownerDocument.defaultView!
            .getComputedStyle(element);
        return `${fontSize} ${letterSpacing}`;
    }

    private _readFontSize(element: Element): number {
        return parseFloat(element.ownerDocument.defaultView!.getComputedStyle(element).fontSize);
    }

    /** What marks [content] once it's drawn smaller; null for nothing. */
    private _chooseMark(content: Element): string | null {
        if (!this._wideContentLayoutDataSource.isVertical(content)) {
            return 'horizontal';
        }
        return this._wideContentLayoutDataSource.isAcrossPage(content) ? null : 'vertical';
    }

    private _mark(content: Element, mark: string | null): void {
        if (mark !== null) {
            content.setAttribute(SHRUNK_ATTRIBUTE, mark);
        }
    }

    /** Gives a style the value the shrink asks for, over the book's. */
    private _writeStyle(
        { element, property, ownPixels }: WideContentStyleEntity,
        { ratio, available }: WideContentShrinkEntity,
    ): void {
        element.style.setProperty(
            property,
            this._buildValue(property, ownPixels * ratio, available),
            'important',
        );
    }

    private _buildValue(property: string, pixels: number, available: number): string {
        switch (property) {
        case MIN_INLINE_SIZE:
            return '0px';
        case MAX_INLINE_SIZE:
            return `${available}px`;
        case TABLE_LAYOUT:
            // The other layout holds columns to the width the book gave them.
            return 'auto';
        case BREAK_INSIDE:
            return 'avoid';
        default:
            return `${pixels}px`;
        }
    }

    private _restoreStyles(styles: readonly WideContentStyleEntity[]): void {
        styles.forEach(({
            element, property, ownValue, ownPriority,
        }) => {
            // An empty value takes the property off.
            element.style.setProperty(property, ownValue, ownPriority);
        });
    }
}
