import type { WideContentStyleEntity } from './WideContentStyleEntity';

/**
 * How a piece of content is held to the page now: at [ratio] of its own size (1
 * when narrowing it was enough), by giving
 * each of [styles] that part of the book's own value.
 * [parentTextStyle] is what the text around the content hands down to it and its
 * length depends on, as it was when its own sizes were read.
 */
export class WideContentShrunkStateEntity {
    constructor(
        readonly ratio: number,
        readonly styles: readonly WideContentStyleEntity[],
        readonly parentTextStyle: string,
    ) {}
}
