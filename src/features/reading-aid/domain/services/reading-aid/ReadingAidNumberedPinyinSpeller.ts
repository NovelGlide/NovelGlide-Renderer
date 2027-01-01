import { ReadingAidZhuyinSyllableEntity } from '../../entities/ReadingAidZhuyinSyllableEntity';

const INITIALS: ReadonlyMap<string, string> = new Map([
    ['ㄅ', 'b'], ['ㄆ', 'p'], ['ㄇ', 'm'], ['ㄈ', 'f'],
    ['ㄉ', 'd'], ['ㄊ', 't'], ['ㄋ', 'n'], ['ㄌ', 'l'],
    ['ㄍ', 'g'], ['ㄎ', 'k'], ['ㄏ', 'h'],
    ['ㄐ', 'j'], ['ㄑ', 'q'], ['ㄒ', 'x'],
    ['ㄓ', 'zh'], ['ㄔ', 'ch'], ['ㄕ', 'sh'], ['ㄖ', 'r'],
    ['ㄗ', 'z'], ['ㄘ', 'c'], ['ㄙ', 's'],
]);

/** Each final as it is spelled after an initial. */
const FINALS: ReadonlyMap<string, string> = new Map([
    ['ㄚ', 'a'], ['ㄛ', 'o'], ['ㄜ', 'e'], ['ㄞ', 'ai'], ['ㄟ', 'ei'], ['ㄠ', 'ao'], ['ㄡ', 'ou'],
    ['ㄢ', 'an'], ['ㄣ', 'en'], ['ㄤ', 'ang'], ['ㄥ', 'eng'], ['ㄦ', 'er'], ['ㄧ', 'i'],
    ['ㄧㄚ', 'ia'], ['ㄧㄛ', 'io'], ['ㄧㄝ', 'ie'], ['ㄧㄠ', 'iao'], ['ㄧㄡ', 'iu'], ['ㄧㄢ', 'ian'],
    ['ㄧㄣ', 'in'], ['ㄧㄤ', 'iang'], ['ㄧㄥ', 'ing'], ['ㄨ', 'u'], ['ㄨㄚ', 'ua'], ['ㄨㄛ', 'uo'],
    ['ㄨㄞ', 'uai'], ['ㄨㄟ', 'ui'], ['ㄨㄢ', 'uan'], ['ㄨㄣ', 'un'], ['ㄨㄤ', 'uang'], ['ㄨㄥ', 'ong'],
    ['ㄩ', 'ü'], ['ㄩㄝ', 'üe'], ['ㄩㄢ', 'üan'], ['ㄩㄣ', 'ün'], ['ㄩㄥ', 'iong'],
]);

/** Each final as it is spelled when it is a syllable by itself. */
const LONE_FINALS: ReadonlyMap<string, string> = new Map([
    ['ㄚ', 'a'], ['ㄛ', 'o'], ['ㄜ', 'e'], ['ㄞ', 'ai'], ['ㄟ', 'ei'], ['ㄠ', 'ao'], ['ㄡ', 'ou'],
    ['ㄢ', 'an'], ['ㄣ', 'en'], ['ㄤ', 'ang'], ['ㄥ', 'eng'], ['ㄦ', 'er'], ['ㄧ', 'yi'],
    ['ㄧㄚ', 'ya'], ['ㄧㄛ', 'yo'], ['ㄧㄝ', 'ye'], ['ㄧㄠ', 'yao'], ['ㄧㄡ', 'you'], ['ㄧㄢ', 'yan'],
    ['ㄧㄣ', 'yin'], ['ㄧㄤ', 'yang'], ['ㄧㄥ', 'ying'], ['ㄨ', 'wu'], ['ㄨㄚ', 'wa'], ['ㄨㄛ', 'wo'],
    ['ㄨㄞ', 'wai'], ['ㄨㄟ', 'wei'], ['ㄨㄢ', 'wan'], ['ㄨㄣ', 'wen'], ['ㄨㄤ', 'wang'],
    ['ㄨㄥ', 'weng'], ['ㄩ', 'yu'], ['ㄩㄝ', 'yue'], ['ㄩㄢ', 'yuan'], ['ㄩㄣ', 'yun'],
    ['ㄩㄥ', 'yong'],
]);

/** The initials that are syllables by themselves, which pinyin spells with an `i`. */
const SYLLABIC_INITIALS = 'ㄓㄔㄕㄖㄗㄘㄙ';

/** The initials after which pinyin writes ü as `u`; only ㄋ and ㄌ keep its dots. */
const DOTLESS_INITIALS = 'ㄐㄑㄒ';
const DOTTED_INITIALS = 'ㄋㄌ';

const TONE_DIGIT_BY_MARK: ReadonlyMap<string, string> = new Map([
    ['', '1'], ['ˊ', '2'], ['ˇ', '3'], ['ˋ', '4'], ['˙', '5'],
]);

const ZHUYIN_SYLLABLE = /^˙?[ㄅ-ㄩ]{1,3}[ˊˇˋ˙]?$/u;

/** The combining marks a tone-marked syllable decomposes to: macron, acute, caron, grave. */
const PINYIN_TONE_MARKS = ['\u0304', '\u0301', '\u030c', '\u0300'];

/** At most six letters, which no syllable passes (`zhuang`). */
const PINYIN_SYLLABLE = /^(?=.{1,6}$)(?:[bpmfdtnlgkhjqxrzcsyw]|[zcs]h)?[aeiouü]{1,3}(?:ng?|r)?$/;

/**
 * Spells one syllable of Chinese as Hanyu Pinyin with its tone as a digit,
 * neutral as 5 (`zhang3`, `lü4`, `de5`): what a voice is told a reading in. It
 * takes the 注音 the 台灣 table stores and a book prints, and the tone-marked
 * pinyin a book may print instead.
 */
export class ReadingAidNumberedPinyinSpeller {
    /**
     * [syllable] in numbered pinyin; null when it is no syllable, as a
     * translation or an emphasis mark printed in a reading's place is not.
     * Pinyin without a tone mark counts as none: it can't be told from a word.
     */
    spell(syllable: string): string | null {
        return ZHUYIN_SYLLABLE.test(syllable)
            ? this._spellZhuyin(syllable)
            : this._spellMarkedPinyin(syllable);
    }

    private _spellZhuyin(syllable: string): string | null {
        const { base, tone } = ReadingAidZhuyinSyllableEntity.fromReading(syllable);
        const initial = INITIALS.has(base[0]) ? base[0] : '';
        const spelling = this._spellSymbols(initial, base.slice(initial.length));
        return spelling === null ? null : `${spelling}${TONE_DIGIT_BY_MARK.get(tone)}`;
    }

    private _spellSymbols(initial: string, final: string): string | null {
        const spelledInitial = INITIALS.get(initial) ?? '';
        if (final === '') {
            return SYLLABIC_INITIALS.includes(initial) ? `${spelledInitial}i` : null;
        }
        const spelledFinal = (initial === '' ? LONE_FINALS : FINALS).get(final);
        if (spelledFinal === undefined) {
            return null;
        }
        if (initial === '' || !spelledFinal.startsWith('ü') || DOTTED_INITIALS.includes(initial)) {
            return `${spelledInitial}${spelledFinal}`;
        }
        return DOTLESS_INITIALS.includes(initial)
            ? `${spelledInitial}u${spelledFinal.slice(1)}`
            : null;
    }

    private _spellMarkedPinyin(syllable: string): string | null {
        const letters = Array.from(syllable.toLowerCase().normalize('NFD'));
        const tones = letters
            .map((letter) => PINYIN_TONE_MARKS.indexOf(letter) + 1)
            .filter((tone) => tone > 0);
        const base = letters
            .filter((letter) => !PINYIN_TONE_MARKS.includes(letter))
            .join('')
            .normalize('NFC');
        return tones.length === 1 && PINYIN_SYLLABLE.test(base) ? `${base}${tones[0]}` : null;
    }
}
