import type { BookTextRunEntity } from './BookTextRunEntity';

/**
 * One block of readable text: its block-level [container] and its text nodes,
 * in reading order. [first] is not blank, so the block's read text has a
 * first character; [rest] holds the nodes after it.
 */
export class BookTextBlockEntity {
    constructor(
        readonly container: Element,
        readonly first: Text,
        readonly rest: BookTextRunEntity[],
    ) {}
}
