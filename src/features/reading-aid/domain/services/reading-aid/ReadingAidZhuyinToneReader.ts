import { ReadingAidToneEnum } from '../../entities/ReadingAidToneEnum';
import { ReadingAidZhuyinSyllableEntity } from '../../entities/ReadingAidZhuyinSyllableEntity';

/**
 * The syllables of the 教育部 table (`dict/taiwan_reading_map.txt`) as the
 * zhuyin Finder reads them: tone sandhi primitives over STORED 注音
 * syllables, which leave tone 1 bare and mark 輕聲 with a LEADING ˙, and the
 * form a stored syllable is drawn in.
 */
export class ReadingAidZhuyinToneReader {
    /**
     * Trailing ˊ / ˇ / ˋ → 2 / 3 / 4; bare → 1; leading ˙ → neutral.
     * Empty or unparseable → neutral (the conservative "no sandhi" signal).
     */
    readTone(syllable: string): ReadingAidToneEnum {
        if (syllable === '') {
            return ReadingAidToneEnum.Neutral;
        }
        switch (ReadingAidZhuyinSyllableEntity.fromReading(syllable).tone) {
        case '':
            return ReadingAidToneEnum.First;
        case 'ˊ':
            return ReadingAidToneEnum.Second;
        case 'ˇ':
            return ReadingAidToneEnum.Third;
        case 'ˋ':
            return ReadingAidToneEnum.Fourth;
        default:
            // '˙' 輕聲 (教育部 leading-˙; fromReading also maps a trailing ˙ here).
            return ReadingAidToneEnum.Neutral;
        }
    }

    /** Whether a syllable is 不's base reading, the only form the sandhi rewrites. */
    isBuBase(syllable: string): boolean {
        return syllable === 'ㄅㄨˋ';
    }

    /** 不's second-tone syllable. */
    spellBuSecondTone(): string {
        return 'ㄅㄨˊ';
    }

    /** Whether a syllable is 一's base reading, the only form the sandhi rewrites. */
    isYiBase(syllable: string): boolean {
        return syllable === 'ㄧ';
    }

    /** 一's second-tone syllable. */
    spellYiSecondTone(): string {
        return 'ㄧˊ';
    }

    /** 一's fourth-tone syllable. */
    spellYiFourthTone(): string {
        return 'ㄧˋ';
    }

    /** 注音 is stored display-ready (the leading-˙ 輕聲 included): shown as it is. */
    convertToDisplay(syllable: string): string {
        return syllable;
    }
}
