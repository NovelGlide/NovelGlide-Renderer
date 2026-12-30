import kuromoji from '@sglkc/kuromoji';

import { ReadingAidKuromojiTokenEntity } from '@src/features/reading-aid/domain/entities/ReadingAidKuromojiTokenEntity';

/** Where the 注音 reading file is served from: the zhuyin Finder loads it. */
export const ZHUYIN_FILE_PATH = 'dict/taiwan-zhuyin.json';

/** Where the 漢語拼音 reading file is served from: the pinyin Finder loads it. */
export const PINYIN_FILE_PATH = 'dict/hanyu-pinyin.json';

/** The tables of a reading file besides its readings; one left out is ''. */
interface ReadingFileTables {
    readonly variants?: string;
    readonly contextRules?: string;
    readonly wordReadings?: string;
}

// Every Han character of the BMP's main block, so a table can give "every
// character a reading" without a test listing the characters it draws.
const FIRST_HAN_CODE = 0x4e00;
const LAST_HAN_CODE = 0x9fff;

/** What `fetch` answers for a reading file: a failed download, or the file's JSON. */
class FakeFileResponse {
    constructor(readonly ok: boolean, private readonly _file: unknown = null) {}

    async json(): Promise<unknown> {
        return this._file;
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
 * Chinese reading files over `fetch`, the kana dictionary over kuromoji's builder.
 * A path nobody served answers like a failed download.
 *
 * `serveKuromoji` needs the test file to `jest.mock('@sglkc/kuromoji')`.
 */
export class FakeReadingDictionaries {
    /** Called with the path of every `fetch`. */
    readonly fetchMock = jest.fn();

    private readonly _fileByPath = new Map<string, unknown>();

    private _originalFetch: typeof fetch | null = null;

    /** Makes `fetch` answer from the served files. */
    install(): void {
        this._originalFetch = global.fetch;
        this.fetchMock.mockImplementation(async (path: string) => {
            const file = this._fileByPath.get(path);
            return file === undefined ? new FakeFileResponse(false) : new FakeFileResponse(true, file);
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

    /** Forgets every served file, so each path fails to download again. */
    clearFiles(): void {
        this._fileByPath.clear();
    }

    /** Serves a reading file at [path] with [readings] as its readings, and [tables]. */
    serveReadings(path: string, readings: string, tables: ReadingFileTables = {}): void {
        this.serveFile(path, {
            format: 1,
            readings,
            variants: tables.variants ?? '',
            contextRules: tables.contextRules ?? '',
            wordReadings: tables.wordReadings ?? '',
        });
    }

    /** Serves [file] as the JSON at [path], whatever it holds. */
    serveFile(path: string, file: unknown): void {
        this._fileByPath.set(path, file);
    }

    /** Serves a reading file at [path] that reads [reading] for every Han character. */
    serveEveryHanAs(path: string, reading: string): void {
        const lines: string[] = [];
        for (let code = FIRST_HAN_CODE; code <= LAST_HAN_CODE; code += 1) {
            lines.push(`${String.fromCharCode(code)}\t${reading}`);
        }
        this.serveReadings(path, `${lines.join('\n')}\n`);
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
