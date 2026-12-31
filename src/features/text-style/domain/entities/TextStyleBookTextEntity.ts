import type { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';

/** An element of a section document with text of its own, and the colour the book gives it. */
export class TextStyleBookTextEntity {
    constructor(
        readonly element: HTMLElement,
        /** Null when the book gives none, to the element or around it. */
        readonly bookColor: SharedCssColorEntity | null,
    ) {}
}
