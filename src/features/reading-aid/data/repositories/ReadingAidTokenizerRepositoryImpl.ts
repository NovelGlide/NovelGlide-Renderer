import type { KuromojiLibraryTokenizer } from '@sglkc/kuromoji';

import { ReadingAidKuromojiTokenEntity } from '../../domain/entities/ReadingAidKuromojiTokenEntity';
import type { ReadingAidTokenizerRepository } from '../../domain/repositories/ReadingAidTokenizerRepository';

/**
 * Wraps `@sglkc/kuromoji`'s tokenizer. The library names its token fields in
 * snake_case, a format it owns: this is the one place those names appear.
 */
export class ReadingAidTokenizerRepositoryImpl implements ReadingAidTokenizerRepository {
    private readonly _libraryTokenizer: KuromojiLibraryTokenizer;

    constructor(libraryTokenizer: KuromojiLibraryTokenizer) {
        this._libraryTokenizer = libraryTokenizer;
    }

    tokenize(text: string): ReadingAidKuromojiTokenEntity[] {
        return this._libraryTokenizer.tokenize(text).map((raw) => new ReadingAidKuromojiTokenEntity(
            raw.surface_form,
            'basic_form' in raw ? raw.basic_form : null,
            'reading' in raw ? raw.reading : null,
        ));
    }
}
