import type { ReadingAidFuriganaRunEntity } from '../../../reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import type { LookupRectDto } from './LookupRectDto';

/**
 * `onWordTapped {surface, cfi, lang, reading, readingPerChar, runs, rect}`: the
 * word a tap fell in. [surface] is the word to look up, [cfi] its position,
 * [lang] the language it is looked up in, [reading] its whole-word reading,
 * [readingPerChar] the reading of each of its characters, [runs] the surface
 * paired with its own reading, and [rect] where it is on the screen. Only
 * repackagings of the word the reader sees in the popover head.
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
    ) {}
}
