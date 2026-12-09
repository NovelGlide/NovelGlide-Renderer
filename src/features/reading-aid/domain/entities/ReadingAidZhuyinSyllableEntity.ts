// Bopomofo tone diacritics: 2nd ˊ, 3rd ˇ, 4th ˋ trail the symbols; 1st tone is
// unmarked. The neutral tone ˙ has two written forms — a TRAILING dot (the
// pinyin-derived form) and the 教育部 (Taiwan textbook) LEADING dot, e.g. `˙ㄌㄜ`.
const TONE_MARKS = new Set(['ˊ', 'ˇ', 'ˋ', '˙']);

/** The neutral tone mark, the dot drawn above the top symbol. */
export const ZHUYIN_NEUTRAL_TONE = '˙';

/** A zhuyin syllable split into its [base] symbols and its [tone] mark ('' for the first tone). */
export class ReadingAidZhuyinSyllableEntity {
    constructor(
        readonly base: string,
        readonly tone: string,
    ) {}

    /**
     * The zhuyin [reading] split into its base symbols and its tone mark. The
     * neutral tone is the 教育部 LEADING dot (`˙ㄌㄜ` → base `ㄌㄜ`, tone `˙`); a
     * trailing ˊ/ˇ/ˋ or a trailing neutral ˙ is the tone for any other form.
     */
    static fromReading(reading: string): ReadingAidZhuyinSyllableEntity {
        // 教育部 neutral tone: leading dot before the base symbols.
        if (reading[0] === ZHUYIN_NEUTRAL_TONE) {
            return new ReadingAidZhuyinSyllableEntity(reading.slice(1), ZHUYIN_NEUTRAL_TONE);
        }
        const last = reading.slice(-1);
        if (TONE_MARKS.has(last)) {
            return new ReadingAidZhuyinSyllableEntity(reading.slice(0, -1), last);
        }
        return new ReadingAidZhuyinSyllableEntity(reading, '');
    }
}
