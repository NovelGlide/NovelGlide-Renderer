import type { FormulaDrawingEntity } from '../../domain/entities/FormulaDrawingEntity';

/**
 * The formula worker's answer to the request with the same id. It arrives as
 * a plain copy, so it has the fields of this class and none of its methods.
 */
export class FormulaDrawReplyDto {
    constructor(
        readonly id: number,
        /** What the request named, in the order of [drawings]. */
        readonly sources: readonly string[],
        readonly drawings: readonly (FormulaDrawingEntity | null)[],
    ) {}
}
