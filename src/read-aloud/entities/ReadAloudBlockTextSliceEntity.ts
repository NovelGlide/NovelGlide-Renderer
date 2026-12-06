import type { BookTextReadingEntity } from '../../book-text/entities/BookTextReadingEntity';

/**
 * Some read characters of one block: from [startOffset] up to, not
 * including, [endOffset], offsets into [reading]'s text.
 */
export class ReadAloudBlockTextSliceEntity {
    constructor(
        readonly reading: BookTextReadingEntity,
        readonly startOffset: number,
        readonly endOffset: number,
    ) {}
}
