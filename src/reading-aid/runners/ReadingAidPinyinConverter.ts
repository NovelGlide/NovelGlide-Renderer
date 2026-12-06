// Marked vowel per tone: [tone1 (macron), tone2, tone3, tone4]. Neutral has none.
const MARKED_VOWEL: Record<string, [string, string, string, string]> = {
    a: ['ā', 'á', 'ǎ', 'à'],
    e: ['ē', 'é', 'ě', 'è'],
    i: ['ī', 'í', 'ǐ', 'ì'],
    o: ['ō', 'ó', 'ǒ', 'ò'],
    u: ['ū', 'ú', 'ǔ', 'ù'],
    ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
};

const VOWELS = 'aeiouü';

/**
 * Numbered Hanyu-Pinyin → tone-marked (symbol) Hanyu-Pinyin.
 *
 * The Chinese reading map (`ReadingAidZhWordMatcher`) stores readings in CC-CEDICT's
 * numbered form (`hang2`, `de5`) — canonicalised to lowercase, ü (never `u:`/`v`),
 * neutral tone `5`. The pinyin display mode wants the conventional diacritic form
 * (`háng`, `de`), so this places the tone mark on the correct vowel:
 *   • an `a` or `e` always takes the mark (they never co-occur in a syllable),
 *   • else the `o` in `ou`,
 *   • else the last vowel (handles `ui` → ì, `iu` → ù).
 * Neutral tone (`5`/`0`/absent) carries no mark. The FIRST tone IS marked here
 * (macron `ā`), matching standard pinyin.
 *
 * Returns the input unchanged when it cannot be parsed, so an unexpected
 * syllable never blanks out the reading.
 */
export class ReadingAidPinyinConverter {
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

    convertToToneMarkedPinyin(syllable: string): string {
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
        const marks = MARKED_VOWEL[base[idx]];
        if (!marks) {
            return syllable;
        }

        return base.slice(0, idx) + marks[Number(tone) - 1] + base.slice(idx + 1);
    }
}
