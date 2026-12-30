import kuromoji from '@sglkc/kuromoji';

import { ReadingAidKuromojiTokenEntity } from '@src/features/reading-aid/domain/entities/ReadingAidKuromojiTokenEntity';

/** Where the 教育部 注音 table is served from: the zhuyin Finder loads it. */
export const ZHUYIN_TABLE_PATH = 'dict/taiwan_reading_map.txt';

/** Where the variant characters of the 教育部 table are served from. */
export const VARIANT_TABLE_PATH = 'dict/taiwan_variant_map.txt';

/** Where the rules that read a word by the text around it are served from: the zhuyin Finder loads them. */
export const CONTEXT_TABLE_PATH = 'dict/taiwan_context_rules.txt';

/** Where the longer words the 教育部 table would read another way are served from: the zhuyin Finder loads them. */
export const WORD_TABLE_PATH = 'dict/taiwan_word_readings.txt';

/** Where the CC-CEDICT 漢語拼音 table is served from: the pinyin Finder loads it. */
export const PINYIN_TABLE_PATH = 'dict/zhuyin_reading_map.txt';

/** Where the characters the 教育部 table lacks are served from. */
export const EXTRA_ZHUYIN_TABLE_PATH = 'dict/taiwan_extra_reading_map.txt';

/** Where the variant characters the 教育部 ones lack are served from. */
export const EXTRA_VARIANT_TABLE_PATH = 'dict/taiwan_extra_variant_map.txt';

/** Where the characters the CC-CEDICT table lacks are served from. */
export const EXTRA_PINYIN_TABLE_PATH = 'dict/pinyin_extra_reading_map.txt';

/** Every path the zhuyin Finder loads, in the order it asks for them. */
export const ZHUYIN_FINDER_PATHS: readonly string[] = [
    ZHUYIN_TABLE_PATH, EXTRA_ZHUYIN_TABLE_PATH, VARIANT_TABLE_PATH, EXTRA_VARIANT_TABLE_PATH,
    CONTEXT_TABLE_PATH, WORD_TABLE_PATH,
];

/** Every path the pinyin Finder loads, in the order it asks for them. */
export const PINYIN_FINDER_PATHS: readonly string[] = [PINYIN_TABLE_PATH, EXTRA_PINYIN_TABLE_PATH];

// Every Han character of the BMP's main block, so a table can give "every
// character a reading" without a test listing the characters it draws.
const FIRST_HAN_CODE = 0x4e00;
const LAST_HAN_CODE = 0x9fff;

/** What `fetch` answers for a table: a failed download, or the table's text. */
class FakeTableResponse {
    constructor(readonly ok: boolean, private readonly _text: string = '') {}

    async text(): Promise<string> {
        return this._text;
    }
}

/** kuromoji's tokenizer, which gives the raw tokens of the text [_tokenize] splits. */
class FakeKuromojiLibrary {
    constructor(private readonly _tokenize: (text: string) => ReadingAidKuromojiTokenEntity[]) {}

    tokenize(text: string): Record<string, string>[] {
        return this._tokenize(text).map((token) => {
            const raw: Record<string, string> = { surface_form: token.surfaceForm };
            if (token.basicForm !== null) {
                raw.basic_form = token.basicForm;
            }
            if (token.reading !== null) {
                raw.reading = token.reading;
            }
            return raw;
        });
    }
}

/** kuromoji's builder, which hands its callback [_failure] or [_library]. */
class FakeKuromojiBuilder {
    constructor(private readonly _failure: Error | null, private readonly _library: FakeKuromojiLibrary | null) {}

    build(callback: (err: unknown, tokenizer: unknown) => void): void {
        callback(this._failure, this._library);
    }
}

/**
 * The dictionaries the reading aid fetches, served from memory: the two
 * Chinese tables over `fetch`, the kana dictionary over kuromoji's builder.
 * A path nobody served answers like a failed download.
 *
 * `serveKuromoji` needs the test file to `jest.mock('@sglkc/kuromoji')`.
 */
export class FakeReadingDictionaries {
    /** Called with the path of every `fetch`. */
    readonly fetchMock = jest.fn();

    private readonly _tableTextByPath = new Map<string, string>();

    private _originalFetch: typeof fetch | null = null;

    /** Makes `fetch` answer from the served tables. */
    install(): void {
        this._originalFetch = global.fetch;
        this.fetchMock.mockImplementation(async (path: string) => {
            const text = this._tableTextByPath.get(path);
            return text === undefined
                ? new FakeTableResponse(false)
                : new FakeTableResponse(true, text);
        });
        global.fetch = this.fetchMock;
    }

    /** Gives `fetch` back. */
    restore(): void {
        if (this._originalFetch !== null) {
            global.fetch = this._originalFetch;
            this._originalFetch = null;
        }
    }

    /** The paths fetched so far, in order. */
    get fetchedPaths(): string[] {
        return this.fetchMock.mock.calls.map(([path]) => path as string);
    }

    /** Forgets every served table, so each path fails to download again. */
    clearTables(): void {
        this._tableTextByPath.clear();
    }

    /** Serves [text] as the table at [path]. */
    serveTable(path: string, text: string): void {
        this._tableTextByPath.set(path, text);
    }

    /** Serves a table at [path] that reads [reading] for every Han character. */
    serveEveryHanAs(path: string, reading: string): void {
        const lines: string[] = [];
        for (let code = FIRST_HAN_CODE; code <= LAST_HAN_CODE; code += 1) {
            lines.push(`${String.fromCharCode(code)}\t${reading}`);
        }
        this.serveTable(path, `${lines.join('\n')}\n`);
    }

    /** Makes kuromoji's builder hand back a tokenizer that splits text as [tokenize] says. */
    serveKuromoji(tokenize: (text: string) => ReadingAidKuromojiTokenEntity[]): void {
        const library = new FakeKuromojiLibrary(tokenize);
        jest.mocked(kuromoji.builder).mockImplementation(() => new FakeKuromojiBuilder(null, library) as never);
    }

    /** Makes kuromoji's builder fail to load its dictionary. */
    failKuromoji(): void {
        jest.mocked(kuromoji.builder).mockImplementation(() => new FakeKuromojiBuilder(new Error('dict'), null) as never);
    }
}
