import { ReadingAidZhuyinSyllableEntity } from '../../entities/ReadingAidZhuyinSyllableEntity';

/**
 * Spells one syllable of Chinese as Hanyu Pinyin with its tone as a digit,
 * neutral as 5 (`zhang3`, `lü4`, `de5`): what a voice is told a reading in. It
 * takes the 注音 the 台灣 table stores and a book prints, and the tone-marked
 * pinyin a book may print instead.
 */
export class ReadingAidNumberedPinyinSpeller {
    private readonly _initials = this._readTable(`
        ㄅ:b ㄆ:p ㄇ:m ㄈ:f ㄉ:d ㄊ:t ㄋ:n ㄌ:l ㄍ:g ㄎ:k ㄏ:h ㄐ:j ㄑ:q ㄒ:x ㄓ:zh ㄔ:ch ㄕ:sh ㄖ:r ㄗ:z ㄘ:c
        ㄙ:s
    `);

    /** Each final as it is spelled after an initial. */
    private readonly _finals = this._readTable(`
        ㄚ:a ㄛ:o ㄜ:e ㄞ:ai ㄟ:ei ㄠ:ao ㄡ:ou ㄢ:an ㄣ:en ㄤ:ang ㄥ:eng ㄦ:er ㄧ:i ㄧㄚ:ia ㄧㄛ:io ㄧㄝ:ie
        ㄧㄠ:iao ㄧㄡ:iu ㄧㄢ:ian ㄧㄣ:in ㄧㄤ:iang ㄧㄥ:ing ㄨ:u ㄨㄚ:ua ㄨㄛ:uo ㄨㄞ:uai ㄨㄟ:ui ㄨㄢ:uan ㄨㄣ:un
        ㄨㄤ:uang ㄨㄥ:ong ㄩ:ü ㄩㄝ:üe ㄩㄢ:üan ㄩㄣ:ün ㄩㄥ:iong
    `);

    /** Each final as it is spelled when it is a syllable by itself. */
    private readonly _loneFinals = this._readTable(`
        ㄚ:a ㄛ:o ㄜ:e ㄞ:ai ㄟ:ei ㄠ:ao ㄡ:ou ㄢ:an ㄣ:en ㄤ:ang ㄥ:eng ㄦ:er ㄧ:yi ㄧㄚ:ya ㄧㄛ:yo ㄧㄝ:ye
        ㄧㄠ:yao ㄧㄡ:you ㄧㄢ:yan ㄧㄣ:yin ㄧㄤ:yang ㄧㄥ:ying ㄨ:wu ㄨㄚ:wa ㄨㄛ:wo ㄨㄞ:wai ㄨㄟ:wei ㄨㄢ:wan
        ㄨㄣ:wen ㄨㄤ:wang ㄨㄥ:weng ㄩ:yu ㄩㄝ:yue ㄩㄢ:yuan ㄩㄣ:yun ㄩㄥ:yong
    `);

    /** The digit of each tone, by its mark. */
    private readonly _toneDigits = this._readTable(':1 ˊ:2 ˇ:3 ˋ:4 ˙:5');

    /**
     * [syllable] in numbered pinyin; null when it is no syllable, as a
     * translation or an emphasis mark printed in a reading's place is not.
     * Pinyin without a tone mark counts as none: it can't be told from a word.
     */
    spell(syllable: string): string | null {
        return /^˙?[ㄅ-ㄩ]{1,3}[ˊˇˋ˙]?$/u.test(syllable)
            ? this._spellZhuyin(syllable)
            : this._spellMarkedPinyin(syllable);
    }

    /** The map [table] writes as `key:value`, a space or a line apart. */
    private _readTable(table: string): ReadonlyMap<string, string> {
        return new Map(Array.from(
            table.matchAll(/(\S*):(\S+)/g),
            ([, key, value]) => [key, value],
        ));
    }

    private _spellZhuyin(syllable: string): string | null {
        const { base, tone } = ReadingAidZhuyinSyllableEntity.fromReading(syllable);
        const initial = this._initials.has(base[0]) ? base[0] : '';
        const spelling = this._spellSymbols(initial, base.slice(initial.length));
        return spelling === null ? null : `${spelling}${this._toneDigits.get(tone)}`;
    }

    private _spellSymbols(initial: string, final: string): string | null {
        const spelledInitial = this._initials.get(initial) ?? '';
        if (final === '') {
            // These are syllables by themselves, which pinyin spells with an `i`.
            return 'ㄓㄔㄕㄖㄗㄘㄙ'.includes(initial) ? `${spelledInitial}i` : null;
        }
        const spelledFinal = (initial === '' ? this._loneFinals : this._finals).get(final);
        if (spelledFinal === undefined) {
            return null;
        }
        // Pinyin writes ü as `u` after ㄐ, ㄑ and ㄒ; only ㄋ and ㄌ keep its dots.
        if (initial === '' || !spelledFinal.startsWith('ü') || 'ㄋㄌ'.includes(initial)) {
            return `${spelledInitial}${spelledFinal}`;
        }
        return 'ㄐㄑㄒ'.includes(initial)
            ? `${spelledInitial}u${spelledFinal.slice(1)}`
            : null;
    }

    private _spellMarkedPinyin(syllable: string): string | null {
        // What a tone mark decomposes to: macron, acute, caron, grave.
        const toneMarks = '\u0304\u0301\u030c\u0300';
        const letters = Array.from(syllable.toLowerCase().normalize('NFD'));
        const tones = letters
            .map((letter) => toneMarks.indexOf(letter) + 1)
            .filter((tone) => tone > 0);
        const base = letters
            .filter((letter) => !toneMarks.includes(letter))
            .join('')
            .normalize('NFC');
        // At most six letters, which no syllable passes (`zhuang`).
        const isSyllable = /^(?=.{1,6}$)(?:[bpmfdtnlgkhjqxrzcsyw]|[zcs]h)?[aeiouü]{1,3}(?:ng?|r)?$/.test(base);
        return tones.length === 1 && isSyllable ? `${base}${tones[0]}` : null;
    }
}
