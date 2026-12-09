import type { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';

/**
 * What a section paints behind its text: its body's computed background
 * colour and whether it has an image.
 */
export class TextStyleBackgroundEntity {
    constructor(
        readonly color: SharedCssColorEntity,
        readonly hasImage: boolean,
    ) {}
}
