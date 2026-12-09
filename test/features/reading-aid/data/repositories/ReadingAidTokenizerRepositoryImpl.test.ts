import type { KuromojiLibraryTokenizer } from '@sglkc/kuromoji';

import { ReadingAidKuromojiTokenEntity } from '@src/features/reading-aid/domain/entities/ReadingAidKuromojiTokenEntity';
import { ReadingAidTokenizerRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidTokenizerRepositoryImpl';

/**
 * `ReadingAidTokenizerRepositoryImpl` (`src/features/reading-aid/data/repositories/ReadingAidTokenizerRepositoryImpl.ts`): wraps the library's
 * tokenizer and gives each token back as a `ReadingAidKuromojiTokenEntity`, so the library's
 * snake_case field names appear only where the conversion happens.
 */

/** The library's tokenizer, which gives the same raw tokens for any text. */
class FakeLibraryTokenizer {
    readonly tokenize = jest.fn();

    constructor(raw: Array<Readonly<Record<string, string>>>) {
        this.tokenize.mockReturnValue(raw);
    }
}

/** The library's tokenizer, answering [raw] for any text. */
function findLibraryTokenizerOf(raw: Array<Readonly<Record<string, string>>>): KuromojiLibraryTokenizer {
    return new FakeLibraryTokenizer(raw);
}

describe('ReadingAidTokenizerRepositoryImpl', () => {
    it('the surface form, basic form and reading are copied from the library token', () => {
        const tokenizer = new ReadingAidTokenizerRepositoryImpl(findLibraryTokenizerOf([
            { surface_form: '食べ', basic_form: '食べる', reading: 'タベ' },
        ]));

        expect(tokenizer.tokenize('食べた')).toEqual([new ReadingAidKuromojiTokenEntity('食べ', '食べる', 'タベ')]);
    });

    it('a basic form or reading of "*" is copied as it is', () => {
        const tokenizer = new ReadingAidTokenizerRepositoryImpl(findLibraryTokenizerOf([
            { surface_form: 'あ', basic_form: '*', reading: '*' },
        ]));

        expect(tokenizer.tokenize('あ')).toEqual([new ReadingAidKuromojiTokenEntity('あ', '*', '*')]);
    });

    it('a token without a basic form has a null basic form', () => {
        const tokenizer = new ReadingAidTokenizerRepositoryImpl(findLibraryTokenizerOf([
            { surface_form: '走る', reading: 'ハシル' },
        ]));

        expect(tokenizer.tokenize('走る')).toEqual([new ReadingAidKuromojiTokenEntity('走る', null, 'ハシル')]);
    });

    it('a token without a reading has a null reading', () => {
        const tokenizer = new ReadingAidTokenizerRepositoryImpl(findLibraryTokenizerOf([
            { surface_form: '走る', basic_form: '走る' },
        ]));

        expect(tokenizer.tokenize('走る')).toEqual([new ReadingAidKuromojiTokenEntity('走る', '走る', null)]);
    });

    it('a token with only a surface form has a null basic form and a null reading', () => {
        const tokenizer = new ReadingAidTokenizerRepositoryImpl(findLibraryTokenizerOf([{ surface_form: 'ｘ' }]));

        expect(tokenizer.tokenize('ｘ')).toEqual([new ReadingAidKuromojiTokenEntity('ｘ', null, null)]);
    });

    it('every token comes back in order, and each is a ReadingAidKuromojiTokenEntity', () => {
        const tokenizer = new ReadingAidTokenizerRepositoryImpl(findLibraryTokenizerOf([
            { surface_form: '食べ', basic_form: '食べる', reading: 'タベ' },
            { surface_form: 'た', basic_form: 'た', reading: 'タ' },
        ]));

        const tokens = tokenizer.tokenize('食べた');

        expect(tokens.map((token) => token.surfaceForm)).toEqual(['食べ', 'た']);
        for (const token of tokens) {
            expect(token).toBeInstanceOf(ReadingAidKuromojiTokenEntity);
        }
    });

    it('the text given is the text the library tokenizes', () => {
        const library = findLibraryTokenizerOf([]);

        new ReadingAidTokenizerRepositoryImpl(library).tokenize('今日は');

        expect(library.tokenize).toHaveBeenCalledWith('今日は');
    });
});
