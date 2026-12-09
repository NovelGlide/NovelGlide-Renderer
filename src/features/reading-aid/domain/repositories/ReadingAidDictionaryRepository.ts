import type { ReadingAidTokenizerRepository } from './ReadingAidTokenizerRepository';

/**
 * Loads the reading aid's dictionaries, served same-origin from the reader
 * server's `dict/` route (CSP `connect-src 'self'`, gotcha #14, #15). Each
 * rejects with `ReadingAidTableLoadError` when its dictionary cannot be
 * read.
 */
export interface ReadingAidDictionaryRepository {
    /** The text of the Chinese reading table at [tablePath], as the file holds it. */
    loadZhTableTextAsync(tablePath: string): Promise<string>;

    /** The Japanese tokenizer, built from the kuromoji IPADIC dictionary (~17 MB). */
    loadJapaneseTokenizerAsync(): Promise<ReadingAidTokenizerRepository>;
}
