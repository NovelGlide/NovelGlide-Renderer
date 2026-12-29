import type { ReadingAidFuriganaRunEntity } from './ReadingAidFuriganaRunEntity';
import type { ReadingAidLookupLanguageEnum } from './ReadingAidLookupLanguageEnum';

/**
 * The word a tap falls in, in the language it is looked up in: [length] UTF-16
 * units from [start] of the text node tapped, and [surface] to look up (the
 * dictionary form for Japanese, the word's own text for Chinese). [reading]
 * is the whole-word reading of Japanese, `''` for Chinese and when there is
 * none; [readingPerChar] is the reading of each character of the Chinese
 * [surface], `[]` for Japanese and when there is none; [runs] pair the
 * Japanese [surface] with its own reading. For Chinese, [standardForms] are the
 * spellings in standard characters to look a [surface] with variant ones up by
 * (什麽: 什麼), and [interchangeForms] the characters it also stands for (鈔:
 * 抄); `[]` for Japanese and when there is none.
 */
export class ReadingAidWordEntity {
    constructor(
        readonly language: ReadingAidLookupLanguageEnum,
        readonly start: number,
        readonly length: number,
        readonly surface: string,
        readonly reading: string,
        readonly readingPerChar: string[],
        readonly runs: ReadingAidFuriganaRunEntity[],
        readonly standardForms: string[],
        readonly interchangeForms: string[],
    ) {}
}
