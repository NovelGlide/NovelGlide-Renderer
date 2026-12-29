import type { ReadingAidToneSandhiEntity } from './ReadingAidToneSandhiEntity';

/**
 * What a text matched in the table: one stored syllable and one
 * {@link ReadingAidToneSandhiEntity} per UTF-16 unit of the text, `''` for a
 * unit that has no reading. [standardText] is that text, unit for unit, with
 * each variant character written as the standard one it is read by (爲: 為).
 */
export class ReadingAidZhSyllablesEntity {
    constructor(
        readonly syllables: string[],
        readonly metas: ReadingAidToneSandhiEntity[],
        readonly standardText: string,
    ) {}
}
