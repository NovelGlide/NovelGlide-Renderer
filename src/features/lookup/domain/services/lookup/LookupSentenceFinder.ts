import { LookupSentenceEntity } from '../../entities/LookupSentenceEntity';
import type { LookupTextSpanEntity } from '../../entities/LookupTextSpanEntity';

/** A run of white space, which a book's source may break a line with. */
const SPACES_PATTERN = /\s+/g;

/**
 * Finds the sentence around a word, with the browser's own sentence breaking
 * (`Intl.Segmenter`).
 */
export class LookupSentenceFinder {
    // The rules for where a sentence ends are the same in every language here.
    private readonly _segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });

    /** The sentence of [text] the [word] starts in; null when the word is not in [text]. */
    findSentenceAround(text: string, word: LookupTextSpanEntity): LookupSentenceEntity | null {
        const sentence = this._segmenter.segment(text).containing(word.start);
        if (!sentence) {
            return null;
        }
        const start = word.start - sentence.index;
        const before = this._joinLines(sentence.segment.slice(0, start)).trimStart();
        const wordText = this._joinLines(sentence.segment.slice(start, start + word.length));
        const after = this._joinLines(sentence.segment.slice(start + word.length)).trimEnd();
        return new LookupSentenceEntity(before + wordText + after, before.length, wordText.length);
    }

    private _joinLines(text: string): string {
        return text.replace(SPACES_PATTERN, ' ');
    }
}
