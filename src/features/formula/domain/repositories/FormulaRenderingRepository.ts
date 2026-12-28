import type { FormulaDrawingEntity } from '../entities/FormulaDrawingEntity';

/** Draws formulas. */
export interface FormulaRenderingRepository {
    /**
     * The drawing of each of [sources], MathML `math` elements as text, in
     * the same order; null for one that can't be drawn. Rejects when nothing
     * can be drawn at all.
     */
    drawAsync(sources: readonly string[]): Promise<(FormulaDrawingEntity | null)[]>;
}
