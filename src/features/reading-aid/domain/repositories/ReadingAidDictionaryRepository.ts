import type { ReadingAidKuromojiTokenEntity } from '../entities/ReadingAidKuromojiTokenEntity';

/**
 * Loads the reading aid's dictionaries, served same-origin from the reader
 * server's `dict/` route (CSP `connect-src 'self'`, gotcha #14, #15). Each
 * load rejects with `ReadingAidTableLoadError` when its dictionary cannot be
 * read.
 */
export interface ReadingAidDictionaryRepository {
    /** The text of the Chinese reading table at [tablePath], as the file holds it. */
    loadZhTableTextAsync(tablePath: string): Promise<string>;

    /**
     * Builds the Japanese tokenizer from the kuromoji IPADIC dictionary
     * (~17 MB) and keeps it for {@link tokenizeJapanese}.
     */
    loadJapaneseTokenizerAsync(): Promise<void>;

    /** The morphemes of the Japanese [text], in order; none before the tokenizer was built. */
    tokenizeJapanese(text: string): ReadingAidKuromojiTokenEntity[];
}
