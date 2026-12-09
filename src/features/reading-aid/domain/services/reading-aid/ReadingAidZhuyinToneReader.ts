import type { ReadingAidToneReader } from './ReadingAidToneReader';
import { ReadingAidToneEnum } from '../../entities/ReadingAidToneEnum';
import { ReadingAidZhuyinSplitter } from './ReadingAidZhuyinSplitter';

/**
 * Tone sandhi primitives over STORED 教育部 注音 syllables, which leave tone 1
 * bare and mark 輕聲 with a LEADING ˙.
 */
export class ReadingAidZhuyinToneReader implements ReadingAidToneReader {
    private readonly _splitter = new ReadingAidZhuyinSplitter();

    /**
     * Trailing ˊ / ˇ / ˋ → 2 / 3 / 4; bare → 1; leading ˙ → neutral.
     * Empty or unparseable → neutral (the conservative "no sandhi" signal).
     */
    readTone(syllable: string): ReadingAidToneEnum {
        if (syllable === '') {
            return ReadingAidToneEnum.Neutral;
        }
        switch (this._splitter.splitZhuyin(syllable).tone) {
        case '':
            return ReadingAidToneEnum.First;
        case 'ˊ':
            return ReadingAidToneEnum.Second;
        case 'ˇ':
            return ReadingAidToneEnum.Third;
        case 'ˋ':
            return ReadingAidToneEnum.Fourth;
        default:
            // '˙' 輕聲 (教育部 leading-˙; splitZhuyin also maps a trailing ˙ here).
            return ReadingAidToneEnum.Neutral;
        }
    }

    isBuBase(syllable: string): boolean {
        return syllable === 'ㄅㄨˋ';
    }

    spellBuSecondTone(): string {
        return 'ㄅㄨˊ';
    }

    isYiBase(syllable: string): boolean {
        return syllable === 'ㄧ';
    }

    spellYiSecondTone(): string {
        return 'ㄧˊ';
    }

    spellYiFourthTone(): string {
        return 'ㄧˋ';
    }
}
