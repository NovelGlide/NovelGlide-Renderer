import kuromoji, { type KuromojiLibraryTokenizer } from '@sglkc/kuromoji';

import { ReadingAidTableLoadError } from '../../domain/exceptions/ReadingAidTableLoadError';
import type { ReadingAidDictionaryRepository } from '../../domain/repositories/ReadingAidDictionaryRepository';
import type { ReadingAidTokenizerRepository } from '../../domain/repositories/ReadingAidTokenizerRepository';
import { ReadingAidTokenizerRepositoryImpl } from './ReadingAidTokenizerRepositoryImpl';

/** Fetches the dictionaries from the reader server's `dict/` route. */
export class ReadingAidDictionaryRepositoryImpl implements ReadingAidDictionaryRepository {
    async loadZhTableTextAsync(tablePath: string): Promise<string> {
        const response = await fetch(tablePath);
        if (!response.ok) {
            throw new ReadingAidTableLoadError(tablePath);
        }
        return response.text();
    }

    loadJapaneseTokenizerAsync(): Promise<ReadingAidTokenizerRepository> {
        return new Promise<ReadingAidTokenizerRepository>((resolve, reject) => {
            kuromoji.builder({ dicPath: 'dict' }).build((
                err: unknown,
                library: KuromojiLibraryTokenizer,
            ) => {
                if (err || !library) {
                    reject(new ReadingAidTableLoadError('kuromoji dictionary'));
                    return;
                }
                resolve(new ReadingAidTokenizerRepositoryImpl(library));
            });
        });
    }
}
