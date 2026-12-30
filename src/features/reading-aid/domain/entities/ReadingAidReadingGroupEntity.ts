import type { ReadingAidReadingEntity } from './ReadingAidReadingEntity';

/**
 * The readings that are drawn together or not at all. A Chinese character is a
 * group of its own; a Japanese word is one group, with one reading per kanji run,
 * or the whole word's when it does not split.
 */
export class ReadingAidReadingGroupEntity {
    constructor(
        readonly readings: ReadingAidReadingEntity[],
    ) {}
}
