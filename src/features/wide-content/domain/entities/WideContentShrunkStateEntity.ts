import type { WideContentStyleEntity } from './WideContentStyleEntity';

/**
 * How a piece of content is shrunk now: to [ratio] of its own size, by giving
 * each of [styles] that part of the book's own value.
 * [parentFontSize] is the font size of the text around the content when its own
 * sizes were read, in px.
 */
export class WideContentShrunkStateEntity {
    constructor(
        readonly ratio: number,
        readonly styles: readonly WideContentStyleEntity[],
        readonly parentFontSize: number,
    ) {}
}
