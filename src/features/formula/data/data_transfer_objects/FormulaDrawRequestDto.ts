/** What the page asks of the formula worker. */
export class FormulaDrawRequestDto {
    constructor(
        /** Which request the reply answers. */
        readonly id: number,
        readonly sources: readonly string[],
    ) {}
}
