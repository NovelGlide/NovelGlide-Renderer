import type { SharedCssColorEntity } from '../../../shared/domain/entities/SharedCssColorEntity';
import type { BookTextBackgroundLayerEntity } from './BookTextBackgroundLayerEntity';

/** The background the book gives one element, as its computed style writes it. */
export class BookTextBackgroundEntity {
    constructor(
        readonly color: SharedCssColorEntity,
        /** The images over the colour, the top one first. */
        readonly layers: readonly BookTextBackgroundLayerEntity[],
    ) {}
}
