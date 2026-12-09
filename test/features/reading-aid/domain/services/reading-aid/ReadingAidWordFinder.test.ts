import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
/**
 * Unit tests for `ReadingAidWordFinder`
 * (src/features/reading-aid/domain/services/ReadingAidWordFinder.ts) — the word a tap
 * falls in, from the tables the Finders were given. Through
 * `ReadingAidService` the same answers are in `ReadingAidService.findWord.test.ts`;
 * these go straight at the Finder, for the taps the service never hands it.
 */

jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

import kuromoji from '@sglkc/kuromoji';

import { ReadingAidFuriganaFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidFuriganaFinder';
import { ReadingAidFuriganaRunEntity } from '@src/features/reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import { ReadingAidKuromojiTokenEntity } from '@src/features/reading-aid/domain/entities/ReadingAidKuromojiTokenEntity';
import { ReadingAidLookupLanguageEnum } from '@src/features/reading-aid/domain/entities/ReadingAidLookupLanguageEnum';
import { ReadingAidPinyinFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidPinyinFinder';
import { ReadingAidWordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidWordEntity';
import { ReadingAidWordFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidWordFinder';
import { FakeReadingDictionaries } from '../../../../../support/FakeReadingDictionaries';
import { loadFinderAsync, makePinyinFinder } from '../../../../../support/ReadingFinderFixtures';

const dictionaries = new FakeReadingDictionaries();

/** A Finder over a kuromoji that splits a text into the tokens [tokens] holds for it, none for any other text. */
async function makeJapaneseFinder(
    tokens: Record<string, ReadingAidKuromojiTokenEntity[]>,
): Promise<ReadingAidFuriganaFinder> {
    dictionaries.serveKuromoji((text) => tokens[text] ?? []);
    const finder = new ReadingAidFuriganaFinder(new ReadingAidDictionaryRepositoryImpl());
    await loadFinderAsync(finder);
    return finder;
}

describe('ReadingAidWordFinder', () => {
    let warnSpy: jest.SpyInstance;

    beforeEach(() => {
        jest.mocked(kuromoji.builder).mockReset();
        warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warnSpy.mockRestore();
    });

    describe('findChineseWord', () => {
        it('a tap on a character that is not Han, with a table, is that character alone with no reading', async () => {
            const finder = await makePinyinFinder('行\txing2\n');

            const word = new ReadingAidWordFinder().findChineseWord(finder, 'a行', 0);

            expect(word).toEqual(new ReadingAidWordEntity(
                ReadingAidLookupLanguageEnum.Zh, 0, 1, 'a', '', [''], [],
            ));
        });

        it('with no table, the tapped character alone, with no reading at all', () => {
            const word = new ReadingAidWordFinder().findChineseWord(new ReadingAidPinyinFinder(new ReadingAidDictionaryRepositoryImpl()), '行a', 1);

            expect(word).toEqual(new ReadingAidWordEntity(
                ReadingAidLookupLanguageEnum.Zh, 1, 1, 'a', '', [], [],
            ));
        });

        it('the readings of a word are the ones the tone sandhi gives (一定: yí dìng, not yī dìng)', async () => {
            const finder = await makePinyinFinder('一\tyi1\n定\tding4\n一定\tyi1 ding4\n');

            const word = new ReadingAidWordFinder().findChineseWord(finder, '一定', 0);

            expect(word.surface).toBe('一定');
            expect(word.readingPerChar).toEqual(['yí', 'dìng']);
        });
    });

    describe('findJapaneseWord', () => {
        it('kuromoji drops characters after consecutive surrogate pairs and can give a token the text does not hold: it is passed over, and the next token is the one found', async () => {
            const finder = await makeJapaneseFinder({
                漢字: [
                    new ReadingAidKuromojiTokenEntity('abc', 'abc', 'エービーシー'),
                    new ReadingAidKuromojiTokenEntity('漢字', '漢字', 'カンジ'),
                ],
            });

            const word = new ReadingAidWordFinder().findJapaneseWord(finder, '漢字', 0);

            expect(word?.start).toBe(0);
            expect(word?.length).toBe(2);
            expect(word?.surface).toBe('漢字');
        });

        it('a tap finds the token it falls in: the end of one token is the start of the next', async () => {
            const finder = await makeJapaneseFinder({
                今日は: [
                    new ReadingAidKuromojiTokenEntity('今日', '今日', 'キョウ'),
                    new ReadingAidKuromojiTokenEntity('は', 'は', 'ハ'),
                ],
            });
            const wordFinder = new ReadingAidWordFinder();

            expect(wordFinder.findJapaneseWord(finder, '今日は', 1)?.surface).toBe('今日');
            expect(wordFinder.findJapaneseWord(finder, '今日は', 2)?.surface).toBe('は');
            expect(wordFinder.findJapaneseWord(finder, '今日は', 2)?.start).toBe(2);
            expect(wordFinder.findJapaneseWord(finder, '今日は', 3)).toBeNull();
        });

        it('kuromoji drops characters after consecutive surrogate pairs, leaving a character between two tokens that no token covers: a tap there finds no word', async () => {
            const finder = await makeJapaneseFinder({
                '今、日': [
                    new ReadingAidKuromojiTokenEntity('今', '今', 'コン'),
                    new ReadingAidKuromojiTokenEntity('日', '日', 'ニチ'),
                ],
            });
            const wordFinder = new ReadingAidWordFinder();

            expect(wordFinder.findJapaneseWord(finder, '今、日', 0)?.surface).toBe('今');
            expect(wordFinder.findJapaneseWord(finder, '今、日', 1)).toBeNull();
            expect(wordFinder.findJapaneseWord(finder, '今、日', 2)?.surface).toBe('日');
        });

        it('a token with no reading and no dictionary form (*, or none): the surface, and an empty reading', async () => {
            const finder = await makeJapaneseFinder({
                星: [new ReadingAidKuromojiTokenEntity('星', '*', '*')],
                月: [new ReadingAidKuromojiTokenEntity('月', null, null)],
            });
            const wordFinder = new ReadingAidWordFinder();

            for (const text of ['星', '月']) {
                const word = wordFinder.findJapaneseWord(finder, text, 0);

                expect(word?.surface).toBe(text);
                expect(word?.reading).toBe('');
                expect(word?.runs).toEqual([]);
            }
        });

        it('a token that is its own dictionary form with no reading is no lemma failure: it logs nothing', async () => {
            const finder = await makeJapaneseFinder({
                漢字: [new ReadingAidKuromojiTokenEntity('漢字', '漢字', '*')],
            });

            const word = new ReadingAidWordFinder().findJapaneseWord(finder, '漢字', 0);

            expect(word?.runs).toEqual([]);
            expect(warnSpy).not.toHaveBeenCalled();
        });

        it('a dictionary form with a token kuromoji cannot read gets no runs at all, not those of the tokens it can read', async () => {
            const finder = await makeJapaneseFinder({
                行った: [new ReadingAidKuromojiTokenEntity('行った', '行く', 'イッタ')],
                行く: [
                    new ReadingAidKuromojiTokenEntity('行', '行', 'イ'),
                    new ReadingAidKuromojiTokenEntity('く', 'く', '*'),
                ],
            });

            const word = new ReadingAidWordFinder().findJapaneseWord(finder, '行った', 0);

            expect(word?.surface).toBe('行く');
            expect(word?.reading).toBe('イッタ');
            expect(word?.runs).toEqual([]);
            expect(warnSpy).toHaveBeenCalledWith('[ReaderLookup] lemma reading unresolved; runs omitted');
        });

        it('a dictionary form whose tokens all read: the runs pair it with their readings together', async () => {
            const finder = await makeJapaneseFinder({
                行った: [new ReadingAidKuromojiTokenEntity('行った', '行く', 'イッタ')],
                行く: [new ReadingAidKuromojiTokenEntity('行く', '行く', 'イク')],
            });

            const word = new ReadingAidWordFinder().findJapaneseWord(finder, '行った', 0);

            expect(word?.runs).toEqual([
                new ReadingAidFuriganaRunEntity('行', 'い'),
                new ReadingAidFuriganaRunEntity('く', null),
            ]);
            expect(warnSpy).not.toHaveBeenCalled();
        });
    });
});
