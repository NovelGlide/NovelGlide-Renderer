/**
 * Unit tests for what `ReadingAidZhReadingFinder`
 * (src/features/reading-aid/domain/services/reading-aid/ReadingAidZhReadingFinder.ts) gives the
 * tap-to-lookup, through the two Finders the container builds of it: the word of the
 * table at a tapped offset, and none before a table was loaded. Their
 * readings are in `ReadingAidZhReadingFinder.zhuyin.test.ts` and
 * `ReadingAidZhReadingFinder.pinyin.test.ts`.
 */

import {
    buildReadingAidPinyinReadingFinder, buildReadingAidZhuyinReadingFinder,
} from '../../../../../support/ReadingAidParts';
import { ReadingAidBookWordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidBookWordEntity';
import { ReadingAidZhWordMatchEntity } from '@src/features/reading-aid/domain/entities/ReadingAidZhWordMatchEntity';
import { makePinyinFinder, makeZhuyinFinder } from '../../../../../support/ReadingFinderFixtures';

describe('ReadingAidZhReadingFinder — findToken', () => {
    it.each([
        ['zhuyin', () => buildReadingAidZhuyinReadingFinder()],
        ['pinyin', () => buildReadingAidPinyinReadingFinder()],
    ])('the %s Finder with no table found no word, and does not fail', (_name, makeFinder) => {
        const finder = makeFinder();

        expect(finder.hasTable).toBe(false);
        expect(finder.findToken('銀行', 0)).toBeNull();
    });

    it('with a table, a tap finds the whole word of the table that covers it', async () => {
        const zhuyinFinder = await makeZhuyinFinder('銀行\tㄧㄣˊ ㄏㄤˊ\n');
        const pinyinFinder = await makePinyinFinder('銀行\tyin2 hang2\n');

        expect(zhuyinFinder.findToken('銀行', 1)).toEqual(new ReadingAidZhWordMatchEntity([new ReadingAidBookWordEntity(0, '銀行', [])], 0));
        expect(pinyinFinder.findToken('銀行', 1)).toEqual(new ReadingAidZhWordMatchEntity([new ReadingAidBookWordEntity(0, '銀行', [])], 0));
    });
});
