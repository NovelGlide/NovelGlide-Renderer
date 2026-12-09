import kuromoji, { type KuromojiLibraryTokenizer } from '@sglkc/kuromoji';

import { ReadingAidTableLoadException } from '../../domain/exceptions/ReadingAidTableLoadException';
import type { ReadingAidDictionaryRepository } from '../../domain/repositories/ReadingAidDictionaryRepository';
import type { ReadingAidTokenizerRepository } from '../../domain/repositories/ReadingAidTokenizerRepository';
import { ReadingAidZhWordMatcher } from '../../domain/services/ReadingAidZhWordMatcher';
import { ReadingAidTokenizerRepositoryImpl } from './ReadingAidTokenizerRepositoryImpl';

/** Fetches the dictionaries from the reader server's `dict/` route. */
export class ReadingAidDictionaryRepositoryImpl implements ReadingAidDictionaryRepository {
    async loadZhWordMatcherAsync(tablePath: string): Promise<ReadingAidZhWordMatcher> {
        const response = await fetch(tablePath);
        if (!response.ok) {
            throw new ReadingAidTableLoadException(tablePath);
        }
        return ReadingAidZhWordMatcher.createFromMapText(await response.text());
    }

    loadJapaneseTokenizerAsync(): Promise<ReadingAidTokenizerRepository> {
        return new Promise<ReadingAidTokenizerRepository>((resolve, reject) => {
            kuromoji.builder({ dicPath: 'dict' }).build((
                err: unknown,
                library: KuromojiLibraryTokenizer,
            ) => {
                if (err || !library) {
                    reject(new ReadingAidTableLoadException('kuromoji dictionary'));
                    return;
                }
                resolve(new ReadingAidTokenizerRepositoryImpl(library));
            });
        });
    }
}
