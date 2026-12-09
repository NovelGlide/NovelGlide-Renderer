import type { ReadingAidReadingFinder } from './ReadingAidReadingFinder';
import { ReadingAidFuriganaAligner } from './ReadingAidFuriganaAligner';
import type { ReadingAidKuromojiTokenEntity } from '../../entities/ReadingAidKuromojiTokenEntity';
import type { ReadingAidDictionaryRepository } from '../../repositories/ReadingAidDictionaryRepository';
import type { ReadingAidTokenizerRepository } from '../../repositories/ReadingAidTokenizerRepository';
import { ReadingAidReadingEntity } from '../../entities/ReadingAidReadingEntity';
import { READING_AID_HAN_PATTERN } from '../../entities/ReadingAidScriptPattern';
import { ReadingAidReadingGroupEntity } from '../../entities/ReadingAidReadingGroupEntity';

/**
 * The furigana of Japanese text, from the kuromoji IPADIC dictionary the
 * dictionary repository loads. The table is the tokenizer built from it.
 *
 * One group per kanji-bearing word that has a reading, in text order: its
 * `readings` are one per kanji run (the whole word's when it does not split),
 * its `wholeReading` the reading of the whole word.
 */
export class ReadingAidFuriganaFinder
implements ReadingAidReadingFinder<ReadingAidTokenizerRepository> {
    private readonly _aligner = new ReadingAidFuriganaAligner();
    private readonly _dictionaryRepository: ReadingAidDictionaryRepository;
    private _tokenizer: ReadingAidTokenizerRepository | null = null;

    constructor(dictionaryRepository: ReadingAidDictionaryRepository) {
        this._dictionaryRepository = dictionaryRepository;
    }

    loadTableAsync(): Promise<ReadingAidTokenizerRepository> {
        return this._dictionaryRepository.loadJapaneseTokenizerAsync();
    }

    receiveTable(table: ReadingAidTokenizerRepository): void {
        this._tokenizer = table;
    }

    /** The morphemes of [text]; none before a table was received. */
    tokenize(text: string): ReadingAidKuromojiTokenEntity[] {
        return this._tokenizer?.tokenize(text) ?? [];
    }

    /** The groups of [text]; none before a table was received. */
    findReadingGroups(text: string): ReadingAidReadingGroupEntity[] {
        const groups: ReadingAidReadingGroupEntity[] = [];
        let offset = 0;
        for (const token of this.tokenize(text)) {
            const surface = token.surfaceForm;
            const start = text.indexOf(surface, offset);
            if (start >= 0) {
                // Only kanji-bearing words that carry a reading get a group.
                if (READING_AID_HAN_PATTERN.test(surface) && token.reading) {
                    groups.push(this._makeGroup(start, surface, token.reading));
                }
                offset = start + surface.length;
            }
        }
        return groups;
    }

    private _makeGroup(
        start: number,
        surface: string,
        katakana: string,
    ): ReadingAidReadingGroupEntity {
        const reading = this._aligner.convertKatakanaToHiragana(katakana);
        const wholeReading = new ReadingAidReadingEntity(start, surface.length, reading);
        const readings: ReadingAidReadingEntity[] = [];
        let runStart = start;
        for (const run of this._aligner.alignFuriganaRuns(surface, reading)) {
            if (run.reading) {
                readings.push(new ReadingAidReadingEntity(runStart, run.text.length, run.reading));
            }
            runStart += run.text.length;
        }
        return new ReadingAidReadingGroupEntity(readings, wholeReading);
    }
}
