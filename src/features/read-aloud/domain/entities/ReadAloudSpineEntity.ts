import { ReadAloudSpineSectionEntity } from './ReadAloudSpineSectionEntity';

/** `readAloudSpine {sections}`: every spine section, in spine order. */
export class ReadAloudSpineEntity {
    constructor(readonly sections: readonly ReadAloudSpineSectionEntity[]) {}
}
