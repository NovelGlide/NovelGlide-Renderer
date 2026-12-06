import type { BookTextGapEntity } from './BookTextGapEntity';

/** A read text node of a block after its first, and what sits before it. */
export class BookTextRunEntity {
    constructor(
        readonly gapBefore: BookTextGapEntity,
        readonly node: Text,
    ) {}
}
