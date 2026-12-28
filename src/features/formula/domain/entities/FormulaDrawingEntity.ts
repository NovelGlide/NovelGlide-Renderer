/**
 * A formula drawn as an SVG image. The sizes are in `em` of the text around
 * it, so it grows and shrinks with the reader's font size.
 */
export class FormulaDrawingEntity {
    constructor(
        /** The `svg` element as text. */
        readonly svg: string,
        readonly width: number,
        readonly height: number,
        /** How far the drawing reaches below the line's baseline. */
        readonly depth: number,
        /**
         * The colours the book gives parts of the formula, as an `svg` of the
         * same size to lie behind it; null when all of it takes the text's.
         */
        readonly colorsSvg: string | null,
    ) {}
}
