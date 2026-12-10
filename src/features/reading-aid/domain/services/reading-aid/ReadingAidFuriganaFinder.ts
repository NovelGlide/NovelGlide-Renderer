import type { ReadingAidFuriganaAligner } from './ReadingAidFuriganaAligner';
import type { ReadingAidKuromojiTokenEntity } from '../../entities/ReadingAidKuromojiTokenEntity';
import type { ReadingAidDictionaryRepository } from '../../repositories/ReadingAidDictionaryRepository';
import { ReadingAidReadingEntity } from '../../entities/ReadingAidReadingEntity';
import { READING_AID_HAN_PATTERN } from '../../entities/ReadingAidScriptPattern';
import { ReadingAidReadingGroupEntity } from '../../entities/ReadingAidReadingGroupEntity';

/**
 * The furigana of Japanese text, from the kuromoji IPADIC dictionary the
 * dictionary repository loads. The table is the tokenizer built from it,
 * which the repository keeps once loaded.
 *
 * One group per kanji-bearing word that has a reading, in text order: its
 * `readings` are one per kanji run (the whole word's when it does not split),
 * its `wholeReading` the reading of the whole word.
 */
export class ReadingAidFuriganaFinder {
    constructor(
        private readonly _readingAidDictionaryRepository: ReadingAidDictionaryRepository,
        private readonly _readingAidFuriganaAligner: ReadingAidFuriganaAligner,
    ) {}

    /** Builds the tokenizer; rejects when the dictionary cannot be read. */
    loadTableAsync(): Promise<void> {
        return this._readingAidDictionaryRepository.loadJapaneseTokenizerAsync();
    }

    /** The morphemes of [text]; none before the table was loaded. */
    tokenize(text: string): ReadingAidKuromojiTokenEntity[] {
        return this._readingAidDictionaryRepository.tokenizeJapanese(text);
    }

    /** The groups of [text], offsets counted from its start; none before the table was loaded. */
    findReadingGroups(text: string): ReadingAidReadingGroupEntity[] {
        const groups: ReadingAidReadingGroupEntity[] = [];
        let offset = 0;
        for (const token of this.tokenize(text)) {
            const surface = token.surfaceForm;
            const start = text.indexOf(surface, offset);
            if (start >= 0) {
                // Only kanji-bearing words that carry a reading get a group.
                if (READING_AID_HAN_PATTERN.test(surface) && token.reading) {
                    groups.push(this._buildGroup(start, surface, token.reading));
                }
                offset = start + surface.length;
            }
        }
        return groups;
    }

    private _buildGroup(
        start: number,
        surface: string,
        katakana: string,
    ): ReadingAidReadingGroupEntity {
        const reading = this._readingAidFuriganaAligner.convertKatakanaToHiragana(katakana);
        const wholeReading = new ReadingAidReadingEntity(start, surface.length, reading);
        const readings: ReadingAidReadingEntity[] = [];
        let runStart = start;
        for (const run of this._readingAidFuriganaAligner.alignFuriganaRuns(surface, reading)) {
            if (run.reading) {
                readings.push(new ReadingAidReadingEntity(runStart, run.text.length, run.reading));
            }
            runStart += run.text.length;
        }
        return new ReadingAidReadingGroupEntity(readings, wholeReading);
    }
}
