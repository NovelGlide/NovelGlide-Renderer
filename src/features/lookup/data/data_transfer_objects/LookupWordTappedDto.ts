import type { ReadingAidFuriganaRunEntity } from '../../../reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import type { LookupBookWordDto } from './LookupBookWordDto';
import type { LookupInnerWordDto } from './LookupInnerWordDto';
import type { LookupRectDto } from './LookupRectDto';
import type { LookupSentenceDto } from './LookupSentenceDto';

/**
 * `onWordTapped {surface, cfi, lang, reading, readingPerChar, runs, rect,
 * compound, words, tappedIndex, sentence, standardForms, interchangeForms,
 * innerWords}`: the word a tap fell in. [surface] is the word to look up, [cfi] its position,
 * [lang] the language it is looked up in, [reading] its whole-word reading,
 * [readingPerChar] the reading of each of its characters, [runs] the surface
 * paired with its own reading, and [rect] where it is on the screen. For an
 * English word ([lang] `en`), [compound] is the hyphenated word the tapped
 * part belongs to (`''` when none, and for Chinese and Japanese). [words] are
 * the tapped word, at [tappedIndex], and those beside it in the book, for a
 * longer word or a phrase: up to four on each side in English, seven in
 * Chinese and Japanese. [sentence] is the sentence the word is in, for the
 * host to keep with a word the reader saves; null when it can't be told.
 * [standardForms] are the spellings to look a Chinese word with variant
 * characters up by, and [interchangeForms] the characters it also stands for;
 * `[]` when there is none. [innerWords] are the shorter words of a Chinese word
 * that hold the tapped character, the longest first, for a dictionary that lacks
 * the whole word; `[]` for the other languages. Only the word, those beside it and its sentence are
 * book text, which the reader sees beside the popover.
 */
export class LookupWordTappedDto {
    constructor(
        readonly surface: string,
        readonly cfi: string,
        readonly lang: string,
        readonly reading: string,
        readonly readingPerChar: readonly string[],
        readonly runs: readonly ReadingAidFuriganaRunEntity[],
        readonly rect: LookupRectDto,
        readonly compound: string,
        readonly words: readonly LookupBookWordDto[],
        readonly tappedIndex: number,
        readonly sentence: LookupSentenceDto | null,
        readonly standardForms: readonly string[],
        readonly interchangeForms: readonly string[],
        readonly innerWords: readonly LookupInnerWordDto[],
    ) {}
}
