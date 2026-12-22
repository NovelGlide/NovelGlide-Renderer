import type { BookTextViewportRectEntity } from '../../../../core/book-text/domain/entities/BookTextViewportRectEntity';
import type { TextMarkBackingColorEntity } from './TextMarkBackingColorEntity';

/**
 * One solid rectangle a mark paints behind its text, as a background layer of
 * the block the text sits in: its place is measured in px from the top left of
 * the block's border box, put together again when columns split the block.
 */
export class TextMarkBackingLayerEntity {
    constructor(
        readonly backingColor: TextMarkBackingColorEntity,
        readonly left: number,
        readonly top: number,
        readonly width: number,
        readonly height: number,
        /** The box of the mark it is painted for, in the viewport. */
        readonly box: BookTextViewportRectEntity,
        /** The part of [box] it fills: a background ends at its block's edge. */
        readonly filledBox: BookTextViewportRectEntity,
    ) {}
}
