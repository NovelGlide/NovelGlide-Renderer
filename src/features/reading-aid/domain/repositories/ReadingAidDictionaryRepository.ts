import type { ReadingAidZhWordMatcher } from '../services/ReadingAidZhWordMatcher';
import type { ReadingAidTokenizerRepository } from './ReadingAidTokenizerRepository';

/**
 * Loads the reading aid's dictionaries, served same-origin from the reader
 * server's `dict/` route (CSP `connect-src 'self'`, gotcha #14, #15). Each
 * rejects with `ReadingAidTableLoadException` when its dictionary cannot be
 * read.
 */
export interface ReadingAidDictionaryRepository {
    /** The Chinese reading table at [tablePath], as a matcher of its words. */
    loadZhWordMatcherAsync(tablePath: string): Promise<ReadingAidZhWordMatcher>;

    /** The Japanese tokenizer, built from the kuromoji IPADIC dictionary (~17 MB). */
    loadJapaneseTokenizerAsync(): Promise<ReadingAidTokenizerRepository>;
}
