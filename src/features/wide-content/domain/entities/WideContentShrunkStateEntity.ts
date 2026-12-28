import type { WideContentStyleEntity } from './WideContentStyleEntity';

/**
 * How a piece of content is shrunk now: to [ratio] of its own size, by giving
 * each of [styles] the value at the same place of [writtenValues].
 * [parentFontSize] is the font size of the text around the content when its own
 * sizes were read, in px.
 */
export class WideContentShrunkStateEntity {
    constructor(
        readonly ratio: number,
        readonly styles: readonly WideContentStyleEntity[],
        readonly writtenValues: readonly string[],
        readonly parentFontSize: number,
    ) {}
}
