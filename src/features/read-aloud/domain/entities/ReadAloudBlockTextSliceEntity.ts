import type { BookTextReadingEntity } from '../../../../core/book-text/domain/entities/BookTextReadingEntity';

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
