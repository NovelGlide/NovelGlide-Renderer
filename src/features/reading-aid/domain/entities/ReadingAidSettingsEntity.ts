import type { ReadingAidLanguageEnum } from './ReadingAidLanguageEnum';
import type { ReadingAidNotationEnum } from './ReadingAidNotationEnum';

/**
 * The reading aid as the reader set it: whether it is on, how Chinese is
 * written out, which language the book is read as, and whether tone sandhi
 * changes the tones drawn.
 */
export class ReadingAidSettingsEntity {
    constructor(
        readonly isEnabled: boolean,
        readonly zhReadingMode: ReadingAidNotationEnum,
        readonly language: ReadingAidLanguageEnum,
        readonly isToneSandhiOn: boolean,
    ) {}
}
