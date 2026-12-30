/**
 * What a reading file of one Chinese notation holds, each part the text of a
 * table and '' where the notation has none: the readings of its words and
 * characters, the variant characters, the rules that read a word by the text
 * around it, and the longer words the readings would get wrong. In [readings]
 * and [variants] the last line of an entry counts.
 */
export class ReadingAidZhReadingFileEntity {
    constructor(
        readonly readings: string,
        readonly variants: string,
        readonly contextRules: string,
        readonly wordReadings: string,
    ) {}
}
