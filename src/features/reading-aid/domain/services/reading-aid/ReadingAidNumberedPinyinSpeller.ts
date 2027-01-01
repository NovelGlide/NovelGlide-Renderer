import { ReadingAidZhuyinSyllableEntity } from '../../entities/ReadingAidZhuyinSyllableEntity';

const INITIALS: ReadonlyMap<string, string> = new Map([
    ['ㄅ', 'b'], ['ㄆ', 'p'], ['ㄇ', 'm'], ['ㄈ', 'f'],
    ['ㄉ', 'd'], ['ㄊ', 't'], ['ㄋ', 'n'], ['ㄌ', 'l'],
    ['ㄍ', 'g'], ['ㄎ', 'k'], ['ㄏ', 'h'],
    ['ㄐ', 'j'], ['ㄑ', 'q'], ['ㄒ', 'x'],
    ['ㄓ', 'zh'], ['ㄔ', 'ch'], ['ㄕ', 'sh'], ['ㄖ', 'r'],
    ['ㄗ', 'z'], ['ㄘ', 'c'], ['ㄙ', 's'],
]);

/** Each final: as it is spelled after an initial, then as a syllable by itself. */
const FINALS: ReadonlyMap<string, readonly [string, string]> = new Map([
    ['ㄚ', ['a', 'a']], ['ㄛ', ['o', 'o']], ['ㄜ', ['e', 'e']],
    ['ㄞ', ['ai', 'ai']], ['ㄟ', ['ei', 'ei']], ['ㄠ', ['ao', 'ao']], ['ㄡ', ['ou', 'ou']],
    ['ㄢ', ['an', 'an']], ['ㄣ', ['en', 'en']], ['ㄤ', ['ang', 'ang']], ['ㄥ', ['eng', 'eng']],
    ['ㄦ', ['er', 'er']],
    ['ㄧ', ['i', 'yi']], ['ㄧㄚ', ['ia', 'ya']], ['ㄧㄛ', ['io', 'yo']], ['ㄧㄝ', ['ie', 'ye']],
    ['ㄧㄠ', ['iao', 'yao']], ['ㄧㄡ', ['iu', 'you']], ['ㄧㄢ', ['ian', 'yan']],
    ['ㄧㄣ', ['in', 'yin']], ['ㄧㄤ', ['iang', 'yang']], ['ㄧㄥ', ['ing', 'ying']],
    ['ㄨ', ['u', 'wu']], ['ㄨㄚ', ['ua', 'wa']], ['ㄨㄛ', ['uo', 'wo']], ['ㄨㄞ', ['uai', 'wai']],
    ['ㄨㄟ', ['ui', 'wei']], ['ㄨㄢ', ['uan', 'wan']], ['ㄨㄣ', ['un', 'wen']],
    ['ㄨㄤ', ['uang', 'wang']], ['ㄨㄥ', ['ong', 'weng']],
    ['ㄩ', ['ü', 'yu']], ['ㄩㄝ', ['üe', 'yue']], ['ㄩㄢ', ['üan', 'yuan']],
    ['ㄩㄣ', ['ün', 'yun']], ['ㄩㄥ', ['iong', 'yong']],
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

const PINYIN_SYLLABLE = /^(?:[bpmfdtnlgkhjqxrzcsyw]|[zcs]h)?[aeiouü]{1,3}(?:ng?|r)?$/;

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
        const spelledFinal = FINALS.get(final)?.[initial === '' ? 1 : 0];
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
