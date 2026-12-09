import kuromoji, { type KuromojiLibraryTokenizer } from '@sglkc/kuromoji';

import { ReadingAidKuromojiTokenEntity } from '../../domain/entities/ReadingAidKuromojiTokenEntity';
import { ReadingAidTableLoadError } from '../../domain/exceptions/ReadingAidTableLoadError';
import type { ReadingAidDictionaryRepository } from '../../domain/repositories/ReadingAidDictionaryRepository';

/**
 * Fetches the dictionaries from the reader server's `dict/` route, and keeps
 * `@sglkc/kuromoji`'s tokenizer once it is built. The library names its
 * token fields in snake_case, a format it owns: this is the one place those
 * names appear.
 */
export class ReadingAidDictionaryRepositoryImpl implements ReadingAidDictionaryRepository {
    // The tokenizer built from the kuromoji dictionary; none until it is built.
    private _kuromojiTokenizer: KuromojiLibraryTokenizer | null = null;

    async loadZhTableTextAsync(tablePath: string): Promise<string> {
        const response = await fetch(tablePath);
        if (!response.ok) {
            throw new ReadingAidTableLoadError(tablePath);
        }
        return response.text();
    }

    loadJapaneseTokenizerAsync(): Promise<void> {
        return new Promise<void>((resolve, reject) => {
            kuromoji.builder({ dicPath: 'dict' }).build((
                err: unknown,
                library: KuromojiLibraryTokenizer,
            ) => {
                if (err || !library) {
                    reject(new ReadingAidTableLoadError('kuromoji dictionary'));
                    return;
                }
                this._kuromojiTokenizer = library;
                resolve();
            });
        });
    }

    tokenizeJapanese(text: string): ReadingAidKuromojiTokenEntity[] {
        if (this._kuromojiTokenizer === null) {
            return [];
        }
        return this._kuromojiTokenizer.tokenize(text)
            .map((raw) => new ReadingAidKuromojiTokenEntity(
                raw.surface_form,
                'basic_form' in raw ? raw.basic_form : null,
                'reading' in raw ? raw.reading : null,
            ));
    }
}
