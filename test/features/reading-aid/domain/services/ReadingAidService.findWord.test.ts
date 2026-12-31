/**
 * Unit tests for what `ReadingAidService` answers a tap-to-lookup:
 * `findWordAtAsync(text, offset)` (the word a tap falls in, in the language of
 * the lookup) and `isLookupCharacter(char)` (whether a character can start a
 * lookup).
 *
 * Every input and expected word here is the one the `LookupService` tests
 * pinned while the lookup resolved words itself
 * and the resolver's tests pinned for its dictionary
 * loads, now asked of
 * the service. The dictionaries are served from memory
 * (`FakeReadingDictionaries`); the language and the script of the book are
 * the book's `dc:language` and the sections `reportBookScript` was told about.
 *
 * Shapes these tests assume:
 * `ReadingAidWordEntity` has `language`, `words`, `tappedIndex`, `surface`,
 * `reading`, `readingPerChar` and `runs`.
 */

jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

jest.mock('@foliate/overlayer.js', () => ({
    Overlayer: jest.fn(),
}));

import kuromoji from '@sglkc/kuromoji';

import { ReadingAidKuromojiTokenEntity } from '@src/features/reading-aid/domain/entities/ReadingAidKuromojiTokenEntity';
import { ReadingAidFuriganaRunEntity } from '@src/features/reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import { ReadingAidLookupLanguageEnum } from '@src/features/reading-aid/domain/entities/ReadingAidLookupLanguageEnum';
import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { buildReadingAidService } from '../../../../support/ReadingAidParts';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeLanguageReaderRepository } from '../../../../support/FakeLanguageReaderRepository';
import {
    FakeReadingDictionaries, PINYIN_FILE_PATH, ZHUYIN_FILE_PATH,
} from '../../../../support/FakeReadingDictionaries';

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const dictionaries = new FakeReadingDictionaries();

// 注音 as stored for 教育部, and numbered pinyin as stored for CC-CEDICT.
const ZHUYIN_MAP = '銀行\tㄧㄣˊ ㄏㄤˊ\n銀\tㄧㄣˊ\n行\tㄒㄧㄥˊ\n';

/** The reading aid over a book of [language], the way the container builds it. */
function makeReadingAidService(language: string | undefined): ReadingAidService {
    const foliateReaderRepository = new FakeLanguageReaderRepository(language);
    return buildReadingAidService(foliateReaderRepository as never, flutterChannelDataSource as never);
}

/** A section document whose body text is [text]. */
function makeSection(text: string): Document {
    const doc = document.implementation.createHTMLDocument('section');
    doc.body.textContent = text;
    return doc;
}

/** How many times the reading aid has told Flutter a dictionary failed. */
function countErrors(): number {
    return flutterChannelDataSource.sendMock.mock.calls.filter(([route]) => route === 'onReadingAidError').length;
}

/** Kuromoji splits a text as [tokens] says, for the texts it knows; any other text has no token. */
function serveTokens(tokens: Record<string, ReadingAidKuromojiTokenEntity[]>): jest.Mock {
    const tokenize = jest.fn((text: string) => tokens[text] ?? []);
    dictionaries.serveKuromoji(tokenize);
    return tokenize;
}

beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(kuromoji.builder).mockReset();
    dictionaries.install();
    dictionaries.clearFiles();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
    dictionaries.restore();
    jest.restoreAllMocks();
});

describe('ReadingAidService.isLookupCharacter: the characters a lookup can start on', () => {
    const readingAidService = makeReadingAidService(undefined);

    // Every boundary is written as its code point: a look-alike typed in as a glyph hides which one it is.
    it.each([
        ['a Han character', '漢'],
        ['the first character of the Han block, U+3400', String.fromCodePoint(0x3400)],
        ['the last character of the base Han block, U+9FFF', String.fromCodePoint(0x9fff)],
        ['a Yi syllable inside the block, U+A000', String.fromCodePoint(0xa000)],
        ['a private-use character inside the block, U+F8FF', String.fromCodePoint(0xf8ff)],
        ['the first compatibility ideograph, U+F900', String.fromCodePoint(0xf900)],
        ['the last character of the Han block, U+FAFF', String.fromCodePoint(0xfaff)],
        ['a Hangul syllable, U+D55C', String.fromCodePoint(0xd55c)],
        ['a hiragana', 'あ'],
        ['the first hiragana-block character, U+3040', String.fromCodePoint(0x3040)],
        ['the last hiragana-block character, U+309F', String.fromCodePoint(0x309f)],
        ['the first katakana-block character, U+30A0', String.fromCodePoint(0x30a0)],
        ['a katakana', 'ア'],
        ['the prolonged sound mark, ー', 'ー'],
        ['the last katakana-block character, U+30FF', String.fromCodePoint(0x30ff)],
    ])('%s can be looked up', (_label, char) => {
        expect(readingAidService.isLookupCharacter(char)).toBe(true);
    });

    it.each([
        ['a Latin letter', 'h'],
        ['a digit', '1'],
        ['CJK punctuation, ，', '，'],
        ['the ideographic full stop, 。', '。'],
        ['the character before the Han block, U+33FF', String.fromCodePoint(0x33ff)],
        ['the character after the Han block, U+FB00', String.fromCodePoint(0xfb00)],
        ['the character before the hiragana block, U+303F', String.fromCodePoint(0x303f)],
        ['the character after the katakana block, U+3100', String.fromCodePoint(0x3100)],
        ['no character', ''],
    ])('%s cannot be looked up', (_label, char) => {
        expect(readingAidService.isLookupCharacter(char)).toBe(false);
    });
});

describe('ReadingAidService.findWordAtAsync: a Chinese word', () => {
    beforeEach(() => {
        dictionaries.serveReadings(ZHUYIN_FILE_PATH, ZHUYIN_MAP);
        dictionaries.serveWords('銀行');
    });

    it('the tap falls in the word the word list cuts the text into: its start, length, surface '
        + 'and the reading of each character, and no whole-word reading', async () => {
        const word = await makeReadingAidService('zh-Hant').findWordAtAsync('銀行', 0);

        expect(word).toMatchObject({
            language: ReadingAidLookupLanguageEnum.Zh,
            words: [{ start: 0, text: '銀行', forms: [] }],
            tappedIndex: 0,
            surface: '銀行',
            reading: '',
            readingPerChar: ['ㄧㄣˊ', 'ㄏㄤˊ'],
            runs: [],
        });
    });

    it('a tap on the second character of a word finds the same whole word', async () => {
        const word = await makeReadingAidService('zh-Hant').findWordAtAsync('的銀行', 2);

        expect(word).toMatchObject({
            words: [{ start: 0, text: '的' }, { start: 1, text: '銀行' }], tappedIndex: 1, surface: '銀行',
        });
    });

    it('a character no word covers is looked up alone, with the reading the table has for it '
        + 'or an empty one', async () => {
        const readingAidService = makeReadingAidService('zh-Hant');

        const known = await readingAidService.findWordAtAsync('行', 0);
        const unknown = await readingAidService.findWordAtAsync('甲乙', 1);

        expect(known).toMatchObject({ words: [{ start: 0, text: '行' }], surface: '行', readingPerChar: ['ㄒㄧㄥˊ'] });
        expect(unknown).toMatchObject({
            words: [{ start: 0, text: '甲' }, { start: 1, text: '乙' }], tappedIndex: 1, surface: '乙', readingPerChar: [''],
        });
    });

    it('a traditional book looks up in the 教育部 table, whose readings are given as stored', async () => {
        dictionaries.serveReadings(ZHUYIN_FILE_PATH, '行\txing2\n');
        const readingAidService = makeReadingAidService('zh-Hant');
        readingAidService.reportBookScript(makeSection('故事'));

        const word = await readingAidService.findWordAtAsync('行', 0);

        expect(dictionaries.fetchedPaths).toEqual([ZHUYIN_FILE_PATH]);
        expect(word?.readingPerChar).toEqual(['xing2']);
    });

    it('a simplified book looks up in the CC-CEDICT table, whose readings are given as symbol pinyin', async () => {
        dictionaries.serveReadings(PINYIN_FILE_PATH, '行\txing2\n');
        const readingAidService = makeReadingAidService('zh-Hans');
        readingAidService.reportBookScript(makeSection('故事'));

        const word = await readingAidService.findWordAtAsync('行', 0);

        expect(dictionaries.fetchedPaths).toEqual([PINYIN_FILE_PATH]);
        expect(word?.readingPerChar).toEqual(['xíng']);
    });

    it.each([
        ['a book whose script is not yet known', 'zh', null],
        ['a book whose sections have no Han, so far', 'zh', 'Chapter Title 123'],
        ['a traditional book', 'zh-Hant', '故事'],
        ['a bare-zh book of traditional text', 'zh', '故事'],
    ])('%s looks up in the 教育部 table and not the CC-CEDICT one', async (_label, language, sectionText) => {
        const readingAidService = makeReadingAidService(language);
        if (sectionText !== null) {
            readingAidService.reportBookScript(makeSection(sectionText));
        }

        await readingAidService.findWordAtAsync('行', 0);

        expect(dictionaries.fetchedPaths).toEqual([ZHUYIN_FILE_PATH]);
    });

    it('a bare-zh book whose section has a simplified-only character looks up in the CC-CEDICT table', async () => {
        dictionaries.serveReadings(PINYIN_FILE_PATH, '行\txing2\n');
        const readingAidService = makeReadingAidService('zh');
        readingAidService.reportBookScript(makeSection('说得好'));

        await readingAidService.findWordAtAsync('行', 0);

        expect(dictionaries.fetchedPaths).toEqual([PINYIN_FILE_PATH]);
    });

    it('a table is downloaded once however many taps look in it, one after another or at once', async () => {
        const readingAidService = makeReadingAidService('zh-Hant');

        await readingAidService.findWordAtAsync('銀行', 0);
        await Promise.all([readingAidService.findWordAtAsync('銀行', 1), readingAidService.findWordAtAsync('行', 0)]);
        await readingAidService.findWordAtAsync('銀行', 0);

        expect(dictionaries.fetchedPaths).toEqual([ZHUYIN_FILE_PATH]);
    });

    it.each([
        ['zh-Hant', '故事', 'dict/hant'],
        ['zh-Hans', '说得好', 'dict/hans'],
    ])('a %s book loads the word list of its script once, and no kana dictionary', async (language, sectionText, folder) => {
        dictionaries.serveReadings(PINYIN_FILE_PATH, '行\txing2\n');
        const readingAidService = makeReadingAidService(language);
        readingAidService.reportBookScript(makeSection(sectionText));

        await Promise.all([readingAidService.findWordAtAsync('銀行', 0), readingAidService.findWordAtAsync('銀行', 1)]);
        await readingAidService.findWordAtAsync('銀行', 0);

        expect(jest.mocked(kuromoji.builder).mock.calls).toEqual([[{ dicPath: folder }]]);
        expect(countErrors()).toBe(0);
    });

    it('with the aid off, a lookup downloads only the table its book needs, never the other', async () => {
        dictionaries.serveReadings(PINYIN_FILE_PATH, '行\txing2\n');
        const readingAidService = makeReadingAidService('zh-Hans');
        readingAidService.reportBookScript(makeSection('故事'));

        await readingAidService.findWordAtAsync('行', 0);

        expect(dictionaries.fetchedPaths).not.toContain(ZHUYIN_FILE_PATH);
    });
});

describe('ReadingAidService.findWordAtAsync: a Chinese table that cannot be loaded', () => {
    beforeEach(() => {
        dictionaries.serveWords();
    });

    it('a word list that cannot be loaded: the tapped character alone with its reading, one error for two taps', async () => {
        dictionaries.serveReadings(ZHUYIN_FILE_PATH, ZHUYIN_MAP);
        dictionaries.failKuromoji();
        const readingAidService = makeReadingAidService('zh-Hant');

        await readingAidService.findWordAtAsync('銀行', 0);
        const word = await readingAidService.findWordAtAsync('銀行', 1);

        expect(word).toMatchObject({ words: [{ start: 1, text: '行' }], surface: '行', readingPerChar: ['ㄏㄤˊ'] });
        expect(countErrors()).toBe(1);
    });

    it('a table the server refuses: the tapped character alone, no reading, one error', async () => {
        const word = await makeReadingAidService('zh-Hant').findWordAtAsync('甲乙', 1);

        expect(word).toMatchObject({
            language: ReadingAidLookupLanguageEnum.Zh,
            words: [{ start: 1, text: '乙', forms: [] }],
            tappedIndex: 0,
            surface: '乙',
            readingPerChar: [],
            runs: [],
        });
        expect(countErrors()).toBe(1);
    });

    it('a download that throws: the tapped character alone, no reading, one error', async () => {
        dictionaries.fetchMock.mockRejectedValue(new Error('network failure'));

        const word = await makeReadingAidService('zh').findWordAtAsync('甲乙', 0);

        expect(word).toMatchObject({ words: [{ start: 0, text: '甲' }], surface: '甲', readingPerChar: [] });
        expect(countErrors()).toBe(1);
    });
});

describe('ReadingAidService.findWordAtAsync: a Japanese word', () => {
    it('a word with a dictionary form: the dictionary form is the surface, over the span '
        + 'the tapped form had, with the whole-word reading of the tapped form', async () => {
        serveTokens({
            食べる: [
                new ReadingAidKuromojiTokenEntity('食べ', '食べる', 'タベ'),
                new ReadingAidKuromojiTokenEntity('る', 'る', 'ル'),
            ],
        });

        const word = await makeReadingAidService('ja').findWordAtAsync('食べる', 0);

        expect(word).toMatchObject({
            language: ReadingAidLookupLanguageEnum.Ja,
            words: [{ start: 0, text: '食べ', forms: ['食べる'] }, { start: 2, text: 'る', forms: [] }],
            tappedIndex: 0,
            surface: '食べる',
            reading: 'タベ',
            readingPerChar: [],
        });
    });

    it('kuromoji knows no dictionary form (*): the surface form is the surface', async () => {
        serveTokens({ あ: [new ReadingAidKuromojiTokenEntity('あ', '*', 'ア')] });

        const word = await makeReadingAidService('ja').findWordAtAsync('あ', 0);

        expect(word).toMatchObject({ language: ReadingAidLookupLanguageEnum.Ja, surface: 'あ' });
    });

    it('kuromoji drops characters after consecutive surrogate pairs, so no token covers the tapped character: no word, and no error', async () => {
        serveTokens({ 漢字テスト: [new ReadingAidKuromojiTokenEntity('漢字', '漢字', 'カンジ')] });

        const word = await makeReadingAidService('ja').findWordAtAsync('漢字テスト', 4);

        expect(word).toBeNull();
        expect(countErrors()).toBe(0);
    });

    it('a kana tapped in a Chinese book is a Japanese lookup: the dictionary form of the kana, '
        + 'language ja, from kuromoji', async () => {
        serveTokens({ あ: [new ReadingAidKuromojiTokenEntity('あ', 'ある', 'ア')] });

        const word = await makeReadingAidService('zh-Hant').findWordAtAsync('あ', 0);

        expect(word).toMatchObject({ language: ReadingAidLookupLanguageEnum.Ja, surface: 'ある' });
        expect(kuromoji.builder).toHaveBeenCalledTimes(1);
        expect(dictionaries.fetchedPaths).toEqual([]);
    });

    it('a Han character tapped in a Japanese book is a Japanese lookup', async () => {
        serveTokens({ 漢字: [new ReadingAidKuromojiTokenEntity('漢字', '漢字', 'カンジ')] });

        const word = await makeReadingAidService('ja').findWordAtAsync('漢字', 0);

        expect(word).toMatchObject({ language: ReadingAidLookupLanguageEnum.Ja, surface: '漢字', reading: 'カンジ' });
    });

    it('a conjugated word: its runs pair the dictionary form with the dictionary form\'s own '
        + 'reading, while the reading stays the tapped form\'s', async () => {
        serveTokens({
            食べた: [
                new ReadingAidKuromojiTokenEntity('食べ', '食べる', 'タベ'),
                new ReadingAidKuromojiTokenEntity('た', 'た', 'タ'),
            ],
            食べる: [new ReadingAidKuromojiTokenEntity('食べる', null, 'タベル')],
        });

        const word = await makeReadingAidService('ja').findWordAtAsync('食べた', 0);

        expect(word).toMatchObject({
            surface: '食べる',
            reading: 'タベ',
            runs: [new ReadingAidFuriganaRunEntity('食', 'た'), new ReadingAidFuriganaRunEntity('べる', null)],
        });
    });

    it('a word with no dictionary form is read once: its own reading pairs with its own surface', async () => {
        const tokenize = serveTokens({
            食べる: [new ReadingAidKuromojiTokenEntity('食べる', '*', 'タベル')],
        });

        const word = await makeReadingAidService('ja').findWordAtAsync('食べる', 0);

        expect(word).toMatchObject({
            surface: '食べる',
            reading: 'タベル',
            runs: [new ReadingAidFuriganaRunEntity('食', 'た'), new ReadingAidFuriganaRunEntity('べる', null)],
        });
        expect(tokenize).toHaveBeenCalledTimes(1);
    });

    it('a dictionary form kuromoji cannot read: no runs, and a warning that names no text', async () => {
        serveTokens({
            走っ: [new ReadingAidKuromojiTokenEntity('走っ', '走る', 'ハシッ')],
            走る: [new ReadingAidKuromojiTokenEntity('走る', null, '*')],
        });

        const word = await makeReadingAidService('ja').findWordAtAsync('走っ', 0);

        expect(word).toMatchObject({ surface: '走る', reading: 'ハシッ', runs: [] });
        expect(console.warn).toHaveBeenCalledTimes(1);
        const [message] = (console.warn as jest.Mock).mock.calls[0] as [string];
        expect(message).not.toMatch(/[㐀-鿿豈-﫿぀-ゟ゠-ヿ]/);
    });

    it('kuromoji is built once however many lookups use it, one after another or at once', async () => {
        serveTokens({ 食べる: [new ReadingAidKuromojiTokenEntity('食べる', '食べる', 'タベル')] });
        const readingAidService = makeReadingAidService('ja');

        await readingAidService.findWordAtAsync('食べる', 0);
        await Promise.all([readingAidService.findWordAtAsync('食べる', 1), readingAidService.findWordAtAsync('食べる', 0)]);

        expect(kuromoji.builder).toHaveBeenCalledTimes(1);
    });

    it('a Japanese lookup downloads no Chinese table', async () => {
        serveTokens({ 食べる: [new ReadingAidKuromojiTokenEntity('食べる', '食べる', 'タベル')] });

        await makeReadingAidService('ja').findWordAtAsync('食べる', 0);

        expect(dictionaries.fetchedPaths).toEqual([]);
    });
});

describe('ReadingAidService.findWordAtAsync: a kuromoji dictionary that cannot be built', () => {
    /** Makes kuromoji's builder end as [build] says. */
    function buildKuromojiAs(build: (callback: (err: unknown, library: unknown) => void) => void): void {
        jest.mocked(kuromoji.builder).mockImplementation(() => ({ build }));
    }

    it.each([
        ['calls back with an error', (callback: (err: unknown, library: unknown) => void) => callback(new Error('dict'), null)],
        ['calls back with no tokenizer', (callback: (err: unknown, library: unknown) => void) => callback(null, null)],
        ['throws at once', () => {
            throw new Error('unexpected');
        }],
    ])('a builder that %s: the character alone, one error', async (_label, build) => {
        buildKuromojiAs(build);

        const word = await makeReadingAidService('ja').findWordAtAsync('漢字', 0);

        expect(word?.surface).toBe('漢');
        expect(countErrors()).toBe(1);
    });

    it('a build that fails while the lookup starts it: the error is sent before the tap '
        + 'comes back, and drawing afterwards sends no second one', async () => {
        dictionaries.failKuromoji();
        const readingAidService = makeReadingAidService('ja');

        const lookup = readingAidService.findWordAtAsync('漢字', 0);
        await lookup;
        const errorsAtTapBack = countErrors();
        await readingAidService.findWordAtAsync('漢字', 0);

        expect(errorsAtTapBack).toBe(1);
        expect(countErrors()).toBe(1);
        expect(kuromoji.builder).toHaveBeenCalledTimes(1);
    });
});
