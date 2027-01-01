import * as fs from 'fs';

import { ReadingAidReadingEntity } from '@src/features/reading-aid/domain/entities/ReadingAidReadingEntity';
import { ReadingAidNumberedPinyinSpeller } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidNumberedPinyinSpeller';
import { ReadingAidZhSpokenReadingFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhSpokenReadingFinder';
import { FakeReadingDictionaries, ZHUYIN_FILE_PATH } from '../../../../../support/FakeReadingDictionaries';
import { buildReadingAidZhuyinReadingFinder } from '../../../../../support/ReadingAidParts';
import { loadFinderAsync } from '../../../../../support/ReadingFinderFixtures';
import { resolveRepoPath } from '../../../../../support/RepoPath';

/**
 * `ReadingAidZhSpokenReadingFinder` over the real 台灣注音 data: what a voice is
 * told of a 繁體 sentence.
 */

function readMap(name: string): string {
    return fs.readFileSync(resolveRepoPath(`test/fixtures/reading_map/${name}`), 'utf8');
}

const dictionaries = new FakeReadingDictionaries();
const zhuyinFinder = buildReadingAidZhuyinReadingFinder();
const finder = new ReadingAidZhSpokenReadingFinder(zhuyinFinder, new ReadingAidNumberedPinyinSpeller());

beforeAll(async () => {
    dictionaries.install();
    dictionaries.serveReadings(ZHUYIN_FILE_PATH, readMap('taiwan_reading_map.txt'), {
        variants: readMap('taiwan_variant_map.txt'),
        contextRules: readMap('taiwan_context_rules.txt'),
        wordReadings: readMap('taiwan_word_readings.txt'),
    });
    await loadFinderAsync(zhuyinFinder);
});

afterAll(() => dictionaries.restore());

/** What a voice is told of [text], as `字pinyin`; [rubies] as `[start, length, reading]`. */
function tell(text: string, ...rubies: [number, number, string][]): string[] {
    return finder.findSpokenReadings(text, rubies.map((ruby) => new ReadingAidReadingEntity(...ruby)))
        .map(({ start, length, reading }) => `${text.slice(start, start + length)}${reading}`);
}

describe('ReadingAidZhSpokenReadingFinder.findSpokenReadings', () => {
    it.each<[string, string[]]>([
        ['他請了假。', ['假jia4']],
        ['各獻所長。', []],
        ['董事長說銀行關了。', ['長zhang3', '行hang2']],
        // Read as they are by themselves.
        ['今天天氣很好。', []],
        // 一 and 不 change their tone by rule, and the voice does it.
        ['一個人不是一定不去。', []],
        // A neutral tone is left to the voice.
        ['孩子們的桌子。', []],
        // ㄧㄞˊ has no pinyin of its own.
        ['懸崖。', []],
        ['abc 123', []],
    ])('%s', (text, told) => {
        expect(tell(text)).toEqual(told);
    });

    it('places a reading after a character of two UTF-16 units', () => {
        const [reading] = finder.findSpokenReadings('𠮷請了假。', []);

        expect(reading).toEqual(new ReadingAidReadingEntity(4, 1, 'jia4'));
    });

    it('takes the book\'s own reading before the table\'s', () => {
        expect(tell('今天好。', [2, 1, 'ㄏㄠˋ'])).toEqual(['好hao4']);
        expect(tell('今天好。', [2, 1, 'hào'])).toEqual(['好hao4']);
    });

    it('tells a usual reading the book prints where the table reads another', () => {
        expect(tell('他請了假。', [3, 1, 'ㄐㄧㄚˇ'])).toEqual(['假jia3']);
        expect(tell('一個。', [1, 1, 'ㄍㄜˋ'])).toEqual(['個ge4']);
        // The table reads it so too.
        expect(tell('今天好。', [2, 1, 'ㄏㄠˇ'])).toEqual([]);
        // The table has no reading there to tell it from.
        expect(tell('懸崖。', [1, 1, 'ㄧㄞˊ'])).toEqual([]);
    });

    it('tells a neutral tone the book prints where the table reads another tone', () => {
        expect(tell('他看著了。')).toEqual(['著zhao2']);
        expect(tell('他看著了。', [2, 1, '˙ㄓㄜ'])).toEqual(['著zhe5']);
        expect(tell('受不了。', [2, 1, '˙ㄌㄜ'])).toEqual(['了le5']);
        // The table reads it so too.
        expect(tell('他走了。', [2, 1, '˙ㄌㄜ'])).toEqual([]);
    });

    it('marks the readings the book prints, and no other', () => {
        const readings = finder.findSpokenReadings(
            '好長，請了假。',
            [new ReadingAidReadingEntity(0, 2, 'ㄏㄠˋ ㄓㄤˇ')],
        );

        expect(readings).toEqual([
            new ReadingAidReadingEntity(0, 1, 'hao4', true),
            new ReadingAidReadingEntity(1, 1, 'zhang3', true),
            new ReadingAidReadingEntity(5, 1, 'jia4'),
        ]);
    });

    it('splits a reading over several characters', () => {
        expect(tell('好長。', [0, 2, 'ㄏㄠˋ　ㄓㄤˇ'])).toEqual(['好hao4', '長zhang3']);
        expect(tell('姓𠮷的。', [1, 2, 'ㄧㄝˋ'])).toEqual(['𠮷ye4']);
        expect(tell('好長。', [0, 2, ' ㄏㄠˋ  ㄓㄤˇ '])).toEqual(['好hao4', '長zhang3']);
    });

    it('tells the readings in text order, whichever come from the book', () => {
        expect(tell('姓𠮷請了假。', [1, 2, 'ㄧㄝˋ'])).toEqual(['𠮷ye4', '假jia4']);
    });

    it('reads by the table under a ruby that is no reading', () => {
        for (const ruby of ['﹅', 'vacation', '', 'ㄐㄧㄚˇ ㄐㄧㄚˇ']) {
            expect(tell('他請了假。', [3, 1, ruby])).toEqual(['假jia4']);
        }
    });

    it('leaves out a neutral tone and a tone change the book prints', () => {
        expect(tell('一個。', [0, 1, 'ㄧˊ'], [1, 1, '˙ㄍㄜ'])).toEqual([]);
        expect(tell('一天。', [0, 1, 'ㄧˋ'])).toEqual([]);
        expect(tell('不是。', [0, 1, 'ㄅㄨˊ'])).toEqual([]);
    });

    it('reads the table with the tone change off', () => {
        const findReadingGroups = jest.spyOn(zhuyinFinder, 'findReadingGroups');
        try {
            tell('一個。');

            expect(findReadingGroups).toHaveBeenCalledWith('一個。', false);
        } finally {
            findReadingGroups.mockRestore();
        }
    });

    it('tells nothing, ruby or not, before the table is loaded', () => {
        const unloaded = new ReadingAidZhSpokenReadingFinder(
            buildReadingAidZhuyinReadingFinder(), new ReadingAidNumberedPinyinSpeller(),
        );

        expect(unloaded.findSpokenReadings('今天好。', [new ReadingAidReadingEntity(2, 1, 'ㄏㄠˋ')])).toEqual([]);
    });
});
