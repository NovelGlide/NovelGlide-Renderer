/**
 * How a text node's parent computes its text: font size and letter spacing
 * in px (0 when not a number, or no style is computed) and colour (none
 * when no style is computed).
 */
export class ReadingAidTextStyleEntity {
    constructor(
        readonly fontSize: number,
        readonly letterSpacing: number,
        readonly color: string | undefined,
    ) {}
}
