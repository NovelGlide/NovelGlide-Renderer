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
 * `surface/reading` as kuromoji gives it (`surface/` for no reading), under [rubies].
 */
function tellAsync(words: string, ...rubies: [number, number, string][]): Promise<string[]> {
    return tellInAsync(words.replace(/\/[^ ]*|( )/g, ''), words, ...rubies);
}

/** {@link tellAsync} of [text], which kuromoji cuts into [words]. */
async function tellInAsync(
    text: string,
    words: string,
    ...rubies: [number, number, string][]
): Promise<string[]> {
    const tokens = words.split(' ').filter((word) => word !== '').map((word) => {
        const [surface, reading = '*'] = word.split('/');
        return new ReadingAidKuromojiTokenEntity(surface, surface, reading === '' ? null : reading);
    });
    new FakeReadingDictionaries().serveKuromoji(() => tokens);
    const furiganaFinder = buildReadingAidFuriganaFinder();
    await loadFinderAsync(furiganaFinder);
    return new ReadingAidJaSpokenReadingFinder(furiganaFinder, new ReadingAidFuriganaAligner())
        .findSpokenReadings(text, rubies.map((ruby) => new ReadingAidReadingEntity(...ruby)))
        .map(({
            start, length, reading, isFromBook,
        }) => `${start}:${text.slice(start, start + length)}=${reading}${isFromBook ? '' : ' (not the book\'s)'}`);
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
        ['one over the end of a word', 'お金/オカネ', [[1, 1, 'かね']]],
        ['one over the last of several kanji in a word', '取り扱い方/トリアツカイカタ', [[4, 1, 'かた']]],
        ['one in a word with a repeat mark', '人々/ヒトビト', [[0, 1, 'ひと']]],
        ['one between words kuromoji does not know', '麤/* 宇宙/ウチュウ 皮/*', [[1, 2, 'うちゅう']]],
        ['one next to ruby that goes on into another word', '食べ物/タベモノ 屋/ヤ', [[0, 1, 'た'], [2, 2, 'ものや']]],
        ['kana over an unknown word in kana', 'ソラ/*', [[0, 2, 'そら']]],
        ['kana over a word in kana that has no reading', 'ソラ/', [[0, 2, 'そら']]],
        ['ぢ for じ', '鼻血/ハナジ', [[0, 2, 'はなぢ']]],
        ['full-size つ for っ', '切手/キッテ', [[0, 2, 'きつて']]],
        ['full-size や for ゃ', '客/キャク', [[0, 1, 'きやく']]],
        ['full-size ゆ for ゅ', '主/シュ', [[0, 1, 'しゆ']]],
        ['one between kana that does not sound as it is written', 'へ/エ 宇宙/ウチュウ は/ワ', [[1, 2, 'うちゅう']]],
        ['one in a word with a plus sign', 'a+宙/a+ソラ', [[2, 1, 'そら']]],
    ])('tells nothing of %s', async (_, words, rubies) => {
        expect(await tellAsync(words, ...rubies)).toEqual([]);
    });

    it('tells a reading over a word kuromoji does not know', async () => {
        expect(await tellAsync('麤皮/* だ/ダ', [0, 2, 'あらかわ'])).toEqual(['0:麤皮=あらかわ']);
    });

    it('tells a reading that only leaves out kana the word is written with', async () => {
        expect(await tellAsync('入り/ハイリ', [0, 1, 'は'])).toEqual(['0:入=は']);
    });

    it('tells a reading without the dots or spaces printed between its kana', async () => {
        expect(await tellAsync('宇宙/ウチュウ', [0, 2, 'そ・ ら'])).toEqual(['0:宇宙=そら']);
    });

    it('joins ruby over the parts of one word of several', async () => {
        expect(await tellAsync('この/コノ 宇宙/ウチュウ', [2, 1, 'そ'], [3, 1, 'ら'])).toEqual(['2:宇宙=そら']);
    });

    it('keeps apart ruby with kana of the word between', async () => {
        expect(await tellAsync('食べ物/タベモノ', [0, 1, 'く'], [2, 1, 'もの'])).toEqual(['0:食=く', '2:物=もの']);
    });

    it('joins ruby over the parts of one word, and keeps that of two words apart', async () => {
        expect(await tellAsync('今日/キョウ', [0, 1, 'こん'], [1, 1, 'にち'])).toEqual(['0:今日=こんにち']);
        expect(await tellAsync('宇宙/ウチュウ 船/フネ', [0, 2, 'そら'], [2, 1, 'せん']))
            .toEqual(['0:宇宙=そら', '2:船=せん']);
    });

    it('leaves out ruby that is not kana', async () => {
        for (const ruby of ['﹅﹅', '・・', 'ヽ', 'ヽヽ', 'ゝ', 'ーー', 'space', '宇宙', '', 'そらA', 'Aそら']) {
            expect(await tellAsync('宇宙/ウチュウ', [0, 2, ruby])).toEqual([]);
        }
    });

    it('leaves out ruby too long to be a reading', async () => {
        expect(await tellAsync('宇宙/ウチュウ', [0, 2, 'そ'.repeat(100)])).toHaveLength(1);
        expect(await tellAsync('宇宙/ウチュウ', [0, 2, 'そ'.repeat(101)])).toEqual([]);
    });

    it('tells the ruby of a sentence kuromoji loses characters of', async () => {
        const text = '😀😀」と宇宙';
        const words = '😀😀/* 宇宙/ウチュウ';

        expect(await tellInAsync(text, words, [5, 1, 'と'], [6, 2, 'そら'])).toEqual(['5:と=と', '6:宇宙=そら']);
        expect(await tellInAsync(text, words, [6, 2, 'うちゅう'])).toEqual([]);
        // A word that isn't in the text at all.
        expect(await tellInAsync('宇宙', '海原/ウナバラ 宇宙/ウチュウ', [0, 2, 'うちゅう'])).toEqual([]);
        // Ruby that reaches past the last word kuromoji gives.
        expect(await tellInAsync('宇宙船', '宇宙/ウチュウ', [0, 3, 'ふね'])).toEqual(['0:宇宙船=ふね']);
    });

    it('takes punctuation in a word as text', async () => {
        expect(await tellAsync('宇(宙)/ウ(チュウ)', [0, 1, 'う'])).toEqual([]);
        expect(await tellAsync('そ.ら/*', [0, 1, 'そ'])).toEqual([]);
    });

    it('tells nothing before the dictionary is loaded', () => {
        const unloaded = new ReadingAidJaSpokenReadingFinder(
            buildReadingAidFuriganaFinder(), new ReadingAidFuriganaAligner(),
        );

        expect(unloaded.findSpokenReadings('宇宙', [new ReadingAidReadingEntity(0, 2, 'そら')])).toEqual([]);
    });
});
