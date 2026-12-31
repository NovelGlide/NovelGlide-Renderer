/**
 * How long a piece of content was ([length], in px) at a [ratio] of its own size,
 * when the text around it was [textScale] times as large as when that was read.
 */
export class WideContentMeasureEntity {
    constructor(
        readonly ratio: number,
        readonly length: number,
        readonly textScale: number,
    ) {}
}
