/**
 * Unit tests for `ReadingAidToneSandhiRule`
 * (src/features/reading-aid/domain/services/ReadingAidToneSandhiRule.ts) — the 一/不
 * tone sandhi of a reading, over a `ReadingAidToneReader` (the
 * inputs and expected syllables of the earlier `bu` and `yi` tests, which the
 * Finder tests also pin end to end).
 *
 * Shapes these tests assume:
 *  - `new ReadingAidToneSandhiRule(toneReader)`;
 *  - `apply(text, syllables, metas, findCitationSyllable)` rewrites `syllables` in place, one entry
 *    per UTF-16 unit of `text`;
 *  - `metas[i]` is `new ReadingAidToneSandhiEntity(matchLen, isWordFinal,
 *    isNumberWord, readAloud)`, with `null` for no 成語典 read-aloud
 *    syllable;
 *  - `NUMBER_SET` stays exported, from this file.
 */

import { ReadingAidPinyinToneReader } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidPinyinToneReader';
import { ReadingAidToneSandhiEntity } from '@src/features/reading-aid/domain/entities/ReadingAidToneSandhiEntity';
import { NUMBER_SET, ReadingAidToneSandhiRule } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidToneSandhiRule';
import { ReadingAidZhuyinToneReader } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhuyinToneReader';

/** One entry per character, each a one-character word of the text. */
function describeSingleCharWords(text: string): ReadingAidToneSandhiEntity[] {
    return Array.from(text, () => new ReadingAidToneSandhiEntity(1, true, false, null));
}

/** A character's own single-character reading, as the Finder hands the rule (`ReadingAidZhWordMatcher.findCitationSyllable`); the characters the tests spell out. */
const PINYIN_CITATIONS = new Map([['不', 'bu4'], ['是', 'shi4'], ['一', 'yi1']]);
const ZHUYIN_CITATIONS = new Map([['不', 'ㄅㄨˋ'], ['是', 'ㄕˋ'], ['一', 'ㄧ']]);

function findPinyinCitationSyllableOf(char: string): string {
    return PINYIN_CITATIONS.get(char) ?? '';
}

function findZhuyinCitationSyllableOf(char: string): string {
    return ZHUYIN_CITATIONS.get(char) ?? '';
}

describe('ReadingAidToneSandhiRule', () => {
    describe('with the pinyin tone reader', () => {
        const rule = new ReadingAidToneSandhiRule(new ReadingAidPinyinToneReader());

        it('不是: 不 becomes the second tone before a fourth-tone syllable', () => {
            const syllables = ['bu4', 'shi4'];

            rule.apply('不是', syllables, describeSingleCharWords('不是'), findPinyinCitationSyllableOf);

            expect(syllables).toEqual(['bu2', 'shi4']);
        });

        it('不好: 不 stays before a third-tone syllable', () => {
            const syllables = ['bu4', 'hao3'];

            rule.apply('不好', syllables, describeSingleCharWords('不好'), findPinyinCitationSyllableOf);

            expect(syllables).toEqual(['bu4', 'hao3']);
        });

        it('對不起: a 不 already stored as the neutral tone is left alone', () => {
            const syllables = ['dui4', 'bu5', 'qi3'];

            rule.apply('對不起', syllables, describeSingleCharWords('對不起'), findPinyinCitationSyllableOf);

            expect(syllables).toEqual(['dui4', 'bu5', 'qi3']);
        });

        it('一定: 一 becomes the second tone before a fourth-tone syllable', () => {
            const syllables = ['yi1', 'ding4'];

            rule.apply('一定', syllables, describeSingleCharWords('一定'), findPinyinCitationSyllableOf);

            expect(syllables).toEqual(['yi2', 'ding4']);
        });

        it('一天: 一 becomes the fourth tone before a first-tone syllable', () => {
            const syllables = ['yi1', 'tian1'];

            rule.apply('一天', syllables, describeSingleCharWords('一天'), findPinyinCitationSyllableOf);

            expect(syllables).toEqual(['yi4', 'tian1']);
        });

        it('a text-final 一 keeps its own tone', () => {
            const syllables = ['yi1'];

            rule.apply('一', syllables, describeSingleCharWords('一'), findPinyinCitationSyllableOf);

            expect(syllables).toEqual(['yi1']);
        });

        it('衣櫃: 衣 reads yi1 like a base 一 but is not one, so it stays', () => {
            const syllables = ['yi1', 'gui4'];

            rule.apply('衣櫃', syllables, describeSingleCharWords('衣櫃'), findPinyinCitationSyllableOf);

            expect(syllables).toEqual(['yi1', 'gui4']);
        });

        it('不是: a 是 the word reads as the neutral tone still counts as fourth tone, from its own reading', () => {
            const syllables = ['bu4', 'shi5'];

            rule.apply('不是', syllables, describeSingleCharWords('不是'), findPinyinCitationSyllableOf);

            expect(syllables).toEqual(['bu2', 'shi5']);
        });

        it('二十一: a 一 after a number word keeps its own tone', () => {
            const syllables = ['er4', 'shi2', 'yi1', 'ge4'];
            const metas = [
                new ReadingAidToneSandhiEntity(2, false, true, null),
                new ReadingAidToneSandhiEntity(2, true, true, null),
                new ReadingAidToneSandhiEntity(1, true, true, null),
                new ReadingAidToneSandhiEntity(1, true, false, null),
            ];

            rule.apply('二十一個', syllables, metas, findPinyinCitationSyllableOf);

            expect(syllables).toEqual(['er4', 'shi2', 'yi1', 'ge4']);
        });

        it('統一: a word-final 一 inside a longer word keeps its own tone', () => {
            const syllables = ['tong3', 'yi1', 'ge4'];
            const metas = [
                new ReadingAidToneSandhiEntity(2, false, false, null),
                new ReadingAidToneSandhiEntity(2, true, false, null),
                new ReadingAidToneSandhiEntity(1, true, false, null),
            ];

            rule.apply('統一個', syllables, metas, findPinyinCitationSyllableOf);

            expect(syllables).toEqual(['tong3', 'yi1', 'ge4']);
        });

        it('a syllable the 成語典 reads aloud differently is given as it is, whatever the rule says', () => {
            const syllables = ['yi1', 'mao2', 'bu4', 'ba2'];
            const metas = [
                new ReadingAidToneSandhiEntity(4, false, false, 'yi4'),
                new ReadingAidToneSandhiEntity(4, false, false, 'mao2'),
                new ReadingAidToneSandhiEntity(4, false, false, 'bu4'),
                new ReadingAidToneSandhiEntity(4, true, false, 'ba2'),
            ];

            rule.apply('一毛不拔', syllables, metas, findPinyinCitationSyllableOf);

            expect(syllables).toEqual(['yi4', 'mao2', 'bu4', 'ba2']);
        });
    });

    describe('with the zhuyin tone reader', () => {
        const rule = new ReadingAidToneSandhiRule(new ReadingAidZhuyinToneReader());

        it('不是: 不 becomes ㄅㄨˊ before a fourth-tone syllable', () => {
            const syllables = ['ㄅㄨˋ', 'ㄕˋ'];

            rule.apply('不是', syllables, describeSingleCharWords('不是'), findZhuyinCitationSyllableOf);

            expect(syllables).toEqual(['ㄅㄨˊ', 'ㄕˋ']);
        });

        it('不是: a 是 the word reads as the neutral tone still counts as fourth tone, from its own reading', () => {
            const syllables = ['ㄅㄨˋ', '˙ㄕ'];

            rule.apply('不是', syllables, describeSingleCharWords('不是'), findZhuyinCitationSyllableOf);

            expect(syllables).toEqual(['ㄅㄨˊ', '˙ㄕ']);
        });

        it('不起: 不 stays before a third-tone syllable', () => {
            const syllables = ['ㄅㄨˋ', 'ㄑㄧˇ'];

            rule.apply('不起', syllables, describeSingleCharWords('不起'), findZhuyinCitationSyllableOf);

            expect(syllables).toEqual(['ㄅㄨˋ', 'ㄑㄧˇ']);
        });

        it('一定: 一 becomes ㄧˊ before a fourth-tone syllable', () => {
            const syllables = ['ㄧ', 'ㄉㄧㄥˋ'];

            rule.apply('一定', syllables, describeSingleCharWords('一定'), findZhuyinCitationSyllableOf);

            expect(syllables).toEqual(['ㄧˊ', 'ㄉㄧㄥˋ']);
        });

        it('一年: 一 becomes ㄧˋ before a second-tone syllable', () => {
            const syllables = ['ㄧ', 'ㄋㄧㄢˊ'];

            rule.apply('一年', syllables, describeSingleCharWords('一年'), findZhuyinCitationSyllableOf);

            expect(syllables).toEqual(['ㄧˋ', 'ㄋㄧㄢˊ']);
        });

        it('一 before a neutral-tone syllable keeps its own tone', () => {
            const syllables = ['ㄧ', '˙ㄇㄜ'];

            rule.apply('一麼', syllables, describeSingleCharWords('一麼'), findZhuyinCitationSyllableOf);

            expect(syllables).toEqual(['ㄧ', '˙ㄇㄜ']);
        });
    });

    describe('NUMBER_SET: the numerals a 一 after them keeps its own tone for', () => {
        it.each([
            '第', '十', '百', '千', '萬', '億', '兆', '兩', '零', '〇', '一',
            '二', '三', '四', '五', '六', '七', '八', '九',
            '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
            '０', '１', '２', '３', '４', '５', '６', '７', '８', '９',
        ])('NUMBER_SET holds %s', (numeral) => {
            expect(NUMBER_SET.has(numeral)).toBe(true);
        });

        it.each(['統', '唯', '不', ' ', '半', ''])('NUMBER_SET does not hold %j', (other) => {
            expect(NUMBER_SET.has(other)).toBe(false);
        });

        it('NUMBER_SET holds exactly 39 numerals', () => {
            expect(NUMBER_SET.size).toBe(39);
        });
    });
});
