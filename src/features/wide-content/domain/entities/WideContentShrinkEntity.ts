/** What [content] is to be drawn at: [ratio] of the book's own size, in [available] px. */
export class WideContentShrinkEntity {
    constructor(
        readonly content: Element,
        readonly ratio: number,
        readonly available: number,
    ) {}
}
