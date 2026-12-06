import { ReadAloudSpineSectionDto } from './ReadAloudSpineSectionDto';

/** `readAloudSpine {sections}`: every spine section, in spine order. */
export class ReadAloudSpineDto {
    constructor(readonly sections: readonly ReadAloudSpineSectionDto[]) {}
}
