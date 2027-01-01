jest.mock('@sglkc/kuromoji', () => ({ builder: jest.fn() }));

import { ReadingAidKuromojiTokenEntity } from '@src/features/reading-aid/domain/entities/ReadingAidKuromojiTokenEntity';
import { ReadingAidReadingEntity } from '@src/features/reading-aid/domain/entities/ReadingAidReadingEntity';
import { ReadingAidFuriganaAligner } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidFuriganaAligner';
import { ReadingAidJaSpokenReadingFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidJaSpokenReadingFinder';
import { FakeReadingDictionaries } from '../../../../../support/FakeReadingDictionaries';
import { buildReadingAidFuriganaFinder } from '../../../../../support/ReadingAidParts';
import { loadFinderAsync } from '../../../../../support/ReadingFinderFixtures';

/**
 * `ReadingAidJaSpokenReadingFinder`: which of a book's Japanese ruby a voice is
 * told, next to the words kuromoji finds in the sentence.
 */

/**
 * What a voice is told of the sentence whose words are [words], each
 * `surface/reading` as kuromoji gives it, under [rubies].
 */
async function tellAsync(words: string, ...rubies: [number, number, string][]): Promise<string[]> {
    const tokens = words.split(' ').filter((word) => word !== '').map((word) => {
        const [surface, reading = '*'] = word.split('/');
        return new ReadingAidKuromojiTokenEntity(surface, surface, reading);
    });
    new FakeReadingDictionaries().serveKuromoji(() => tokens);
    const furiganaFinder = buildReadingAidFuriganaFinder();
    await loadFinderAsync(furiganaFinder);
    const text = tokens.map((token) => token.surfaceForm).join('');
    return new ReadingAidJaSpokenReadingFinder(furiganaFinder, new ReadingAidFuriganaAligner())
        .findSpokenReadings(text, rubies.map((ruby) => new ReadingAidReadingEntity(...ruby)))
        .map(({ start, length, reading }) => `${start}:${text.slice(start, start + length)}=${reading}`);
}

describe('ReadingAidJaSpokenReadingFinder.findSpokenReadings', () => {
    it('tells a reading kuromoji does not give, in the kana the book prints', async () => {
        expect(await tellAsync('この/コノ 宇宙/ウチュウ だ/ダ', [2, 2, 'そら'])).toEqual(['2:宇宙=そら']);
        expect(await tellAsync('本気/ホンキ', [0, 2, 'マジ'])).toEqual(['0:本気=マジ']);
    });

    it.each<[string, string, [number, number, string][]]>([
        ['the same reading', '宇宙/ウチュウ', [[0, 2, 'うちゅう']]],
        ['the same in katakana', '宇宙/ウチュウ', [[0, 2, 'ウチュウ']]],
        ['one over the kanji of a word with kana', '食べる/タベル', [[0, 1, 'た']]],
        ['one over a part of a word', '大人気/ダイニンキ', [[0, 1, 'だい']]],
        ['one per character', '東京/トウキョウ', [[0, 1, 'とう'], [1, 1, 'きょう']]],
        ['one over two words', '物/モノ の/ノ 数/カズ', [[0, 3, 'もののかず']]],
        ['ruby without small kana', '少年/ショウネン', [[0, 2, 'しようねん']]],
        ['づ for ず', '続く/ツヅク', [[0, 1, 'つず']]],
        ['a middle dot between its kana', '東京/トウキョウ', [[0, 2, 'とう・きょう']]],
    ])('tells nothing of %s', async (_, words, rubies) => {
        expect(await tellAsync(words, ...rubies)).toEqual([]);
    });

    it('tells a reading over a word kuromoji does not know', async () => {
        expect(await tellAsync('麤皮/* だ/ダ', [0, 2, 'あらかわ'])).toEqual(['0:麤皮=あらかわ']);
    });

    it('joins ruby over the parts of one word, and keeps that of two words apart', async () => {
        expect(await tellAsync('今日/キョウ', [0, 1, 'こん'], [1, 1, 'にち'])).toEqual(['0:今日=こんにち']);
        expect(await tellAsync('宇宙/ウチュウ 船/フネ', [0, 2, 'そら'], [2, 1, 'せん']))
            .toEqual(['0:宇宙=そら', '2:船=せん']);
    });

    it('leaves out ruby that is not kana', async () => {
        for (const ruby of ['﹅﹅', '・・', 'space', '宇宙', '', 'そらA']) {
            expect(await tellAsync('宇宙/ウチュウ', [0, 2, ruby])).toEqual([]);
        }
    });

    it('leaves out ruby too long to be a reading', async () => {
        expect(await tellAsync('宇宙/ウチュウ', [0, 2, 'そ'.repeat(100)])).toHaveLength(1);
        expect(await tellAsync('宇宙/ウチュウ', [0, 2, 'そ'.repeat(101)])).toEqual([]);
    });

    it('takes punctuation in a word as text', async () => {
        expect(await tellAsync('宇(宙)/ウ(チュウ)', [0, 1, 'う'])).toEqual([]);
    });

    it('tells nothing before the dictionary is loaded', () => {
        const unloaded = new ReadingAidJaSpokenReadingFinder(
            buildReadingAidFuriganaFinder(), new ReadingAidFuriganaAligner(),
        );

        expect(unloaded.findSpokenReadings('宇宙', [new ReadingAidReadingEntity(0, 2, 'そら')])).toEqual([]);
    });
});
