/**
 * The variant characters (異體字) of a Traditional book: the zhuyin Finder reads
 * them as their standard ones (正字) and names those for the lookup, with the
 * committed 教育部 tables; the pinyin Finder leaves them as they are.
 */

import * as fs from 'fs';

import type { ReadingAidZhReadingFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhReadingFinder';
import {
    CONTEXT_TABLE_PATH, FakeReadingDictionaries, PINYIN_TABLE_PATH, VARIANT_TABLE_PATH, ZHUYIN_TABLE_PATH,
} from '../../../../../support/FakeReadingDictionaries';
import { listReadingsOf } from '../../../../../support/ReadingFinderFixtures';
import {
    buildReadingAidPinyinReadingFinder, buildReadingAidWordFinder, buildReadingAidZhuyinReadingFinder,
} from '../../../../../support/ReadingAidParts';
import { resolveRepoPath } from '../../../../../support/RepoPath';

function readMap(name: string): string {
    return fs.readFileSync(resolveRepoPath(`data/reading-map/${name}`), 'utf8');
}

/** The spellings [finder] gives to look [word], a whole word of a text, up by. */
function listStandardFormsOf(finder: ReadingAidZhReadingFinder, word: string): string[] | undefined {
    return finder.findToken(word, 0)?.tappedWord.forms;
}

describe('ReadingAidZhReadingFinder: variant characters', () => {
    const dictionaries = new FakeReadingDictionaries();

    beforeEach(() => {
        dictionaries.install();
        dictionaries.serveTable(ZHUYIN_TABLE_PATH, readMap('taiwan_reading_map.txt'));
        dictionaries.serveTable(VARIANT_TABLE_PATH, readMap('taiwan_variant_map.txt'));
        dictionaries.serveTable(CONTEXT_TABLE_PATH, readMap('taiwan_context_rules.txt'));
        dictionaries.serveTable(PINYIN_TABLE_PATH, readMap('zhuyin_reading_map.txt'));
    });

    afterEach(() => {
        dictionaries.restore();
        dictionaries.clearTables();
        dictionaries.fetchMock.mockClear();
        jest.restoreAllMocks();
    });

    describe('the zhuyin Finder', () => {
        let finder: ReadingAidZhReadingFinder;

        beforeEach(async () => {
            finder = buildReadingAidZhuyinReadingFinder();
            await finder.loadTableAsync();
        });

        it.each([
            ['儍', '傻'], ['偸', '偷'], ['什麽', '什麼'], ['終于', '終於'], ['于是', '於是'],
            ['嬾', '懶'], ['尙', '尚'], ['台', '臺'], ['万', '萬'], ['洒', '灑'], ['坏', '壞'], ['据', '據'],
        ])('reads %s as %s, and looks it up by it', (word, standard) => {
            expect(listReadingsOf(finder, word)).toEqual(listReadingsOf(finder, standard));
            expect(listReadingsOf(finder, word)).not.toContain('');
            expect(listStandardFormsOf(finder, word)).toEqual([standard]);
        });

        it.each([
            ['爲了這件事', '為了這件事', 0, 'ㄨㄟˋ'],
            ['爲我所用', '為我所用', 0, 'ㄨㄟˊ'],
            ['，爲了這件事', '，為了這件事', 1, 'ㄨㄟˋ'],
        ])('reads the polyphone in %s by the text around it, as in %s', (text, standard, index, reading) => {
            expect(listReadingsOf(finder, text)[index]).toBe(reading);
            expect(listReadingsOf(finder, text)).toEqual(listReadingsOf(finder, standard));
            expect(finder.findWordReadings(text, index, 1)).toEqual([reading]);
        });

        it('a word spelled in standard characters is looked up as it is', () => {
            expect(listStandardFormsOf(finder, '什麼')).toEqual([]);
        });

        it('机 alone stands for two that read the same: that reading, and both to look up', () => {
            expect(listReadingsOf(finder, '机')).toEqual(['ㄐㄧ']);
            expect(listStandardFormsOf(finder, '机')).toEqual(['几', '機']);
        });

        it('啚 alone stands for two that read differently: no reading, and both to look up', () => {
            expect(listReadingsOf(finder, '啚')).toEqual(['']);
            expect(listStandardFormsOf(finder, '啚')).toEqual(['鄙', '圖']);
        });

        it('蚦 alone, whose standard character has no reading, still names it to look up', () => {
            expect(listReadingsOf(finder, '蚦')).toEqual(['']);
            expect(listStandardFormsOf(finder, '蚦')).toEqual(['蚺']);
        });

        it('a word the table has in both spellings is looked up as the book spells it', () => {
            expect(listStandardFormsOf(finder, '厘米')).toEqual([]);
        });

        it('in a word, the word decides what 机 stands for', () => {
            expect(listReadingsOf(finder, '机會')).toEqual(listReadingsOf(finder, '機會'));
            expect(listStandardFormsOf(finder, '机會')).toEqual(['機會']);
        });

        it.each([['几', 'ㄐㄧ'], ['于', 'ㄩˊ'], ['鈔', 'ㄔㄠ']])(
            '%s alone keeps its own reading and is looked up as it is', (char, reading) => {
                expect(listReadingsOf(finder, char)).toEqual([reading]);
                expect(listStandardFormsOf(finder, char)).toEqual([]);
            },
        );

        it('鈔寫 is read and looked up as 抄寫, and 鈔 alone also stands for 抄', () => {
            expect(listStandardFormsOf(finder, '鈔寫')).toEqual(['抄寫']);
            expect(finder.listInterchangeForms('鈔')).toEqual(['抄']);
        });

        it.each([
            // 《鏡花緣》「道路窵遠」, and 偸寒送暖 with a variant character beside the tapped one.
            ['道路窵遠', 2, ['道路', '窵', '遠']],
            ['道路窵遠', 3, ['道路', '窵', '遠']],
            ['偸寒送暖', 1, ['偸=偷', '寒', '送', '暖']],
            ['他搬了机器', 2, ['他', '搬', '了', '机器=機器']],
        ])('a tap in %s at %i finds the words beside it, each with its standard spellings', (text, offset, expected) => {
            const word = buildReadingAidWordFinder().findChineseWord(finder, text, offset);

            expect(word.words.map((each) => [each.text, ...each.forms].join('='))).toEqual(expected);
            expect(word.words.map((each) => each.text).join('')).toBe(text);
        });

        it('a tapped word keeps the spelling of the book beside its standard one', () => {
            const word = buildReadingAidWordFinder().findChineseWord(finder, '說什麽', 2);
            expect(word.words.map((each) => [each.start, each.text, each.forms])).toEqual([[0, '說', []], [1, '什麽', ['什麼']]]);
            expect(word.tappedIndex).toBe(1);
            expect(word.surface).toBe('什麽');
            expect(word.readingPerChar).toEqual(listReadingsOf(finder, '什麼'));
            expect(word.standardForms).toEqual(['什麼']);
            expect(word.interchangeForms).toEqual([]);
        });
    });

    it('a variant table that fails to download leaves the standard characters and the built-in variants', async () => {
        dictionaries.clearTables();
        dictionaries.serveTable(ZHUYIN_TABLE_PATH, readMap('taiwan_reading_map.txt'));
        dictionaries.serveTable(CONTEXT_TABLE_PATH, readMap('taiwan_context_rules.txt'));
        const error = jest.spyOn(console, 'error').mockImplementation(() => {});
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        const finder = buildReadingAidZhuyinReadingFinder();

        await finder.loadTableAsync();

        expect(listReadingsOf(finder, '傻')).toEqual(['ㄕㄚˇ']);
        expect(listReadingsOf(finder, '儍')).toEqual(['']);
        expect(listReadingsOf(finder, '嬾')).toEqual(['ㄌㄢˇ']);
        expect(listStandardFormsOf(finder, '于是')).toEqual(['於是']);
        expect(warn).not.toHaveBeenCalled();
        expect(error).toHaveBeenCalledTimes(1);
        expect(error).toHaveBeenCalledWith(
            '[ReadingAidZhReadingFinder] variant table load failed; most variant characters have no reading',
        );
    });

    it('考试, a word the pinyin table leaves out, is found as 考 and 试 side by side from either', async () => {
        const finder = buildReadingAidPinyinReadingFinder();
        await finder.loadTableAsync();

        for (const offset of [0, 1]) {
            const word = buildReadingAidWordFinder().findChineseWord(finder, '考试', offset);

            expect(word.words.map((each) => each.text)).toEqual(['考', '试']);
            expect(word.tappedIndex).toBe(offset);
        }
    });

    it('the pinyin Finder loads no variants and names no other form', async () => {
        const finder = buildReadingAidPinyinReadingFinder();
        await finder.loadTableAsync();

        expect(dictionaries.fetchedPaths).toEqual([PINYIN_TABLE_PATH]);
        expect(listStandardFormsOf(finder, '台')).toEqual([]);
        expect(finder.listInterchangeForms('鈔')).toEqual([]);
    });
});
