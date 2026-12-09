import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
/**
 * Unit tests for `ReadingAidFuriganaFinder`
 * (src/features/reading-aid/domain/services/ReadingAidFuriganaFinder.ts) — the
 * furigana of Japanese text, from the kuromoji dictionary the Finder loads
 * itself. It takes over what `ReadingAidService`'s Japanese branch did
 * (the same tokens in, the same hiragana readings at the same
 * offsets out; a Japanese word is one group, drawn whole or not at all).
 *
 * Shapes these tests assume:
 * `loadTableAsync()` builds the tokenizer from `dict` (the table is the
 * tokenizer), `receiveTable(table)` takes it, and
 * `findReadingGroups(text, isToneSandhiOn)` answers one
 * `ReadingAidReadingGroupEntity` per kanji-bearing word with a reading, in
 * text order. A group holds one `ReadingAidReadingEntity(start, length,
 * reading)` per kanji run the aligner splits the word into, or one over the
 * whole word when it does not split; `start` counts from the text's start.
 */

jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

import kuromoji from '@sglkc/kuromoji';

import { ReadingAidFuriganaFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidFuriganaFinder';
import { ReadingAidReadingEntity } from '@src/features/reading-aid/domain/entities/ReadingAidReadingEntity';
import { ReadingAidKuromojiTokenEntity } from '@src/features/reading-aid/domain/entities/ReadingAidKuromojiTokenEntity';
import { FakeReadingDictionaries } from '../../../../../support/FakeReadingDictionaries';
import { loadFinderAsync } from '../../../../../support/ReadingFinderFixtures';

/** One word and the katakana reading kuromoji gives it. */
class KuromojiWord {
    constructor(readonly surface: string, readonly reading: string | null) {}
}

const dictionaries = new FakeReadingDictionaries();

/** A Finder over a kuromoji that splits any text into [words], in order. */
async function makeFinder(words: KuromojiWord[]): Promise<ReadingAidFuriganaFinder> {
    dictionaries.serveKuromoji(() => words.map(
        (word) => new ReadingAidKuromojiTokenEntity(word.surface, word.surface, word.reading),
    ));
    const finder = new ReadingAidFuriganaFinder(new ReadingAidDictionaryRepositoryImpl());
    await loadFinderAsync(finder);
    return finder;
}

/** The readings of each group [finder] gives for [text], as `[start, length, reading]`. */
function readGroups(finder: ReadingAidFuriganaFinder, text: string): Array<Array<[number, number, string]>> {
    return finder.findReadingGroups(text, true).map(
        (group) => group.readings.map((reading) => [reading.start, reading.length, reading.reading]),
    );
}

describe('ReadingAidFuriganaFinder', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('loads the kuromoji dictionary from the reader\'s dict folder', async () => {
        await makeFinder([]);

        expect(kuromoji.builder).toHaveBeenCalledWith({ dicPath: 'dict' });
    });

    it('a kanji word gives one group, its katakana reading in hiragana over the whole word', async () => {
        const finder = await makeFinder([new KuromojiWord('漢字', 'カンジ')]);

        expect(readGroups(finder, '漢字')).toEqual([[[0, 2, 'かんじ']]]);
    });

    it('a word of kanji alone does not split: the whole word is one reading (学校)', async () => {
        const finder = await makeFinder([new KuromojiWord('学校', 'ガッコウ')]);

        expect(readGroups(finder, '学校')).toEqual([[[0, 2, 'がっこう']]]);
    });

    it('a word with kana inside gives one group of one reading per kanji run (山川の花鳥)', async () => {
        const finder = await makeFinder([new KuromojiWord('山川の花鳥', 'リクノテン')]);

        expect(readGroups(finder, '山川の花鳥')).toEqual([[[0, 2, 'りく'], [3, 2, 'てん']]]);
    });

    it('each word is placed where it stands in the text, kana-only words between get none', async () => {
        const finder = await makeFinder([
            new KuromojiWord('今日', 'キョウ'),
            new KuromojiWord('は', 'ハ'),
            new KuromojiWord('学校', 'ガッコウ'),
        ]);

        expect(readGroups(finder, '今日は学校')).toEqual([
            [[0, 2, 'きょう']],
            [[3, 2, 'がっこう']],
        ]);
    });

    it('a word that stands twice in the text is placed at each of its places', async () => {
        const finder = await makeFinder([
            new KuromojiWord('山', 'ヤマ'),
            new KuromojiWord('と', 'ト'),
            new KuromojiWord('山', 'ヤマ'),
        ]);

        expect(readGroups(finder, '山と山')).toEqual([
            [[0, 1, 'やま']],
            [[2, 1, 'やま']],
        ]);
    });

    it('a kanji word kuromoji gives no reading gets no group', async () => {
        const finder = await makeFinder([new KuromojiWord('漢字', null)]);

        expect(readGroups(finder, '漢字')).toEqual([]);
    });

    it('a word without kanji gets no group, whatever its reading', async () => {
        const finder = await makeFinder([new KuromojiWord('ひらがな', 'ヒラガナ')]);

        expect(readGroups(finder, 'ひらがな')).toEqual([]);
    });

    it('text kuromoji gives no word for gets no group', async () => {
        const finder = await makeFinder([]);

        expect(readGroups(finder, '漢字')).toEqual([]);
    });

    it('a word of several kanji runs also gives the reading of the whole word (山川の花鳥)', async () => {
        const finder = await makeFinder([new KuromojiWord('山川の花鳥', 'リクノテン')]);

        const [group] = finder.findReadingGroups('山川の花鳥', true);

        expect(group.wholeReading).toEqual(new ReadingAidReadingEntity(0, 5, 'りくのてん'));
    });

    it('a word of one kanji run gives its whole reading over the whole word (学校)', async () => {
        const finder = await makeFinder([new KuromojiWord('学校', 'ガッコウ')]);

        const [group] = finder.findReadingGroups('学校', true);

        expect(group.wholeReading).toEqual(new ReadingAidReadingEntity(0, 2, 'がっこう'));
    });

    it('the whole reading of a word stands where the word stands in the text', async () => {
        const finder = await makeFinder([
            new KuromojiWord('今日', 'キョウ'),
            new KuromojiWord('は', 'ハ'),
            new KuromojiWord('新しい', 'アタラシイ'),
        ]);

        const groups = finder.findReadingGroups('今日は新しい', true);

        expect(groups.map((group) => group.wholeReading)).toEqual([
            new ReadingAidReadingEntity(0, 2, 'きょう'),
            new ReadingAidReadingEntity(3, 3, 'あたらしい'),
        ]);
    });

    it('a word of one kanji run and okurigana gives only the kanji run its reading (新しい: あたら)', async () => {
        const finder = await makeFinder([new KuromojiWord('新しい', 'アタラシイ')]);

        const [group] = finder.findReadingGroups('新しい', true);

        expect(group.readings).toEqual([new ReadingAidReadingEntity(0, 1, 'あたら')]);
    });

    it('a word kuromoji gives that the text does not hold gets no group and does not move the next word', async () => {
        const finder = await makeFinder([
            new KuromojiWord('abc', 'エービーシー'),
            new KuromojiWord('漢字', 'カンジ'),
        ]);

        expect(readGroups(finder, '漢字')).toEqual([[[0, 2, 'かんじ']]]);
    });

    it('kuromoji drops characters after consecutive surrogate pairs: the words after them are still placed where they stand in the text', async () => {
        // What kuromoji gives for "彼は😀😀と言った。今日は晴れ": と言 is lost after the two emoji.
        const finder = await makeFinder([
            new KuromojiWord('彼', 'カレ'),
            new KuromojiWord('は', 'ハ'),
            new KuromojiWord('😀😀', null),
            new KuromojiWord('っ', 'ッ'),
            new KuromojiWord('た', 'タ'),
            new KuromojiWord('。', '。'),
            new KuromojiWord('今日', 'キョウ'),
            new KuromojiWord('は', 'ハ'),
            new KuromojiWord('晴れ', 'ハレ'),
        ]);

        expect(readGroups(finder, '彼は😀😀と言った。今日は晴れ')).toEqual([
            [[0, 1, 'かれ']],
            [[11, 2, 'きょう']],
            [[14, 1, 'は']],
        ]);
    });

    it('before a table was received there are no morphemes and no groups', () => {
        const finder = new ReadingAidFuriganaFinder(new ReadingAidDictionaryRepositoryImpl());

        expect(finder.tokenize('漢字')).toEqual([]);
        expect(finder.findReadingGroups('漢字', true)).toEqual([]);
    });

    it('a dictionary kuromoji cannot build rejects with an error that names it', async () => {
        dictionaries.failKuromoji();

        await expect(new ReadingAidFuriganaFinder(new ReadingAidDictionaryRepositoryImpl()).loadTableAsync()).rejects.toMatchObject({
            name: 'ReadingAidTableLoadError',
            message: 'The reading table kuromoji dictionary could not be loaded',
        });
    });
});
