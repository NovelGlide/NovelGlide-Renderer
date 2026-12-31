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

import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
import { ReadingAidBookScriptEnum } from '@src/features/reading-aid/domain/entities/ReadingAidBookScriptEnum';
import type { ReadingAidZhReadingFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhReadingFinder';
import type { ReadingAidFuriganaFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidFuriganaFinder';
import { ReadingAidFuriganaRunEntity } from '@src/features/reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import { ReadingAidKuromojiTokenEntity } from '@src/features/reading-aid/domain/entities/ReadingAidKuromojiTokenEntity';
import { ReadingAidLookupLanguageEnum } from '@src/features/reading-aid/domain/entities/ReadingAidLookupLanguageEnum';
import { ReadingAidBookWordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidBookWordEntity';
import { ReadingAidWordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidWordEntity';
import { FakeReadingDictionaries } from '../../../../../support/FakeReadingDictionaries';
import { loadFinderAsync, makePinyinFinder } from '../../../../../support/ReadingFinderFixtures';
import {
    buildReadingAidFuriganaFinder, buildReadingAidPinyinReadingFinder, buildReadingAidWordFinder,
} from '../../../../../support/ReadingAidParts';

const dictionaries = new FakeReadingDictionaries();

/** A Finder over a kuromoji that splits a text into the tokens [tokens] holds for it, none for any other text. */
async function makeJapaneseFinder(
    tokens: Record<string, ReadingAidKuromojiTokenEntity[]>,
): Promise<ReadingAidFuriganaFinder> {
    dictionaries.serveKuromoji((text) => tokens[text] ?? []);
    const finder = buildReadingAidFuriganaFinder();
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
        /** The word at [offset] of [text], cut with a word list of [words], in a book read with [finder]. */
        async function findWordAsync(
            finder: ReadingAidZhReadingFinder,
            words: string[],
            text: string,
            offset: number,
        ): Promise<ReadingAidWordEntity> {
            dictionaries.serveWords(...words);
            const dictionaryRepository = new ReadingAidDictionaryRepositoryImpl();
            await dictionaryRepository.loadChineseWordListAsync(ReadingAidBookScriptEnum.Hans);
            return buildReadingAidWordFinder(dictionaryRepository)
                .findChineseWord(finder, ReadingAidBookScriptEnum.Hans, text, offset);
        }

        /** The words of [word]; the tapped one in brackets. */
        function listWordsOf(word: ReadingAidWordEntity): string[] {
            return word.words.map((each, i) => (i === word.tappedIndex ? `[${each.text}]` : each.text));
        }

        it('a tap on a character that is not Han is that character alone with no reading', async () => {
            const finder = await makePinyinFinder('行\txing2\n');

            expect(await findWordAsync(finder, [], 'a行', 0)).toEqual(new ReadingAidWordEntity(
                ReadingAidLookupLanguageEnum.Zh, [new ReadingAidBookWordEntity(0, 'a', [])], 0, 'a', '', [''], [], [], [], [],
            ));
        });

        it('with no table, the tapped character alone, with no reading at all', async () => {
            const word = await findWordAsync(buildReadingAidPinyinReadingFinder(), ['行人'], '行人', 1);

            expect(word).toEqual(new ReadingAidWordEntity(
                ReadingAidLookupLanguageEnum.Zh, [new ReadingAidBookWordEntity(1, '人', [])], 0, '人', '', [], [], [], [], [],
            ));
        });

        it('with no word list, the tapped character alone, with the reading the text gives it', async () => {
            const finder = await makePinyinFinder('行\txing2\n银行\tyin2 hang2\n');

            const word = buildReadingAidWordFinder()
                .findChineseWord(finder, ReadingAidBookScriptEnum.Hans, '银行', 1);

            expect(listWordsOf(word)).toEqual(['[行]']);
            expect(word.words[0].start).toBe(1);
            expect(word.readingPerChar).toEqual(['háng']);
            expect(word.innerWords).toEqual([]);
        });

        it('a tap on what is not Han after a word is that character alone', async () => {
            const word = await findWordAsync(await makePinyinFinder('行\txing2\n'), ['行人'], '行人，行', 2);

            expect(listWordsOf(word)).toEqual(['[，]']);
        });

        it('the word list cuts the text, not the reading table: 天气, though the table has 今天', async () => {
            const finder = await makePinyinFinder('今天\tjin1 tian1\n');

            const word = await findWordAsync(finder, ['天气'], '今天气很好', 1);

            expect(listWordsOf(word)).toEqual(['今', '[天气]', '很', '好']);
            expect(word.words.map((each) => each.start)).toEqual([0, 1, 3, 4]);
        });

        it('the words beside it stop at what is not Han, and are seven on each side at most', async () => {
            const finder = await makePinyinFinder('行\txing2\n');

            expect(listWordsOf(await findWordAsync(finder, [], '甲，乙丙a丁', 3))).toEqual(['乙', '[丙]']);
            const word = await findWordAsync(finder, [], '一二三四五六七八丙九十百千萬億兆京', 8);
            expect(listWordsOf(word)).toEqual([...'二三四五六七八', '[丙]', ...'九十百千萬億兆']);
            expect(word.surface).toBe('丙');
        });

        it('the readings of a word are the ones the tone sandhi gives (一定: yí dìng, not yī dìng)', async () => {
            const finder = await makePinyinFinder('一\tyi1\n定\tding4\n一定\tyi1 ding4\n');

            const word = await findWordAsync(finder, ['一定'], '一定', 0);

            expect(word.surface).toBe('一定');
            expect(word.readingPerChar).toEqual(['yí', 'dìng']);
        });

        describe('the shorter words inside it that hold the tapped character', () => {
            it.each([
                [0, ['甲乙丙', '甲乙', '甲']],
                [1, ['甲乙丙', '乙丙丁', '甲乙', '乙丙', '乙']],
                [3, ['乙丙丁', '丙丁', '丁']],
            ])('甲乙丙丁 tapped at %i: the longest first, then the first in the text', async (offset, expected) => {
                const word = await findWordAsync(await makePinyinFinder('甲\tjia3\n'), ['甲乙丙丁', '甲乙丙', '乙丙丁', '甲乙', '乙丙', '丙丁'], '，甲乙丙丁', offset + 1);

                expect(word.innerWords.map((each) => each.text)).toEqual(expected);
                expect(word.innerWords.map((each) => word.surface.slice(each.start, each.start + each.text.length)))
                    .toEqual(expected);
            });

            it('a stretch the word list does not keep whole is no word', async () => {
                const word = await findWordAsync(await makePinyinFinder('甲\tjia3\n'), ['甲乙丙丁', '丙丁'], '甲乙丙丁', 2);

                expect(word.innerWords.map((each) => each.text)).toEqual(['丙丁', '丙']);
            });

            it('each has the reading it has where it stands, and none is there for a word of one character', async () => {
                const finder = await makePinyinFinder('行\txing2\n一\tyi1\n银行\tyin2 hang2\n');

                const word = await findWordAsync(finder, ['一银行', '银行'], '一银行', 2);

                expect(word.innerWords.map((each) => [each.text, each.readingPerChar]))
                    .toEqual([['银行', ['yín', 'háng']], ['行', ['háng']]]);
                expect((await findWordAsync(finder, [], '一行', 0)).innerWords).toEqual([]);
            });

            it('a character of two UTF-16 units is never cut in half', async () => {
                const word = await findWordAsync(await makePinyinFinder('甲\tjia3\n'), [], '\u{20B9F}\u{20B9F}甲乙', 4);

                expect(listWordsOf(word)).toEqual(['\u{20B9F}', '\u{20B9F}', '[甲]', '乙']);
                expect(word.words.map((each) => each.start)).toEqual([0, 2, 4, 5]);
            });
        });
    });

    describe('findJapaneseWord', () => {
        it('with no dictionary, the tapped character alone, with no reading at all', () => {
            const word = buildReadingAidWordFinder().findJapaneseWord(buildReadingAidFuriganaFinder(), '漢字', 1);

            expect(word).toEqual(new ReadingAidWordEntity(
                ReadingAidLookupLanguageEnum.Ja, [new ReadingAidBookWordEntity(1, '字', [])], 0, '字', '', [], [], [], [], [],
            ));
        });

        it('kuromoji drops characters after consecutive surrogate pairs and can give a token the text does not hold: it is passed over, and the next token is the one found', async () => {
            const finder = await makeJapaneseFinder({
                漢字: [
                    new ReadingAidKuromojiTokenEntity('abc', 'abc', 'エービーシー'),
                    new ReadingAidKuromojiTokenEntity('漢字', '漢字', 'カンジ'),
                ],
            });

            const word = buildReadingAidWordFinder().findJapaneseWord(finder, '漢字', 0);

            expect(word?.words).toEqual([new ReadingAidBookWordEntity(0, '漢字', [])]);
            expect(word?.tappedIndex).toBe(0);
            expect(word?.surface).toBe('漢字');
            expect(word?.standardForms).toEqual([]);
            expect(word?.interchangeForms).toEqual([]);
            expect(word?.innerWords).toEqual([]);
        });

        it('a tap finds the token it falls in: the end of one token is the start of the next', async () => {
            const finder = await makeJapaneseFinder({
                今日は: [
                    new ReadingAidKuromojiTokenEntity('今日', '今日', 'キョウ'),
                    new ReadingAidKuromojiTokenEntity('は', 'は', 'ハ'),
                ],
            });
            const wordFinder = buildReadingAidWordFinder();

            expect(wordFinder.findJapaneseWord(finder, '今日は', 1)?.surface).toBe('今日');
            expect(wordFinder.findJapaneseWord(finder, '今日は', 2)?.surface).toBe('は');
            expect(wordFinder.findJapaneseWord(finder, '今日は', 2)?.words[1].start).toBe(2);
            expect(wordFinder.findJapaneseWord(finder, '今日は', 3)).toBeNull();
        });

        it('kuromoji drops characters after consecutive surrogate pairs, leaving a character between two tokens that no token covers: a tap there finds no word', async () => {
            const finder = await makeJapaneseFinder({
                '今、日': [
                    new ReadingAidKuromojiTokenEntity('今', '今', 'コン'),
                    new ReadingAidKuromojiTokenEntity('日', '日', 'ニチ'),
                ],
            });
            const wordFinder = buildReadingAidWordFinder();

            expect(wordFinder.findJapaneseWord(finder, '今、日', 0)?.surface).toBe('今');
            expect(wordFinder.findJapaneseWord(finder, '今、日', 1)).toBeNull();
            expect(wordFinder.findJapaneseWord(finder, '今、日', 2)?.surface).toBe('日');
        });

        describe('the words beside the tapped one', () => {
            /** A token for each of [forms]: `surface`, or `surface:dictionary form`. */
            function buildTokens(forms: string[]): ReadingAidKuromojiTokenEntity[] {
                return forms.map((each) => {
                    const [surface, basicForm = surface] = each.split(':');
                    return new ReadingAidKuromojiTokenEntity(surface, basicForm, '*');
                });
            }

            /** The words found at [offset] of [text], split into [forms]; the tapped one in brackets. */
            async function listWordsAt(text: string, offset: number, forms: string[]): Promise<string[]> {
                const finder = await makeJapaneseFinder({ [text]: buildTokens(forms) });
                const word = buildReadingAidWordFinder().findJapaneseWord(finder, text, offset)!;
                expect(word.words.map((each) => text.slice(each.start, each.start + each.text.length)))
                    .toEqual(word.words.map((each) => each.text));
                return word.words.map((each, i) => {
                    const written = [each.text, ...each.forms].join(':');
                    return i === word.tappedIndex ? `[${written}]` : written;
                });
            }

            it.each([
                [0, ['[気]', 'に', 'なっ:なる', 'て']],
                [2, ['気', 'に', '[なっ:なる]', 'て']],
            ])('気になって tapped at %i: each word, with its dictionary form when it is another', async (offset, words) => {
                expect(await listWordsAt('気になって', offset, ['気', 'に', 'なっ:なる', 'て'])).toEqual(words);
            });

            it('the second of two words alike is the one tapped', async () => {
                expect(await listWordsAt('木木', 1, ['木', '木'])).toEqual(['木', '[木]']);
            });

            it('a word kuromoji knows no dictionary form of has no other form', async () => {
                expect(await listWordsAt('星が', 0, ['星:*', 'が'])).toEqual(['[星]', 'が']);
            });

            it('are seven on each side at most, the nearest', async () => {
                const text = '一二三四五六七八丙九十百千萬億兆京';

                expect(await listWordsAt(text, 8, [...text]))
                    .toEqual([...'二三四五六七八', '[丙]', ...'九十百千萬億兆']);
            });

            it.each(['、', '。', '「', '　', '・'])('stop at %p, on both sides', async (mark) => {
                expect(await listWordsAt(`一${mark}二三四${mark}五`, 3, ['一', mark, '二', '三', '四', mark, '五']))
                    .toEqual(['二', '[三]', '四']);
            });

            it('stop at a character no token covers, and pass over a token the text does not hold', async () => {
                expect(await listWordsAt('一x二三', 2, ['一', '二', '三'])).toEqual(['[二]', '三']);
                expect(await listWordsAt('一二', 0, ['無', '一', '無', '二'])).toEqual(['[一]', '二']);
            });
        });

        it('a token with no reading and no dictionary form (*, or none): the surface, and an empty reading', async () => {
            const finder = await makeJapaneseFinder({
                星: [new ReadingAidKuromojiTokenEntity('星', '*', '*')],
                月: [new ReadingAidKuromojiTokenEntity('月', null, null)],
            });
            const wordFinder = buildReadingAidWordFinder();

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

            const word = buildReadingAidWordFinder().findJapaneseWord(finder, '漢字', 0);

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

            const word = buildReadingAidWordFinder().findJapaneseWord(finder, '行った', 0);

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

            const word = buildReadingAidWordFinder().findJapaneseWord(finder, '行った', 0);

            expect(word?.runs).toEqual([
                new ReadingAidFuriganaRunEntity('行', 'い'),
                new ReadingAidFuriganaRunEntity('く', null),
            ]);
            expect(warnSpy).not.toHaveBeenCalled();
        });
    });
});
