import type { ReadingAidReadingEntity } from './ReadingAidReadingEntity';

/**
 * The readings that are drawn together or not at all. A Chinese character is a
 * group of its own; a Japanese word is one group.
 *
 * [readings] are what is drawn when they fit: for Chinese the character's
 * reading, for Japanese one reading per kanji run, or the whole word's when it
 * does not split. [wholeReading] is the reading of a Japanese word as a whole,
 * drawn instead when the readings of its runs do not fit; null for Chinese.
 */
export class ReadingAidReadingGroupEntity {
    constructor(
        readonly readings: ReadingAidReadingEntity[],
        readonly wholeReading: ReadingAidReadingEntity | null,
    ) {}
}
