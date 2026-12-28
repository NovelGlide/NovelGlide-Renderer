import type { LookupEnglishWordEntity } from './LookupEnglishWordEntity';
import type { LookupTappedWordEntity } from './LookupTappedWordEntity';
import type { LookupTextSpanEntity } from './LookupTextSpanEntity';

/**
 * The word found under a tap: what the host is told of it ([tappedWord]), and
 * its [span] in the text of its block, where the tapped text node starts at
 * [nodeStart]. [englishWord] is null for a Chinese or Japanese word.
 */
export class LookupFoundWordEntity {
    constructor(
        readonly tappedWord: LookupTappedWordEntity,
        readonly span: LookupTextSpanEntity,
        readonly nodeStart: number,
        readonly englishWord: LookupEnglishWordEntity | null,
    ) {}
}
