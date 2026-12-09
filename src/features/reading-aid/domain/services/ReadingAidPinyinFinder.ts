import { ReadingAidPinyinConverter } from './ReadingAidPinyinConverter';
import { ReadingAidPinyinToneReader } from './ReadingAidPinyinToneReader';
import { ReadingAidZhReadingDataSource } from '../../data/data_sources/ReadingAidZhReadingDataSource';

/**
 * The readings of Chinese text in 大陸 漢語拼音, from the CC-CEDICT table
 * (`dict/zhuyin_reading_map.txt`), drawn above the character.
 */
export class ReadingAidPinyinFinder extends ReadingAidZhReadingDataSource {
    private readonly _pinyinConverter = new ReadingAidPinyinConverter();

    constructor() {
        super('dict/zhuyin_reading_map.txt', new ReadingAidPinyinToneReader());
    }

    /** The table stores the tone as a digit (`hang2`); readers see a tone mark (`háng`). */
    protected _convertToDisplay(syllable: string): string {
        return this._pinyinConverter.convertToToneMarkedPinyin(syllable);
    }
}
