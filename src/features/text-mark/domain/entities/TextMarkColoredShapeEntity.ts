import type { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';

/** A shape of a mark on the overlay, with what its colour is chosen by. */
export class TextMarkColoredShapeEntity {
    constructor(
        /** The elements of the marked text. */
        readonly textElements: readonly Element[],
        /** What the book paints behind that text, as it was when the shape was drawn. */
        readonly bookColor: SharedCssColorEntity,
        /** The colour asked for, as it is now. */
        readonly readColor: () => string,
        /** Whether the shape is filled under the text, not a line. */
        readonly isFill: boolean,
    ) {}
}
