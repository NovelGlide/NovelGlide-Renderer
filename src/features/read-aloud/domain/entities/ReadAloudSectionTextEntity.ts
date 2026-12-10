import type { ReadAloudCfiTextPositionEntity } from './ReadAloudCfiTextPositionEntity';
import type { BookTextBlockEntity } from '../../../../core/book-text/domain/entities/BookTextBlockEntity';
import type { BookTextReadingEntity } from '../../../../core/book-text/domain/entities/BookTextReadingEntity';

/**
 * One request's read of a section: its laid-out [doc], the read [blocks] of
 * it, and [sectionCfi], the section's own CFI as `view.getCFI(index)` gives
 * it. It also holds what the request has learnt of [doc] so far, kept for
 * the request alone: the CFI path of each element and the place of each
 * character-data node whose sibling list has been read, and each block's
 * read text once a measure has read it, by block index.
 */
export class ReadAloudSectionTextEntity {
    /** The path of each element whose sibling list has been read. */
    readonly elementPaths = new Map<Node, string>();

    /** The position of each character-data node whose sibling list has been read. */
    readonly textPositions = new Map<Node, ReadAloudCfiTextPositionEntity>();

    /** Each block's read text once a measure has read it, by block index. */
    readonly readings = new Map<number, BookTextReadingEntity>();

    constructor(
        readonly doc: Document,
        readonly blocks: readonly BookTextBlockEntity[],
        readonly sectionCfi: string,
    ) {}
}
