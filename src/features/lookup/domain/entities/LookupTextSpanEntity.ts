/** A stretch of a block's text: [length] UTF-16 units from [start]. */
export class LookupTextSpanEntity {
    constructor(
        readonly start: number,
        readonly length: number,
    ) {}
}
