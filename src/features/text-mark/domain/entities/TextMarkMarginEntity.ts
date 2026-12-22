import type { BookTextViewportRectEntity } from '../../../../core/book-text/domain/entities/BookTextViewportRectEntity';
import type { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';

/**
 * Parts of a mark's boxes the colour behind the text doesn't fill, in the
 * viewport of its document, and the [color] the inverted ones beside them show.
 */
export class TextMarkMarginEntity {
    constructor(
        readonly color: SharedCssColorEntity,
        readonly boxes: readonly BookTextViewportRectEntity[],
    ) {}
}
