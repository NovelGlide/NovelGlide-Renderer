import type { ReadingAidFuriganaRunEntity } from '../../../reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import type { LookupBookWordEntity } from './LookupBookWordEntity';
import type { LookupInnerWordEntity } from './LookupInnerWordEntity';
import type { LookupSentenceEntity } from './LookupSentenceEntity';
import type { LookupWordLanguageEnum } from './LookupWordLanguageEnum';

/**
 * The word a tap fell in, as the host is told of it, in any language.
 * [surface] is the word to look up and [language] the dictionary it is
 * looked up in. Japanese carries its whole-word [reading] and [runs],
 * Chinese the [readingPerChar] of its characters, the [standardForms] to look
 * a word spelled with variant characters up by (什麽: 什麼), and the
 * [interchangeForms] it also stands for (鈔: 抄). English carries
 * [compound], the hyphenated word the tapped part belongs to. A field a
 * language doesn't use is empty. Every language carries [words], the tapped
 * word (at [tappedIndex]) among its neighbours, for the host to find a longer
 * word or a phrase in: up to four on each side in English, from the same
 * sentence, and up to seven in Chinese and Japanese, none past punctuation.
 * [sentence] is the one the word is in, null when it can't be told.
 * [innerWords] are the shorter words of a Chinese word that hold the tapped
 * character, the longest first, for a dictionary that lacks the whole word.
 */
export class LookupTappedWordEntity {
    constructor(
        readonly language: LookupWordLanguageEnum,
        readonly surface: string,
        readonly reading: string,
        readonly readingPerChar: readonly string[],
        readonly runs: readonly ReadingAidFuriganaRunEntity[],
        readonly compound: string,
        readonly words: readonly LookupBookWordEntity[],
        readonly tappedIndex: number,
        readonly sentence: LookupSentenceEntity | null,
        readonly standardForms: readonly string[],
        readonly interchangeForms: readonly string[],
        readonly innerWords: readonly LookupInnerWordEntity[],
    ) {}
}
