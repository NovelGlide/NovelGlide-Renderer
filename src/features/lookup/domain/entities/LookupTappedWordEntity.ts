import type { ReadingAidFuriganaRunEntity } from '../../../reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import type { LookupSentenceEntity } from './LookupSentenceEntity';
import type { LookupWordLanguageEnum } from './LookupWordLanguageEnum';

/**
 * The word a tap fell in, as the host is told of it, in any language.
 * [surface] is the word to look up and [language] the dictionary it is
 * looked up in. Japanese carries its whole-word [reading] and [runs],
 * Chinese the [readingPerChar] of its characters, the [standardForms] to look
 * a word spelled with variant characters up by (什麽: 什麼), and the
 * [interchangeForms] it also stands for (鈔: 抄). English carries
 * [compound], the hyphenated word the tapped part belongs to, and
 * [wordsBefore] / [wordsAfter], up to four words of its sentence on each
 * side, for phrases. A field a language doesn't use is empty. [sentence] is
 * the one the word is in, null when it can't be told.
 */
export class LookupTappedWordEntity {
    constructor(
        readonly language: LookupWordLanguageEnum,
        readonly surface: string,
        readonly reading: string,
        readonly readingPerChar: readonly string[],
        readonly runs: readonly ReadingAidFuriganaRunEntity[],
        readonly compound: string,
        readonly wordsBefore: readonly string[],
        readonly wordsAfter: readonly string[],
        readonly sentence: LookupSentenceEntity | null,
        readonly standardForms: readonly string[],
        readonly interchangeForms: readonly string[],
    ) {}
}
