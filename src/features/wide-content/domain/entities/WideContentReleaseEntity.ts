import type { WideContentPointerEntity } from './WideContentPointerEntity';

/**
 * A [pointer] let go of [content] in [doc]. [isTakenByElement] is whether it was on
 * something in it that takes a tap itself, such as a link; [isTextSelected]
 * whether the document shows a selection; [isBeside] whether it was near the
 * content's badge, on neither the badge nor the content.
 */
export class WideContentReleaseEntity {
    constructor(
        readonly doc: Document,
        readonly pointer: WideContentPointerEntity,
        readonly content: Element,
        readonly isTakenByElement: boolean,
        readonly isTextSelected: boolean,
        readonly isBeside: boolean,
    ) {}
}
