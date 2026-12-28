import type { FormulaDrawingEntity } from '../domain/entities/FormulaDrawingEntity';

/** The two ends of a promise that waits for the formula worker's reply. */
export interface FormulaPendingDraw {
    readonly resolve: (drawings: (FormulaDrawingEntity | null)[]) => void;
    readonly reject: (error: Error) => void;
}
