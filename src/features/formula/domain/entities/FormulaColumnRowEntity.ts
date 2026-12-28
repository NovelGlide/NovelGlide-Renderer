/** One row of a column calculation, before the rows are lined up in a table. */
export class FormulaColumnRowEntity {
    constructor(
        /** The element whose colour and size the whole row takes; null when a cell has them. */
        readonly source: Element | null,

        readonly cells: readonly Element[],

        /** How many cells stand before the line rows meet on; null for a line across the table. */
        readonly cellsBefore: number | null,

        /** The carries this row holds, one per cell; null for any other row. */
        readonly carries: readonly Element[] | null = null,

        /** The room above and under a line; null for any other row. */
        readonly lineSpacings: readonly string[] | null = null,
    ) {}

    /** This row with [cells] in place of its own, [cellsBefore] of them before that line. */
    replaceCells(cells: readonly Element[], cellsBefore: number | null): FormulaColumnRowEntity {
        return new FormulaColumnRowEntity(
            this.source, cells, cellsBefore, this.carries, this.lineSpacings,
        );
    }
}
