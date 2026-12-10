import type { BookTextPositionEntity } from './BookTextPositionEntity';

/**
 * A block's read [text], and where each of its characters sits in the DOM:
 * [positions] holds one per UTF-16 code unit of [text].
 */
export class BookTextReadingEntity {
    constructor(
        readonly text: string,
        readonly positions: BookTextPositionEntity[],
    ) {}
}
