import type { BookTextBlockEntity } from '../../../../../core/book-text/domain/entities/BookTextBlockEntity';
import { BookTextPositionEntity } from '../../../../../core/book-text/domain/entities/BookTextPositionEntity';

/**
 * Where a DOM point falls among a section's read characters: how many of
 * them, in document order, lie before it. The point is a `Range` in the
 * same document, from a CFI, and counts from its start. It is compared with
 * the text nodes themselves, since a CFI names a place in the DOM, not in
 * the read text.
 */
export class ReadAloudTextPointLocator {
    constructor(private readonly _point: Range) {}

    /** The index of the last of [blocks] that starts before the point; -1 when none does. */
    findLastBlockStartingBefore(blocks: readonly BookTextBlockEntity[]): number {
        return this.countBefore(
            blocks.length,
            (index) => new BookTextPositionEntity(blocks[index].first, 0),
        ) - 1;
    }

    /**
     * How many of the [count] positions [readPositionAt] gives, in document
     * order, lie before the point. Those that do come first, so the count is
     * found by halving: a point deep in a long section is compared with
     * about log2 of the positions, not with every one before it.
     */
    countBefore(count: number, readPositionAt: (index: number) => BookTextPositionEntity): number {
        let before = 0;
        let notBefore = count;
        while (before < notBefore) {
            const middle = Math.floor((before + notBefore) / 2);
            const { node, offset } = readPositionAt(middle);
            // `comparePoint` gives -1 exactly for a place before the range's start.
            if (this._point.comparePoint(node, offset) === -1) {
                before = middle + 1;
            } else {
                notBefore = middle;
            }
        }
        return before;
    }
}
