import type { ReadingAidToneReader } from './ReadingAidToneReader';
import { ReadingAidToneEnum } from '../../entities/ReadingAidToneEnum';

/**
 * Tone sandhi primitives over STORED (pre-display) CC-CEDICT syllables, where
 * the tone is a trailing digit (`hao3`) and 輕聲 is digit-less or `5`.
 */
export class ReadingAidPinyinToneReader implements ReadingAidToneReader {
    /** Trailing digit 1–4 → that tone; `5` / `0` / no digit / empty → neutral. */
    readTone(syllable: string): ReadingAidToneEnum {
        const digit = syllable.match(/([0-5])$/);
        if (digit === null) {
            return ReadingAidToneEnum.Neutral;
        }
        const tone = Number(digit[1]);
        return tone <= 4 ? (tone as ReadingAidToneEnum) : ReadingAidToneEnum.Neutral;
    }

    isBuBase(syllable: string): boolean {
        return syllable === 'bu4';
    }

    spellBuSecondTone(): string {
        return 'bu2';
    }

    isYiBase(syllable: string): boolean {
        return syllable === 'yi1';
    }

    spellYiSecondTone(): string {
        return 'yi2';
    }

    spellYiFourthTone(): string {
        return 'yi4';
    }
}
