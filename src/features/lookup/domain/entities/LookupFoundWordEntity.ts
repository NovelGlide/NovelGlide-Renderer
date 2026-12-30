import type { ReadingAidFuriganaRunEntity } from '../../../reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import type { LookupBookWordEntity } from './LookupBookWordEntity';
import type { LookupInnerWordEntity } from './LookupInnerWordEntity';
import type { LookupTextSpanEntity } from './LookupTextSpanEntity';
import type { LookupWordLanguageEnum } from './LookupWordLanguageEnum';

/**
 * The word a tap fell in, in any language: [surface] to look up in the
 * dictionary of [language], and [words], the word itself (at [tappedIndex])
 * among its neighbours in the book. [compound] is the whole hyphenated English
 * word the tapped part belongs to (`well-known` for a tap on `known`), `''`
 * when there is none, and [compoundSpan] where that is in the text of the
 * block, the tapped word itself when there is none. The readings, the other
 * forms and the inner words are those of `LookupTappedWordEntity`.
 */
export class LookupFoundWordEntity {
    constructor(
        readonly language: LookupWordLanguageEnum,
        readonly surface: string,
        readonly reading: string,
        readonly readingPerChar: readonly string[],
        readonly runs: readonly ReadingAidFuriganaRunEntity[],
        readonly compound: string,
        readonly compoundSpan: LookupTextSpanEntity,
        readonly words: readonly LookupBookWordEntity[],
        readonly tappedIndex: number,
        readonly standardForms: readonly string[],
        readonly interchangeForms: readonly string[],
        readonly innerWords: readonly LookupInnerWordEntity[],
    ) {}

    /** Where the tapped word is in the text of its block. */
    get span(): LookupTextSpanEntity {
        return this.words[this.tappedIndex].span;
    }
}
