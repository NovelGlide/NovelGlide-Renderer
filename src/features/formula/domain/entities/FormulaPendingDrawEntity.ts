import type { FormulaDrawingEntity } from './FormulaDrawingEntity';

/** What the formula worker was asked to draw at one time, and has not finished. */
export class FormulaPendingDrawEntity {
    /** The drawings that have come so far, by their source; null for one that can't be drawn. */
    readonly drawingsBySource: Map<string, FormulaDrawingEntity | null> = new Map();

    constructor(
        readonly sources: readonly string[],

        /** Ends the wait with the drawings there are. */
        readonly finish: (drawings: ReadonlyMap<string, FormulaDrawingEntity | null>) => void,
    ) {}
}
