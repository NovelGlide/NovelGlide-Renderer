jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

import kuromoji, { type KuromojiLibraryTokenizer } from '@sglkc/kuromoji';

import { ReadingAidBookScriptEnum } from '@src/features/reading-aid/domain/entities/ReadingAidBookScriptEnum';
import { ReadingAidKuromojiTokenEntity } from '@src/features/reading-aid/domain/entities/ReadingAidKuromojiTokenEntity';
import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
import { FakeReadingDictionaries } from '../../../../support/FakeReadingDictionaries';

/**
 * `ReadingAidDictionaryRepositoryImpl`'s Japanese tokenizer
 * (`src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl.ts`):
 * it keeps the library's tokenizer once built and gives each token back as a
 * `ReadingAidKuromojiTokenEntity`, so the library's snake_case field names
 * appear only where the conversion happens.
 */

/** The library's tokenizer, which gives the same raw tokens for any text. */
class FakeLibraryTokenizer {
    readonly tokenize = jest.fn();

    constructor(raw: Array<Readonly<Record<string, string>>>) {
        this.tokenize.mockReturnValue(raw);
    }
}

/** kuromoji's builder, which hands its callback [_library]. */
class FakeKuromojiBuilder {
    constructor(private readonly _library: KuromojiLibraryTokenizer) {}

    build(callback: (err: unknown, tokenizer: KuromojiLibraryTokenizer) => void): void {
        callback(null, this._library);
    }
}

/** The library's tokenizer, answering [raw] for any text. */
function findLibraryTokenizerOf(raw: Array<Readonly<Record<string, string>>>): KuromojiLibraryTokenizer {
    return new FakeLibraryTokenizer(raw);
}

/** A repository whose tokenizer, built from kuromoji, is [library]. */
async function buildRepositoryOverAsync(
    library: KuromojiLibraryTokenizer,
): Promise<ReadingAidDictionaryRepositoryImpl> {
    jest.mocked(kuromoji.builder).mockImplementation(() => new FakeKuromojiBuilder(library) as never);
    const repository = new ReadingAidDictionaryRepositoryImpl();
    await repository.loadJapaneseTokenizerAsync();
    return repository;
}

describe('ReadingAidDictionaryRepositoryImpl.cutChineseWords', () => {
    const dictionaries = new FakeReadingDictionaries();

    it('cuts with the word list of the script asked for, and not at all before it was loaded', async () => {
        dictionaries.serveWords('今天', '天氣');
        const repository = new ReadingAidDictionaryRepositoryImpl();
        await repository.loadChineseWordListAsync(ReadingAidBookScriptEnum.Hant);

        expect(kuromoji.builder).toHaveBeenLastCalledWith({ dicPath: 'dict/hant' });
        expect(repository.cutChineseWords(ReadingAidBookScriptEnum.Hant, '今天好')).toEqual(['今天', '好']);
        expect(repository.cutChineseWords(ReadingAidBookScriptEnum.Hans, '今天好')).toEqual([]);
    });

    it('characters of two UTF-16 units in a row are words by themselves and never reach kuromoji, which would '
        + 'drop what follows them', async () => {
        dictionaries.serveWords('天氣');
        const repository = new ReadingAidDictionaryRepositoryImpl();
        await repository.loadChineseWordListAsync(ReadingAidBookScriptEnum.Hant);

        expect(repository.cutChineseWords(ReadingAidBookScriptEnum.Hant, '大\u{20B9F}\u{20B9F}天氣'))
            .toEqual(['大', '\u{20B9F}', '\u{20B9F}', '天氣']);
    });
});

describe('ReadingAidDictionaryRepositoryImpl.tokenizeJapanese', () => {
    it('before the tokenizer was built there are no morphemes', () => {
        expect(new ReadingAidDictionaryRepositoryImpl().tokenizeJapanese('食べた')).toEqual([]);
    });

    it('the surface form, basic form and reading are copied from the library token', async () => {
        const repository = await buildRepositoryOverAsync(findLibraryTokenizerOf([
            { surface_form: '食べ', basic_form: '食べる', reading: 'タベ' },
        ]));

        expect(repository.tokenizeJapanese('食べた')).toEqual([new ReadingAidKuromojiTokenEntity('食べ', '食べる', 'タベ')]);
    });

    it('a basic form or reading of "*" is copied as it is', async () => {
        const repository = await buildRepositoryOverAsync(findLibraryTokenizerOf([
            { surface_form: 'あ', basic_form: '*', reading: '*' },
        ]));

        expect(repository.tokenizeJapanese('あ')).toEqual([new ReadingAidKuromojiTokenEntity('あ', '*', '*')]);
    });

    it('a token without a basic form has a null basic form', async () => {
        const repository = await buildRepositoryOverAsync(findLibraryTokenizerOf([
            { surface_form: '走る', reading: 'ハシル' },
        ]));

        expect(repository.tokenizeJapanese('走る')).toEqual([new ReadingAidKuromojiTokenEntity('走る', null, 'ハシル')]);
    });

    it('a token without a reading has a null reading', async () => {
        const repository = await buildRepositoryOverAsync(findLibraryTokenizerOf([
            { surface_form: '走る', basic_form: '走る' },
        ]));

        expect(repository.tokenizeJapanese('走る')).toEqual([new ReadingAidKuromojiTokenEntity('走る', '走る', null)]);
    });

    it('a token with only a surface form has a null basic form and a null reading', async () => {
        const repository = await buildRepositoryOverAsync(findLibraryTokenizerOf([{ surface_form: 'ｘ' }]));

        expect(repository.tokenizeJapanese('ｘ')).toEqual([new ReadingAidKuromojiTokenEntity('ｘ', null, null)]);
    });

    it('every token comes back in order, and each is a ReadingAidKuromojiTokenEntity', async () => {
        const repository = await buildRepositoryOverAsync(findLibraryTokenizerOf([
            { surface_form: '食べ', basic_form: '食べる', reading: 'タベ' },
            { surface_form: 'た', basic_form: 'た', reading: 'タ' },
        ]));

        const tokens = repository.tokenizeJapanese('食べた');

        expect(tokens.map((token) => token.surfaceForm)).toEqual(['食べ', 'た']);
        for (const token of tokens) {
            expect(token).toBeInstanceOf(ReadingAidKuromojiTokenEntity);
        }
    });

    it('the text given is the text the library tokenizes', async () => {
        const library = findLibraryTokenizerOf([]);
        const repository = await buildRepositoryOverAsync(library);

        repository.tokenizeJapanese('今日は');

        expect(library.tokenize).toHaveBeenCalledWith('今日は');
    });
});
