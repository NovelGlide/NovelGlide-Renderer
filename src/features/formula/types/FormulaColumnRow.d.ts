/** One row of a column calculation, before the rows are lined up in a table. */
export interface FormulaColumnRow {
    /** The element whose colour and size the whole row takes; null when a cell has them. */
    readonly source: Element | null;

    readonly cells: Element[];

    /** The carries this row holds, one per cell; null for any other row. */
    readonly carries: readonly Element[] | null;

    /** The room above and under a line; null for any other row. */
    readonly lineSpacings: readonly string[] | null;

    /** How many cells stand before the line rows meet on; null for a line across the table. */
    readonly cellsBefore: number | null;
}
