/**
 * The variant characters (異體字) and the rare ones of a Traditional book: the zhuyin Finder reads
 * them as their standard ones (正字) and names those for the lookup, with the
 * committed tables; the pinyin Finder leaves them as they are.
 */

jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

import * as fs from 'fs';

import type { ReadingAidZhReadingFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhReadingFinder';
import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
import { ReadingAidBookScriptEnum } from '@src/features/reading-aid/domain/entities/ReadingAidBookScriptEnum';
import type { ReadingAidWordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidWordEntity';
import { ReadingAidReadingEntity } from '@src/features/reading-aid/domain/entities/ReadingAidReadingEntity';
import {
    FakeReadingDictionaries, PINYIN_FILE_PATH, ZHUYIN_FILE_PATH,
} from '../../../../../support/FakeReadingDictionaries';
import { listReadingsOf } from '../../../../../support/ReadingFinderFixtures';
import {
    buildReadingAidPinyinReadingFinder, buildReadingAidWordFinder, buildReadingAidZhuyinReadingFinder,
} from '../../../../../support/ReadingAidParts';
import { resolveRepoPath } from '../../../../../support/RepoPath';

/** The maps [names] one after the other, as a reading file holds them: the last line of an entry counts. */
function readMaps(...names: string[]): string {
    return names.map((name) => fs.readFileSync(resolveRepoPath(`test/fixtures/reading_map/${name}`), 'utf8')).join('\n');
}

/** The spellings [finder] gives to look [word], a whole word of a text, up by. */
function listStandardFormsOf(finder: ReadingAidZhReadingFinder, word: string): string[] {
    return finder.listStandardForms(word, finder.spellInStandard(word));
}

describe('ReadingAidZhReadingFinder: variant characters', () => {
    const dictionaries = new FakeReadingDictionaries();

    /** The word at [offset] of [text], cut with a word list of a few words. */
    async function findWordAsync(
        finder: ReadingAidZhReadingFinder,
        text: string,
        offset: number,
    ): Promise<ReadingAidWordEntity> {
        dictionaries.serveWords('道路', '窵遠', '機器', '一張', '什麼', '人臺上', '人臺', '臺上');
        const dictionaryRepository = new ReadingAidDictionaryRepositoryImpl();
        await dictionaryRepository.loadChineseWordListAsync(ReadingAidBookScriptEnum.Hant);
        return buildReadingAidWordFinder(dictionaryRepository)
            .findChineseWord(finder, ReadingAidBookScriptEnum.Hant, text, offset);
    }

    beforeEach(() => {
        dictionaries.install();
        dictionaries.serveReadings(
            ZHUYIN_FILE_PATH,
            readMaps('taiwan_extra_reading_map.txt', 'taiwan_reading_map.txt'),
            {
                variants: readMaps('taiwan_extra_variant_map.txt', 'taiwan_variant_map.txt'),
                contextRules: readMaps('taiwan_context_rules.txt'),
                wordReadings: readMaps('taiwan_word_readings.txt'),
            },
        );
        dictionaries.serveReadings(
            PINYIN_FILE_PATH,
            readMaps('pinyin_extra_reading_map.txt', 'zhuyin_reading_map.txt'),
        );
    });

    afterEach(() => {
        dictionaries.restore();
        dictionaries.clearFiles();
        dictionaries.fetchMock.mockClear();
        jest.restoreAllMocks();
    });

    it('a shorter word inside the tapped one is looked up by its own standard spelling', async () => {
        const finder = buildReadingAidZhuyinReadingFinder();
        await finder.loadTableAsync();

        const word = await findWordAsync(finder, '說人台上', 2);

        expect(word.surface).toBe('人台上');
        expect(word.innerWords.map((each) => [each.text, each.forms[0]]))
            .toEqual([['人台', '人臺'], ['台上', '臺上'], ['台', '臺']]);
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
            ['着', '著'], ['穿着', '穿著'], ['衆', '眾'], ['淸', '清'], ['説', '說'], ['顔', '顏'], ['顔色', '顏色'], ['頽喪', '頹喪'], ['㐂', '喜'],
        ])('reads %s as %s, and looks it up by it', (word, standard) => {
            expect(listReadingsOf(finder, word)).toEqual(listReadingsOf(finder, standard));
            expect(listReadingsOf(finder, word)).not.toContain('');
            expect(listStandardFormsOf(finder, word)).toEqual([standard]);
        });

        it.each([
            ['爲了這件事', '為了這件事', 0, 'ㄨㄟˋ'],
            ['爲我所用', '為我所用', 0, 'ㄨㄟˊ'],
            ['，爲了這件事', '，為了這件事', 1, 'ㄨㄟˋ'],
            // A longer word of the dictionary: 作麼生.
            ['作麽生', '作麼生', 1, 'ㄇㄛˊ'],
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

        it('啚 alone stands for two that read differently: the reading of the first, and both to look up', () => {
            expect(listReadingsOf(finder, '啚')).toEqual(listReadingsOf(finder, '鄙'));
            expect(listStandardFormsOf(finder, '啚')).toEqual(['鄙', '圖']);
        });

        it.each([['㐖', 'ㄒㄧㄝˊ'], ['蚦', 'ㄖㄢˊ'], ['搲', 'ㄨㄚ']])('the rare character %s is read %s', (char, reading) => {
            expect(listReadingsOf(finder, char)).toEqual([reading]);
        });

        it('a character of two UTF-16 units has one reading over both, and is one word to look up', async () => {
            const text = '大\u{20B9F}一聲';
            const group = finder.findReadingGroups(text, true)[1];
            expect(group.readings).toEqual([new ReadingAidReadingEntity(1, 2, 'ㄔˋ')]);
            for (const offset of [1, 2]) {
                const word = await findWordAsync(finder, text, offset);
                expect([word.words[word.tappedIndex].start, word.surface.length, word.surface]).toEqual([1, 2, '\u{20B9F}']);
            }
        });

        it('a character of two units no table reads is still one word to look up', async () => {
            const word = await findWordAsync(finder, '大\u{3FFFD}', 2);
            expect([word.words[word.tappedIndex].start, word.surface.length, word.surface]).toEqual([1, 2, '\u{3FFFD}']);
        });

        it('a line full of variants is matched without trying every spelling', () => {
            const text = '机'.repeat(2000);
            // ㄐㄧˇ where two of them make 几几, a longer word of the dictionary.
            expect(listReadingsOf(finder, text).every((reading) => reading.startsWith('ㄐㄧ'))).toBe(true);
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
            ['道路窵遠', 2, ['道路', '窵遠']],
            ['偸寒送暖', 1, ['偸=偷', '寒', '送', '暖']],
            ['他搬了机器', 2, ['他', '搬', '了', '机器=機器']],
            // The reading table has no 一張, and 机 alone stands for two characters.
            ['一張机', 2, ['一張', '机=几=機']],
        ])('a tap in %s at %i finds the words beside it, each with its standard spellings', async (text, offset, expected) => {
            const word = await findWordAsync(finder, text, offset);

            expect(word.words.map((each) => [each.text, ...each.forms].join('='))).toEqual(expected);
            expect(word.words.map((each) => each.text).join('')).toBe(text);
        });

        it('a tapped word keeps the spelling of the book beside its standard one', async () => {
            const word = await findWordAsync(finder, '說什麽', 2);
            expect(word.words.map((each) => [each.start, each.text, each.forms])).toEqual([[0, '說', []], [1, '什麽', ['什麼']]]);
            expect(word.tappedIndex).toBe(1);
            expect(word.surface).toBe('什麽');
            expect(word.readingPerChar).toEqual(listReadingsOf(finder, '什麼'));
            expect(word.standardForms).toEqual(['什麼']);
            expect(word.interchangeForms).toEqual([]);
        });
    });

    it('a lone variant names only the standard characters with a reading, or all when none has one', async () => {
        dictionaries.serveReadings(ZHUYIN_FILE_PATH, '甲\tㄐㄧㄚˇ\n', { variants: '丙\t甲\t乙\n丁\t乙\n' });
        const finder = buildReadingAidZhuyinReadingFinder();
        await finder.loadTableAsync();
        expect(listStandardFormsOf(finder, '丙')).toEqual(['甲']);
        expect(listStandardFormsOf(finder, '丁')).toEqual(['乙']);
    });

    it('the last line of an entry counts, in the readings and in the variants', async () => {
        dictionaries.serveReadings(
            ZHUYIN_FILE_PATH,
            '甲\tㄧ\n乙\tㄧˇ\n甲\tㄐㄧㄚˇ\n',
            { variants: '丙\t乙\n戊\t乙\n丙\t甲\n' },
        );
        const finder = buildReadingAidZhuyinReadingFinder();
        await finder.loadTableAsync();
        expect(listReadingsOf(finder, '甲乙丙戊')).toEqual(['ㄐㄧㄚˇ', 'ㄧˇ', 'ㄐㄧㄚˇ', 'ㄧˇ']);
    });

    it('the pinyin Finder loads no variants and names no other form', async () => {
        const finder = buildReadingAidPinyinReadingFinder();
        await finder.loadTableAsync();

        expect(dictionaries.fetchedPaths).toEqual([PINYIN_FILE_PATH]);
        expect(listReadingsOf(finder, '㐖')).toEqual(['xié']);
        expect(listStandardFormsOf(finder, '台')).toEqual([]);
        expect(finder.listInterchangeForms('鈔')).toEqual([]);
    });

    it('the pinyin Finder leaves 鈔 as it is also when its table has only 抄', async () => {
        dictionaries.serveReadings(PINYIN_FILE_PATH, '抄\tchao1\n');
        const finder = buildReadingAidPinyinReadingFinder();
        await finder.loadTableAsync();
        expect(listReadingsOf(finder, '鈔')).toEqual(['']);
        expect(listStandardFormsOf(finder, '鈔')).toEqual([]);
    });
});
