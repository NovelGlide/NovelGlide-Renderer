import type { FormulaDrawingEntity } from '../entities/FormulaDrawingEntity';

/** Draws formulas. */
export interface FormulaRenderingRepository {
    /**
     * The drawings of [sources], different MathML `math` elements as text, by
     * their source: null for one that can't be drawn, and nothing for one that
     * was not reached in the time a chapter may wait.
     */
    drawAsync(
        sources: readonly string[],
    ): Promise<ReadonlyMap<string, FormulaDrawingEntity | null>>;
}
