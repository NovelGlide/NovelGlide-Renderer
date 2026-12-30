/**
 * Unit tests for what `ReadingAidZhReadingFinder`
 * (src/features/reading-aid/domain/services/reading-aid/ReadingAidZhReadingFinder.ts) gives the
 * tap-to-lookup, through the two Finders the container builds of it: a text in
 * standard characters and the standard spellings of a word, and neither before a
 * table was loaded. Their readings are in
 * `ReadingAidZhReadingFinder.zhuyin.test.ts` and
 * `ReadingAidZhReadingFinder.pinyin.test.ts`, the real variant characters in
 * `ReadingAidZhReadingFinder.variants.test.ts`.
 */

import {
    buildReadingAidPinyinReadingFinder, buildReadingAidZhuyinReadingFinder,
} from '../../../../../support/ReadingAidParts';
import { makePinyinFinder } from '../../../../../support/ReadingFinderFixtures';

describe('ReadingAidZhReadingFinder: the spellings a word is looked up by', () => {
    it.each([
        ['zhuyin', () => buildReadingAidZhuyinReadingFinder()],
        ['pinyin', () => buildReadingAidPinyinReadingFinder()],
    ])('the %s Finder with no table leaves a text as it is and names no other spelling', (_name, makeFinder) => {
        const finder = makeFinder();

        expect(finder.hasTable).toBe(false);
        expect(finder.spellInStandard('一張机')).toBe('一張机');
        expect(finder.listStandardForms('张机', '張機')).toEqual([]);
    });

    it('a word the table lacks is looked up by the standard spelling the text gave it, one it has is not', async () => {
        const finder = await makePinyinFinder('甲\tjia3\n');

        expect(finder.listStandardForms('乙丙', '乙丁')).toEqual(['乙丁']);
        expect(finder.listStandardForms('乙丙', '乙丙')).toEqual([]);
        expect(finder.listStandardForms('甲', '乙')).toEqual([]);
    });
});
