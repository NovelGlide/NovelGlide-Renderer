import type { ReadingAidDictionaryRepository } from '../../repositories/ReadingAidDictionaryRepository';
import { ReadingAidZhReadingFinder } from './ReadingAidZhReadingFinder';
import { ReadingAidZhuyinToneReader } from './ReadingAidZhuyinToneReader';

/**
 * The readings of Chinese text in 台灣 注音, from the 教育部 table
 * (`dict/taiwan_reading_map.txt`), drawn to the right of the character.
 */
export class ReadingAidZhuyinFinder extends ReadingAidZhReadingFinder {
    constructor(dictionaryRepository: ReadingAidDictionaryRepository) {
        super(dictionaryRepository, 'dict/taiwan_reading_map.txt', new ReadingAidZhuyinToneReader());
    }

    /** 注音 is stored display-ready (the leading-˙ 輕聲 included): shown as it is. */
    protected _convertToDisplay(syllable: string): string {
        return syllable;
    }
}
