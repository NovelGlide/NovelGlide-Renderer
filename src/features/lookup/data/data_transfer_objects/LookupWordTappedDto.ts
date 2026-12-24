import type { ReadingAidFuriganaRunEntity } from '../../../reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import type { LookupRectDto } from './LookupRectDto';
import type { LookupSentenceDto } from './LookupSentenceDto';

/**
 * `onWordTapped {surface, cfi, lang, reading, readingPerChar, runs, rect,
 * compound, wordsBefore, wordsAfter, sentence}`: the
 * word a tap fell in. [surface] is the word to look up, [cfi] its position,
 * [lang] the language it is looked up in, [reading] its whole-word reading,
 * [readingPerChar] the reading of each of its characters, [runs] the surface
 * paired with its own reading, and [rect] where it is on the screen. For an
 * English word ([lang] `en`), [compound] is the hyphenated word the tapped
 * part belongs to (`''` when none) and [wordsBefore] / [wordsAfter] are up
 * to four words of its sentence on each side, for phrases; empty for
 * Chinese and Japanese. [sentence] is the sentence the word is in, for the
 * host to keep with a word the reader saves; null when it can't be told. Only
 * the word and its sentence, which the reader sees beside the popover.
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
        readonly wordsBefore: readonly string[],
        readonly wordsAfter: readonly string[],
        readonly sentence: LookupSentenceDto | null,
    ) {}
}
