import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
/**
 * Unit tests for what `ReadingAidZhReadingFinder`
 * (src/features/reading-aid/domain/services/ReadingAidZhReadingFinder.ts) gives the
 * tap-to-lookup, through the two Finders that extend it: the word of the
 * table at a tapped offset, and none before a table was received. Their
 * readings are in `ReadingAidZhuyinFinder.test.ts` and
 * `ReadingAidPinyinFinder.test.ts`.
 */

import { ReadingAidPinyinFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidPinyinFinder';
import { ReadingAidZhuyinFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhuyinFinder';
import { ReadingAidZhWordMatchEntity } from '@src/features/reading-aid/domain/entities/ReadingAidZhWordMatchEntity';
import { makePinyinFinder, makeZhuyinFinder } from '../../../../../support/ReadingFinderFixtures';

describe('ReadingAidZhReadingFinder — findToken', () => {
    it.each([
        ['zhuyin', () => new ReadingAidZhuyinFinder(new ReadingAidDictionaryRepositoryImpl())],
        ['pinyin', () => new ReadingAidPinyinFinder(new ReadingAidDictionaryRepositoryImpl())],
    ])('the %s Finder with no table found no word, and does not fail', (_name, makeFinder) => {
        const finder = makeFinder();

        expect(finder.hasTable).toBe(false);
        expect(finder.findToken('銀行', 0)).toBeNull();
    });

    it('with a table, a tap finds the whole word of the table that covers it', async () => {
        const zhuyinFinder = await makeZhuyinFinder('銀行\tㄧㄣˊ ㄏㄤˊ\n');
        const pinyinFinder = await makePinyinFinder('銀行\tyin2 hang2\n');

        expect(zhuyinFinder.findToken('銀行', 1)).toEqual(new ReadingAidZhWordMatchEntity(0, 2, '銀行'));
        expect(pinyinFinder.findToken('銀行', 1)).toEqual(new ReadingAidZhWordMatchEntity(0, 2, '銀行'));
    });
});
