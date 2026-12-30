/**
 * How a text node's characters are annotated: 注音 with Taiwan's 教育部
 * readings, 漢語拼音 with CC-CEDICT's, or Japanese furigana from kuromoji.
 *
 * `Zhuyin` and `Pinyin` are the consumer's zh reading mode names, which
 * `setReadingAid` sends as `zhReadingMode`: `'taiwanZhuyin'` is `Zhuyin`, any
 * other value is `Pinyin`; `Furigana` is never sent there, as the resolver picks
 * it for Japanese text. `setReadingData` sends all three.
 */
export enum ReadingAidNotationEnum {
    Zhuyin = 'taiwanZhuyin',
    Pinyin = 'hanyuPinyin',
    Furigana = 'furigana',
}
