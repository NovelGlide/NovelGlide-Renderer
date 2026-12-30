/**
 * How a text node's parent computes its text: font size and letter spacing
 * in px (0 when not a number, or no style is computed), colour (none when no
 * style is computed), font family and the language the text is marked with
 * (each empty when there is none), and whether the book sets emphasis marks (傍点)
 * on the side where the readings stand.
 */
export class ReadingAidTextStyleEntity {
    constructor(
        readonly fontSize: number,
        readonly letterSpacing: number,
        readonly color: string | undefined,
        readonly fontFamily: string,
        readonly language: string,
        readonly isEmphasized: boolean,
    ) {}
}
