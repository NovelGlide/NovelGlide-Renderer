import type { ReadingAidToneEnum } from '../../entities/ReadingAidToneEnum';

/**
 * Reads the tone of a STORED syllable and gives the forms 一/不 sandhi swaps
 * in, in one notation: the two tables write tone differently.
 */
export interface ReadingAidToneReader {
    /** Citation tone of one stored syllable; `Neutral` when empty or unparseable. */
    readTone(syllable: string): ReadingAidToneEnum;

    /** Whether a syllable is 不's base reading, the only form the sandhi rewrites. */
    isBuBase(syllable: string): boolean;

    /** 不's second-tone syllable. */
    spellBuSecondTone(): string;

    /** Whether a syllable is 一's base reading, the only form the sandhi rewrites. */
    isYiBase(syllable: string): boolean;

    /** 一's second-tone syllable. */
    spellYiSecondTone(): string;

    /** 一's fourth-tone syllable. */
    spellYiFourthTone(): string;
}
