import { ReadingAidToneEnum } from '../../entities/ReadingAidToneEnum';

// Marked vowel per tone: tone1 (macron), tone2, tone3, tone4, one UTF-16 unit
// each. Neutral has none.
const MARKED_VOWELS = new Map([
    ['a', 'āáǎà'],
    ['e', 'ēéěè'],
    ['i', 'īíǐì'],
    ['o', 'ōóǒò'],
    ['u', 'ūúǔù'],
    ['ü', 'ǖǘǚǜ'],
]);

const VOWELS = 'aeiouü';

/**
 * The syllables of the CC-CEDICT table (`dict/zhuyin_reading_map.txt`) as the
 * pinyin Finder reads them: tone sandhi primitives over STORED (pre-display)
 * syllables, where the tone is a trailing digit (`hao3`) and 輕聲 is
 * digit-less or `5`, and the tone-marked form a stored syllable is drawn in.
 */
export class ReadingAidPinyinToneReader {
    /** Trailing digit 1–4 → that tone; `5` / `0` / no digit / empty → neutral. */
    readTone(syllable: string): ReadingAidToneEnum {
        const digit = syllable.match(/([0-5])$/);
        if (digit === null) {
            return ReadingAidToneEnum.Neutral;
        }
        const tone = Number(digit[1]);
        return tone <= 4 ? (tone as ReadingAidToneEnum) : ReadingAidToneEnum.Neutral;
    }

    /** Whether a syllable is 不's base reading, the only form the sandhi rewrites. */
    isBuBase(syllable: string): boolean {
        return syllable === 'bu4';
    }

    /** 不's second-tone syllable. */
    spellBuSecondTone(): string {
        return 'bu2';
    }

    /** Whether a syllable is 一's base reading, the only form the sandhi rewrites. */
    isYiBase(syllable: string): boolean {
        return syllable === 'yi1';
    }

    /** 一's second-tone syllable. */
    spellYiSecondTone(): string {
        return 'yi2';
    }

    /** 一's fourth-tone syllable. */
    spellYiFourthTone(): string {
        return 'yi4';
    }

    /**
     * Numbered Hanyu-Pinyin → tone-marked (symbol) Hanyu-Pinyin.
     *
     * The Chinese reading map stores readings in CC-CEDICT's numbered form
     * (`hang2`, `de5`) — canonicalised to lowercase, ü (never `u:`/`v`),
     * neutral tone `5`. The pinyin display mode wants the conventional
     * diacritic form (`háng`, `de`), so this places the tone mark on the
     * correct vowel:
     *   • an `a` or `e` always takes the mark (they never co-occur in a syllable),
     *   • else the `o` in `ou`,
     *   • else the last vowel (handles `ui` → ì, `iu` → ù).
     * Neutral tone (`5`/`0`/absent) carries no mark. The FIRST tone IS marked
     * here (macron `ā`), matching standard pinyin.
     *
     * Returns the input unchanged when it cannot be parsed, so an unexpected
     * syllable never blanks out the reading.
     */
    convertToDisplay(syllable: string): string {
        // Normalise to the canonical base + tone digit (mirror the map's canon form).
        const normalised = syllable.toLowerCase().replace(/u:/g, 'ü').replace(/v/g, 'ü');
        const parsed = normalised.match(/^([a-zü]+)([0-5]?)$/);
        if (!parsed) {
            return syllable;
        }

        const base = parsed[1];
        const tone = parsed[2];

        // Neutral (5 / 0 / absent) — no diacritic.
        if (tone === '' || tone === '0' || tone === '5') {
            return base;
        }

        const idx = this._findToneMarkIndex(base);
        const marks = MARKED_VOWELS.get(base[idx]);
        if (!marks) {
            return syllable;
        }

        return base.slice(0, idx) + marks.charAt(Number(tone) - 1) + base.slice(idx + 1);
    }

    // Index of the vowel that carries the tone mark, per the placement rules.
    private _findToneMarkIndex(base: string): number {
        if (base.includes('a')) {
            return base.indexOf('a');
        }
        if (base.includes('e')) {
            return base.indexOf('e');
        }
        const ou = base.indexOf('ou');
        if (ou >= 0) {
            return ou;
        }

        // The last vowel; -1 when there is none.
        return Math.max(...Array.from(VOWELS, (vowel) => base.lastIndexOf(vowel)));
    }
}
