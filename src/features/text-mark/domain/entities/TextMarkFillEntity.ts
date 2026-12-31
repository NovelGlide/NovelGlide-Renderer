import type { SharedCssColorEntity } from '../../../../core/shared/domain/entities/SharedCssColorEntity';
import type { TextMarkBlendModeEnum } from './TextMarkBlendModeEnum';

/** What a filled mark is painted with: an opaque colour, blended with what is under it. */
export class TextMarkFillEntity {
    constructor(
        readonly color: SharedCssColorEntity,
        readonly blendMode: TextMarkBlendModeEnum,
    ) {}
}
