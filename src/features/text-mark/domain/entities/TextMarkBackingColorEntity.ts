import type { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';

/** The solid colour a mark paints behind its text. */
export class TextMarkBackingColorEntity {
    constructor(
        readonly color: SharedCssColorEntity,
        /** Whether the text already sits on this colour, with no picture over it. */
        readonly isAlreadyBehind: boolean,
    ) {}
}
