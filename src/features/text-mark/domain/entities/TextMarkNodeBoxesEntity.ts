import type { BookTextViewportRectEntity } from '../../../../core/book-text/domain/entities/BookTextViewportRectEntity';

/** The boxes a mark covers of one text node, in the viewport of its document. */
export class TextMarkNodeBoxesEntity {
    constructor(
        readonly node: Text,
        readonly boxes: readonly BookTextViewportRectEntity[],
    ) {}
}
