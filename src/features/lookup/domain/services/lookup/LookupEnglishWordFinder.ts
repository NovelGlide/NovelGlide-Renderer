import { LookupBookWordEntity } from '../../entities/LookupBookWordEntity';
import { LookupFoundWordEntity } from '../../entities/LookupFoundWordEntity';
import { LookupTextSpanEntity } from '../../entities/LookupTextSpanEntity';
import { LookupWordLanguageEnum } from '../../entities/LookupWordLanguageEnum';

/** A letter of the Latin script: a tap on one looks an English word up, in any book. */
const LATIN_LETTER_PATTERN = /\p{Script=Latin}/u;

/** Apostrophes a book may print, all read as the plain `'`. */
const APOSTROPHE_PATTERN = /[\u2018\u2019\u02BC\uFF07]/g;

/** What a word may start and end with: everything else at either end is punctuation. */
const WORD_EDGE_PATTERN = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;

/** The possessive ending, after the apostrophes are made plain. */
const POSSESSIVE_PATTERN = /'s$/i;

/** Hyphens that join the parts of one word (`well-known`). */
const HYPHENS: ReadonlySet<string> = new Set(['-', '\u2010', '\u2011']);

/**
 * Words whose `'s` is `is`, `has` or `us`, not a possessive: they are looked
 * up whole, as `don't` and `I'm` are.
 */
const S_CONTRACTIONS: ReadonlySet<string> = new Set([
    'he\'s', 'here\'s', 'how\'s', 'it\'s', 'let\'s', 'she\'s', 'that\'s', 'there\'s',
    'what\'s', 'when\'s', 'where\'s', 'who\'s', 'why\'s',
]);

/** Words of the sentence on each side of the tapped one sent for phrases. */
const CONTEXT_WORD_COUNT = 4;

/**
 * Finds the English word a tap falls in, with the browser's own word and
 * sentence breaking (`Intl.Segmenter`), so no data ships for it. The host
 * does the rest: case, inflections and phrases are the dictionary's.
 */
export class LookupEnglishWordFinder {
    private readonly _wordSegmenter = new Intl.Segmenter('en', { granularity: 'word' });

    private readonly _sentenceSegmenter = new Intl.Segmenter('en', { granularity: 'sentence' });

    /** Whether a tap on [char] looks an English word up. */
    isWordCharacter(char: string): boolean {
        return LATIN_LETTER_PATTERN.test(char);
    }

    /**
     * The word the character at [offset] of [text] falls in, with the words
     * around it in its sentence, up to four on each side; null when that
     * character is in no word or the word has no Latin letter.
     */
    findWordAt(text: string, offset: number): LookupFoundWordEntity | null {
        const sentence = this._sentenceSegmenter.segment(text).containing(offset);
        if (!sentence) {
            return null;
        }
        const segments = Array.from(this._wordSegmenter.segment(sentence.segment));
        const local = offset - sentence.index;
        // The segments run in order and cover the sentence, so the first that
        // ends after the tap holds it.
        const tappedIndex = segments.findIndex((s) => local < s.index + s.segment.length);
        const tapped = segments[tappedIndex];
        if (!tapped.isWordLike || !LATIN_LETTER_PATTERN.test(tapped.segment)) {
            return null;
        }
        const words = segments.filter((s) => s.isWordLike);
        const wordIndex = words.indexOf(tapped);
        const before = this._dropPunctuationOnlyWords(
            words.slice(Math.max(0, wordIndex - CONTEXT_WORD_COUNT), wordIndex),
        );
        const after = this._dropPunctuationOnlyWords(
            words.slice(wordIndex + 1, wordIndex + 1 + CONTEXT_WORD_COUNT),
        );
        const compound = this._listCompoundSegments(segments, tappedIndex);
        return new LookupFoundWordEntity(
            LookupWordLanguageEnum.En,
            // A Latin letter is never trimmed, so the surface is never empty.
            this.normalizeWord(tapped.segment),
            '',
            [],
            [],
            this._readCompound(compound),
            this._buildSpan(sentence.index, compound),
            [...before, tapped, ...after].map((s) => new LookupBookWordEntity(
                this.normalizeWord(s.segment),
                [],
                this._buildSpan(sentence.index, [s]),
            )),
            before.length,
            [],
            [],
            [],
        );
    }

    /**
     * [word] as it is looked up: plain apostrophes, no punctuation at either
     * end, and no possessive `'s` (`Alice's` → `Alice`), but a contraction
     * kept whole (`it's`, `don't`). Case is kept: the host looks the word up
     * as written first.
     */
    normalizeWord(word: string): string {
        const plain = word.replace(APOSTROPHE_PATTERN, '\'').replace(WORD_EDGE_PATTERN, '');
        if (S_CONTRACTIONS.has(plain.toLowerCase())) {
            return plain;
        }
        return plain.replace(POSSESSIVE_PATTERN, '');
    }

    /** The [words] that are more than punctuation. */
    private _dropPunctuationOnlyWords(words: readonly Intl.SegmentData[]): Intl.SegmentData[] {
        return words.filter((w) => this.normalizeWord(w.segment) !== '');
    }

    /** Where the run of [segments] is in the text whose sentence starts at [sentenceStart]. */
    private _buildSpan(
        sentenceStart: number,
        segments: readonly Intl.SegmentData[],
    ): LookupTextSpanEntity {
        const length = segments.reduce((sum, s) => sum + s.segment.length, 0);
        return new LookupTextSpanEntity(sentenceStart + segments[0].index, length);
    }

    /**
     * The segments of the hyphenated word the one at [tappedIndex] is part
     * of: the run of words joined by single hyphens, with no space between.
     * The tapped segment alone when it stands alone.
     */
    private _listCompoundSegments(
        segments: readonly Intl.SegmentData[],
        tappedIndex: number,
    ): readonly Intl.SegmentData[] {
        let first = tappedIndex;
        while (this._isJoinedAt(segments, first - 2, first - 1)) {
            first -= 2;
        }
        let last = tappedIndex;
        while (this._isJoinedAt(segments, last + 2, last + 1)) {
            last += 2;
        }
        return segments.slice(first, last + 1);
    }

    /** The hyphenated word [segments] spell; `''` for a word that stands alone. */
    private _readCompound(segments: readonly Intl.SegmentData[]): string {
        if (segments.length === 1) {
            return '';
        }
        const joined = segments.map((s) => s.segment).join('');
        return this.normalizeWord(joined).replace(/[\u2010\u2011]/g, '-');
    }

    /**
     * Whether segment [wordIndex] is a word joined to its neighbour by the
     * hyphen at [hyphenIndex].
     */
    private _isJoinedAt(
        segments: readonly Intl.SegmentData[],
        wordIndex: number,
        hyphenIndex: number,
    ): boolean {
        return wordIndex >= 0
            && wordIndex < segments.length
            && segments[wordIndex].isWordLike === true
            && HYPHENS.has(segments[hyphenIndex].segment);
    }
}
