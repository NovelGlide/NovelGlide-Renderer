/**
 * A picture of a section, or a box around one, and the lengths the book gives
 * it along the side pages follow one another (the height in vertical text,
 * else the width). Each is a computed value (`12px`, `5%`, `none`), read
 * before foliate laid the section out.
 */
export class FoliatePictureBoxEntity {
    constructor(
        readonly element: HTMLElement | SVGElement,
        readonly isPicture: boolean,
        /** Its own length; `Infinity` for one in viewport units, null for one that isn't fixed. */
        readonly length: number | null,
        readonly maximum: string,
        readonly minimum: string,
        /** What stands between the start of the page and its start: margins, borders, paddings. */
        readonly startEdges: readonly string[],
        /** Its borders and paddings, when its length doesn't include them. */
        readonly innerEdges: readonly string[],
    ) {}
}
