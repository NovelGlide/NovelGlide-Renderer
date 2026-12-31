import type { ReadingAidBookWordEntity } from './ReadingAidBookWordEntity';
import type { ReadingAidFuriganaRunEntity } from './ReadingAidFuriganaRunEntity';
import type { ReadingAidInnerWordEntity } from './ReadingAidInnerWordEntity';
import type { ReadingAidLookupLanguageEnum } from './ReadingAidLookupLanguageEnum';

/**
 * The word a tap falls in, in the language it is looked up in: the one at
 * [tappedIndex] of [words], which holds up to seven of its neighbours on each
 * side for the host to find a longer word in, and [surface] to look up (the
 * dictionary form for Japanese, the word's own text for Chinese). [reading]
 * is the whole-word reading of Japanese, `''` for Chinese and when there is
 * none; [readingPerChar] is the reading of each character of the Chinese
 * [surface], `[]` for Japanese and when there is none; [runs] pair the
 * Japanese [surface] with its own reading. For Chinese, [standardForms] are the
 * spellings in standard characters to look a [surface] with variant ones up by
 * (什麽: 什麼), and [interchangeForms] the characters it also stands for (鈔:
 * 抄); `[]` for Japanese and when there is none. [innerWords] are the shorter
 * words of the Chinese [surface] that hold the tapped character, the longest
 * first; `[]` for Japanese and for a word of one character.
 */
export class ReadingAidWordEntity {
    constructor(
        readonly language: ReadingAidLookupLanguageEnum,
        readonly words: ReadingAidBookWordEntity[],
        readonly tappedIndex: number,
        readonly surface: string,
        readonly reading: string,
        readonly readingPerChar: string[],
        readonly runs: ReadingAidFuriganaRunEntity[],
        readonly standardForms: string[],
        readonly interchangeForms: string[],
        readonly innerWords: ReadingAidInnerWordEntity[],
    ) {}
}
