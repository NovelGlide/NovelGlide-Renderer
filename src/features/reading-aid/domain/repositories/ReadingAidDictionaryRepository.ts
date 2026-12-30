import type { ReadingAidKuromojiTokenEntity } from '../entities/ReadingAidKuromojiTokenEntity';
import type { ReadingAidZhReadingFileEntity } from '../entities/ReadingAidZhReadingFileEntity';

/**
 * Loads the reading aid's dictionaries, served same-origin from the reader
 * server's `dict/` route (CSP `connect-src 'self'`, gotcha #14, #15). Each
 * load rejects with `ReadingAidTableLoadError` when its dictionary cannot be
 * read.
 */
export interface ReadingAidDictionaryRepository {
    /** The Chinese reading file at [filePath], which the host downloaded. */
    loadZhReadingFileAsync(filePath: string): Promise<ReadingAidZhReadingFileEntity>;

    /**
     * Builds the Japanese tokenizer from the kuromoji IPADIC dictionary
     * (~17 MB) and keeps it for {@link tokenizeJapanese}.
     */
    loadJapaneseTokenizerAsync(): Promise<void>;

    /** The morphemes of the Japanese [text], in order; none before the tokenizer was built. */
    tokenizeJapanese(text: string): ReadingAidKuromojiTokenEntity[];
}
