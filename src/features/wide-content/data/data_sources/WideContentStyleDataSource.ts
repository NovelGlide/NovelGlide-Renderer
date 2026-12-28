import type { WideContentShrinkEntity } from '../../domain/entities/WideContentShrinkEntity';
import { WideContentShrunkStateEntity } from '../../domain/entities/WideContentShrunkStateEntity';
import { WideContentStyleEntity } from '../../domain/entities/WideContentStyleEntity';
import type { WideContentLayoutDataSource } from './WideContentLayoutDataSource';

const FONT_SIZE = 'font-size';
const MAX_INLINE_SIZE = 'max-inline-size';
const TABLE_LAYOUT = 'table-layout';
const BREAK_INSIDE = 'break-inside';
/** What a cell's own size is made of, but for its text and what the table gives it. */
const CELL_SIZES = [
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'min-inline-size',
];

/** Whose insides follow their own font size: a formula and a drawing. */
const SELF_SCALED_SELECTOR = 'math *, svg *';

/**
 * Draws a table smaller by the `style` attribute of its elements: every font
 * size in it and the padding and least width of its cells by one ratio, so it
 * keeps its proportions, and the width the book asked for at most the page's. No node is
 * added (it would shift foliate's CFIs), and no `zoom` or `transform` is used:
 * the rectangles read from inside one don't match the page, and every mark over
 * the text is drawn from those.
 */
export class WideContentStyleDataSource {
    /** What is shrunk now, and how. */
    private readonly _shrunkStates = new WeakMap<Element, WideContentShrunkStateEntity>();

    constructor(private readonly _wideContentLayoutDataSource: WideContentLayoutDataSource) {}

    readRatio(table: HTMLTableElement): number {
        return this._shrunkStates.get(table)?.ratio ?? 1;
    }

    isOutdated(table: HTMLTableElement): boolean {
        const state = this._shrunkStates.get(table);
        return state !== undefined
            && (state.parentFontSize !== this._readFontSize(table.parentElement!)
                || state.styles.some(({ element, property }, index) => (
                    element.style.getPropertyValue(property) !== state.writtenValues[index]
                )));
    }

    /** Every read comes before the first write, which would lay the page out again. */
    applyRatios(shrinks: readonly WideContentShrinkEntity[]): void {
        const ownStates = shrinks.map(({ content }) => (
            this._shrunkStates.get(content) ?? this._readOwnState(content as HTMLTableElement)
        ));
        shrinks.forEach((shrink, index) => {
            const { content, ratio } = shrink;
            const { styles, parentFontSize } = ownStates[index];
            if (ratio === 1) {
                this._restoreStyles(styles);
                this._shrunkStates.delete(content);
                return;
            }
            const writtenValues = styles.map((style) => this._writeStyle(style, shrink));
            this._shrunkStates.set(
                content,
                new WideContentShrunkStateEntity(ratio, styles, writtenValues, parentFontSize),
            );
        });
    }

    /** What the book gives [table], not shrunk now, of everything that shrinking changes. */
    private _readOwnState(table: HTMLTableElement): WideContentShrunkStateEntity {
        const fontSizes = [table, ...this._findResizedElements(table)]
            .map((element) => this._readStyle(element, FONT_SIZE, this._readFontSize(element)));
        const cellSizes = Array.from(table.querySelectorAll<HTMLElement>('td, th'))
            .flatMap((cell) => this._readCellSizes(cell));
        // WebKit would split a table written across the page between two pages,
        // even one that fits on the second.
        const limitProperties = this._wideContentLayoutDataSource.isAcrossPage(table)
            ? [MAX_INLINE_SIZE, TABLE_LAYOUT, BREAK_INSIDE]
            : [MAX_INLINE_SIZE, TABLE_LAYOUT];
        const limits = limitProperties
            .map((property) => this._readStyle(table, property, 0));
        return new WideContentShrunkStateEntity(
            1,
            [...fontSizes, ...cellSizes, ...limits],
            [],
            this._readFontSize(table.parentElement!),
        );
    }

    /** The elements in [table] with another font size than the text around them. */
    private _findResizedElements(table: HTMLTableElement): HTMLElement[] {
        return Array.from(table.querySelectorAll<HTMLElement>('*')).filter((element) => (
            !element.matches(SELF_SCALED_SELECTOR)
            && this._readFontSize(element) !== this._readFontSize(element.parentElement!)
        ));
    }

    private _readCellSizes(cell: HTMLElement): WideContentStyleEntity[] {
        const computed = cell.ownerDocument.defaultView!.getComputedStyle(cell);
        return CELL_SIZES.flatMap((property) => {
            const pixels = parseFloat(computed.getPropertyValue(property));
            return pixels > 0 ? [this._readStyle(cell, property, pixels)] : [];
        });
    }

    private _readStyle(
        element: HTMLElement,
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

    private _readFontSize(element: Element): number {
        return parseFloat(element.ownerDocument.defaultView!.getComputedStyle(element).fontSize);
    }

    /** Gives a style the value the shrink asks for, over the book's; answers it as written. */
    private _writeStyle(
        { element, property, ownPixels }: WideContentStyleEntity,
        { ratio, available }: WideContentShrinkEntity,
    ): string {
        element.style.setProperty(
            property,
            this._buildValue(property, ownPixels * ratio, available),
            'important',
        );
        return element.style.getPropertyValue(property);
    }

    private _buildValue(property: string, pixels: number, available: number): string {
        switch (property) {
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
