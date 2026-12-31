import kuromoji, { type KuromojiLibraryTokenizer } from '@sglkc/kuromoji';

import type { ReadingAidBookScriptEnum } from '../../domain/entities/ReadingAidBookScriptEnum';
import { ReadingAidKuromojiTokenEntity } from '../../domain/entities/ReadingAidKuromojiTokenEntity';
import type { ReadingAidZhReadingFileEntity } from '../../domain/entities/ReadingAidZhReadingFileEntity';
import { ReadingAidTableLoadError } from '../../domain/exceptions/ReadingAidTableLoadError';
import type { ReadingAidDictionaryRepository } from '../../domain/repositories/ReadingAidDictionaryRepository';
import { ReadingAidZhReadingFileDto } from '../data_transfer_objects/ReadingAidZhReadingFileDto';

// Where the Japanese dictionary is served; a Chinese word list is in the folder of its script.
const DICTIONARY_PATH = 'dict';

/** A character of two UTF-16 units. */
const TWO_UNIT_CHARACTER_PATTERN = /([\u{10000}-\u{10FFFF}])/u;

/**
 * Fetches the dictionaries from the reader server's `dict/` route, and keeps
 * `@sglkc/kuromoji`'s tokenizers once they are built, one for Japanese and one
 * for each Chinese word list. The library names its
 * token fields in snake_case, a format it owns: this is the one place those
 * names appear.
 */
export class ReadingAidDictionaryRepositoryImpl implements ReadingAidDictionaryRepository {
    // The tokenizer built from the kuromoji dictionary; none until it is built.
    private _kuromojiTokenizer: KuromojiLibraryTokenizer | null = null;

    // The tokenizers built from the Chinese word lists.
    private readonly _tokenizerByScript = new Map<
        ReadingAidBookScriptEnum, KuromojiLibraryTokenizer
    >();

    async loadZhReadingFileAsync(filePath: string): Promise<ReadingAidZhReadingFileEntity> {
        const response = await fetch(filePath);
        const file = response.ok ? ReadingAidZhReadingFileDto.parse(await response.json()) : null;
        if (file === null) {
            throw new ReadingAidTableLoadError(filePath);
        }
        return file.toEntity();
    }

    async loadJapaneseTokenizerAsync(): Promise<void> {
        this._kuromojiTokenizer = await this._buildTokenizerAsync(DICTIONARY_PATH);
    }

    async loadChineseWordListAsync(script: ReadingAidBookScriptEnum): Promise<void> {
        this._tokenizerByScript.set(
            script, await this._buildTokenizerAsync(`${DICTIONARY_PATH}/${script}`),
        );
    }

    /** The tokenizer of the packed files in [folder]. */
    private _buildTokenizerAsync(folder: string): Promise<KuromojiLibraryTokenizer> {
        return new Promise((resolve, reject) => {
            kuromoji.builder({ dicPath: folder }).build((
                err: unknown,
                library: KuromojiLibraryTokenizer,
            ) => {
                if (err || !library) {
                    reject(new ReadingAidTableLoadError(`kuromoji files of ${folder}`));
                    return;
                }
                resolve(library);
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

    cutChineseWords(script: ReadingAidBookScriptEnum, text: string): string[] {
        const tokenizer = this._tokenizerByScript.get(script);
        return tokenizer === undefined
            ? []
            // kuromoji drops characters after two of two UTF-16 units in a row. No word
            // list holds one, so each is a word by itself and never reaches it.
            : text.split(TWO_UNIT_CHARACTER_PATTERN).flatMap((part, index) => (index % 2 === 1
                ? [part]
                : tokenizer.tokenize(part).map((raw) => raw.surface_form)));
    }
}
