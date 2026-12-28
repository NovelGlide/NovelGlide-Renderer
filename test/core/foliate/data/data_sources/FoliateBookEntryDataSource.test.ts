// `FoliateBookEntryDataSource` test coverage.
//
// **What this file pins.** The loader is the only way book content reaches
// foliate: the file list fetched once, `getSize` answered from it without a
// request, every name requested whether listed or not, a 404 answered null,
// one entry per request and never the whole book — and, once a book is built, a
// refused SECTION document answered with a blank page and its cause kept for
// that book, while a refused resource (stylesheet, image) is only emptied; a
// refused section parsed for search (`createDocument`) parses as that blank
// page too, in the section's own media type.
//
// **Technique.** Decision tables over (status, body) → cause and over
// (section / resource) × (refused / other failure / success) → outcome; the
// fetch is a stub keyed by URL, so every request the loader makes is visible.

import { EPUB } from '@foliate/epub.js';
import { FoliateBookEntryDataSource } from '@src/core/foliate/data/data_sources/FoliateBookEntryDataSource';
import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';
import { FoliateBookEntryLoadError } from '@src/core/foliate/domain/exceptions/FoliateBookEntryLoadError';
import { FoliateChapterLoadFailureCauseEnum } from '@src/core/foliate/domain/entities/FoliateChapterLoadFailureCauseEnum';

jest.mock('@foliate/epub.js', () => ({ EPUB: jest.fn() }));

/** Tells whether a promise has settled yet, a rejection counting as settled. */
class SettleWatcher {
    isSettled = false;

    async watchAsync(pending: Promise<unknown>): Promise<void> {
        await Promise.allSettled([pending]);
        this.isSettled = true;
    }
}

/** A section of the book foliate parsed: its file name, and how it parses itself for a search or a TOC lookup. */
class SectionStub {
    constructor(readonly id: string, readonly createDocument?: () => Promise<Document>) {}
}

/** A file the book's manifest lists. */
class ResourceItemStub {
    constructor(readonly href: string, readonly mediaType: string) {}
}

/** The book's manifest, which finds the one item it lists by its href; its spine names none. */
class ResourcesStub {
    spine: never[] = [];

    constructor(private readonly _item?: ResourceItemStub) {}

    getItemByHref(href: string): ResourceItemStub | undefined {
        return href === this._item?.href ? this._item : undefined;
    }
}

/** What the book foliate's `EPUB` builds holds that the loader reads. */
class BookStub {
    readonly transformTarget = new EventTarget();

    constructor(readonly sections: SectionStub[], readonly resources: ResourcesStub = new ResourcesStub()) {}
}

/** The detail of foliate's `data` event: the data a resource loaded as, which a listener may replace. */
class DataEventDetail {
    readonly type = 'text/css';

    constructor(public data: unknown) {}
}

class StubResponse {
    readonly ok: boolean;

    constructor(readonly status: number, private readonly _body: string) {
        this.ok = status >= 200 && status < 300;
    }

    async text(): Promise<string> {
        return this._body;
    }

    async json(): Promise<unknown> {
        return JSON.parse(this._body);
    }

    async blob(): Promise<Blob> {
        return new Blob([this._body]);
    }
}

function respond(status: number, body: string): StubResponse {
    return new StubResponse(status, body);
}

const LISTING = {
    'META-INF/container.xml': 120,
    'OEBPS/content.opf': 900,
    'OEBPS/第一章.xhtml': 4096,
    'OEBPS/style.css': 64,
};

/** URL → response; a URL with no entry answers 404. */
let routes: Record<string, StubResponse>;
const fetchMock = jest.fn(async (url: string) => routes[url] ?? respond(404, ''));

function listRequestedUrls(): string[] {
    return fetchMock.mock.calls.map((call) => call[0]);
}

function buildEntryUrl(name: string): string {
    return `entry?name=${encodeURIComponent(name)}`;
}

async function fetchLoaderAsync(): Promise<FoliateBookEntryDataSource> {
    const loader = new FoliateBookEntryDataSource();
    await loader.fetchListingAsync();
    return loader;
}

beforeEach(() => {
    jest.clearAllMocks();
    routes = { entries: respond(200, JSON.stringify(LISTING)) };
    Object.defineProperty(global, 'fetch', { value: fetchMock, configurable: true, writable: true });
});

describe('fetchListingAsync', () => {
    it('fetches the entry listing once and nothing else', async () => {
        await fetchLoaderAsync();

        expect(listRequestedUrls()).toEqual(['entries']);
    });

    it('fails when the server refuses the listing, carrying its cause', async () => {
        routes.entries = respond(422, JSON.stringify({ cause: 'damaged' }));

        await expect(fetchLoaderAsync()).rejects.toMatchObject({
            name: 'FoliateBookEntryLoadError',
            failureCause: FoliateChapterLoadFailureCauseEnum.Damaged,
        });
    });

    it.each([
        ['an array', '[]'],
        ['null', 'null'],
        ['a non-numeric size', JSON.stringify({ 'a.xhtml': '12' })],
    ])('fails on a listing that is %s rather than opening an empty book', async (_, body) => {
        routes.entries = respond(200, body);

        await expect(fetchLoaderAsync()).rejects.toBeInstanceOf(TypeError);
    });
});

describe('getSize', () => {
    it('answers from the listing synchronously, with no request', async () => {
        const loader = await fetchLoaderAsync();
        fetchMock.mockClear();

        expect(loader.getSize('OEBPS/第一章.xhtml')).toBe(4096);
        expect(loader.getSize('OEBPS/style.css')).toBe(64);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('answers 0 for a name the book does not hold, as foliate\'s zip loader does', async () => {
        const loader = await fetchLoaderAsync();

        expect(loader.getSize('META-INF/encryption.xml')).toBe(0);
    });
});

describe('loadTextAsync / loadBlobAsync', () => {
    it('answers null for a name the server 404s, as foliate\'s zip loader '
        + 'answers a missing file', async () => {
        const loader = await fetchLoaderAsync();
        fetchMock.mockClear();

        await expect(loader.loadTextAsync('META-INF/encryption.xml')).resolves.toBeNull();
        await expect(loader.loadBlobAsync('OEBPS/missing.png')).resolves.toBeNull();
        expect(listRequestedUrls()).toEqual([
            buildEntryUrl('META-INF/encryption.xml'),
            buildEntryUrl('OEBPS/missing.png'),
        ]);
    });

    // Technique: equivalence partitioning — the listing holds only the files
    // the book keeps, so a name outside it may still be in the ZIP (an image
    // only a stylesheet names) and must be asked for.
    it('requests a name the listing lacks, and loads it when the server '
        + 'holds it', async () => {
        routes[buildEntryUrl('OEBPS/unlisted.png')] = respond(200, 'png');
        const loader = await fetchLoaderAsync();

        const blob = await loader.loadBlobAsync('OEBPS/unlisted.png');

        expect(blob?.size).toBe('png'.length);
        expect(loader.getSize('OEBPS/unlisted.png')).toBe(0);
    });

    it('fetches one entry by its percent-encoded ZIP name', async () => {
        routes[buildEntryUrl('OEBPS/第一章.xhtml')] = respond(200, '<p>一</p>');
        const loader = await fetchLoaderAsync();

        await expect(loader.loadTextAsync('OEBPS/第一章.xhtml')).resolves.toBe('<p>一</p>');
        expect(listRequestedUrls()).toEqual([
            'entries',
            'entry?name=OEBPS%2F%E7%AC%AC%E4%B8%80%E7%AB%A0.xhtml',
        ]);
    });

    it('gives a Blob the type asked for, and an empty type when none is — '
        + 'as zip.js left it', async () => {
        routes[buildEntryUrl('OEBPS/style.css')] = respond(200, 'p{}');
        const loader = await fetchLoaderAsync();

        const typed = await loader.loadBlobAsync('OEBPS/style.css', 'text/css');
        const untyped = await loader.loadBlobAsync('OEBPS/style.css');

        expect(typed?.type).toBe('text/css');
        expect(untyped?.type).toBe('');
        expect(untyped?.size).toBe('p{}'.length);
    });

    it.each([
        ['422 with a known cause', 422, JSON.stringify({ cause: 'tooLarge' }), FoliateChapterLoadFailureCauseEnum.TooLarge],
        ['422 with unsupported compression', 422, JSON.stringify({ cause: 'unsupportedCompression' }), FoliateChapterLoadFailureCauseEnum.UnsupportedCompression],
        ['422 with an unreadable book file', 422, JSON.stringify({ cause: 'unreadable' }), FoliateChapterLoadFailureCauseEnum.Unreadable],
        ['422 with an unknown cause', 422, JSON.stringify({ cause: 'melted' }), null],
        ['422 whose body is not JSON', 422, 'nope', null],
        ['422 whose body is JSON null', 422, 'null', null],
        ['503 (the reader closing)', 503, '', null],
        ['500 (a server fault)', 500, '', null],
    ])('a refusal of %s rejects with that cause', async (_, status, body, cause) => {
        routes[buildEntryUrl('OEBPS/第一章.xhtml')] = respond(status as number, body as string);
        const loader = await fetchLoaderAsync();

        const failure = loader.loadTextAsync('OEBPS/第一章.xhtml');

        await expect(failure).rejects.toBeInstanceOf(FoliateBookEntryLoadError);
        await expect(failure).rejects.toMatchObject({ failureCause: cause });
    });

    describe('an entry request whose connection fails', () => {
        const STYLE_URL = buildEntryUrl('OEBPS/style.css');

        it('is sent once more at once, and loads when that one is answered', async () => {
            const loader = await fetchLoaderAsync();
            routes[STYLE_URL] = respond(200, 'p{}');
            fetchMock.mockRejectedValueOnce(new TypeError('Load failed'));

            await expect(loader.loadTextAsync('OEBPS/style.css')).resolves.toBe('p{}');
            expect(listRequestedUrls()).toEqual(['entries', STYLE_URL, STYLE_URL]);
        });

        it('fails when the second one fails too, and is not sent a third time', async () => {
            const loader = await fetchLoaderAsync();
            const second = new TypeError('second');
            fetchMock.mockRejectedValueOnce(new TypeError('first')).mockRejectedValueOnce(second);

            await expect(loader.loadTextAsync('OEBPS/style.css')).rejects.toBe(second);
            expect(listRequestedUrls()).toEqual(['entries', STYLE_URL, STYLE_URL]);
        });

        it('is not sent again when the server refused it, or when it ran out of time', async () => {
            const loader = await fetchLoaderAsync();
            routes[STYLE_URL] = respond(422, '{}');

            await expect(loader.loadTextAsync('OEBPS/style.css')).rejects.toBeInstanceOf(FoliateBookEntryLoadError);
            fetchMock.mockRejectedValueOnce(new DOMException('aborted', 'AbortError'));
            await expect(loader.loadTextAsync('OEBPS/style.css')).rejects.toMatchObject({ name: 'AbortError' });
            expect(listRequestedUrls()).toEqual(['entries', STYLE_URL, STYLE_URL]);
        });
    });

    describe('an entry request the server never answers (gotcha #37)', () => {
        /** A fetch that answers nothing, and rejects only once its signal aborts. */
        function holdAnswerForever(_url: string, init?: RequestInit): Promise<StubResponse> {
            return new Promise(
                (_resolve, reject) => {
                    init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
                },
            );
        }

        afterEach(() => {
            jest.useRealTimers();
        });

        it('is aborted after 30 s and rejects, and not a moment before', async () => {
            const loader = await fetchLoaderAsync();
            jest.useFakeTimers();
            fetchMock.mockImplementationOnce(holdAnswerForever as never);

            const watcher = new SettleWatcher();
            const load = loader.loadTextAsync('OEBPS/第一章.xhtml');
            void watcher.watchAsync(load);

            await jest.advanceTimersByTimeAsync(29_999);
            expect(watcher.isSettled).toBe(false);

            await jest.advanceTimersByTimeAsync(1);
            await expect(load).rejects.toMatchObject({ name: 'AbortError' });
        });

        it('leaves no timer behind once the server answers', async () => {
            routes[buildEntryUrl('OEBPS/style.css')] = respond(200, 'p{}');
            const loader = await fetchLoaderAsync();
            jest.useFakeTimers();

            await expect(loader.loadTextAsync('OEBPS/style.css')).resolves.toBe('p{}');
            expect(jest.getTimerCount()).toBe(0);
        });

        it('leaves no timer behind when the fetch itself rejects', async () => {
            const loader = await fetchLoaderAsync();
            jest.useFakeTimers();
            fetchMock.mockRejectedValueOnce(new TypeError('Load failed'))
                .mockRejectedValueOnce(new TypeError('Load failed'));

            await expect(loader.loadTextAsync('OEBPS/style.css')).rejects.toBeInstanceOf(TypeError);
            expect(jest.getTimerCount()).toBe(0);
        });

        it('is aborted when the headers arrive but the body never does', async () => {
            const loader = await fetchLoaderAsync();
            jest.useFakeTimers();
            fetchMock.mockImplementationOnce((async (_url: string, init?: RequestInit) => ({
                ...respond(200, ''),
                blob: (): Promise<Blob> => new Promise((_resolve, reject) => {
                    init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
                }),
            })) as never);

            const load = loader.loadBlobAsync('OEBPS/第一章.xhtml');
            const outcome = expect(load).rejects.toMatchObject({ name: 'AbortError' });
            await jest.advanceTimersByTimeAsync(30_000);
            await outcome;
            expect(jest.getTimerCount()).toBe(0);
        });

        it('bounds the listing request the same way', async () => {
            jest.useFakeTimers();
            fetchMock.mockImplementationOnce(holdAnswerForever as never);

            const watcher = new SettleWatcher();
            const open = fetchLoaderAsync();
            void watcher.watchAsync(open);

            await jest.advanceTimersByTimeAsync(29_999);
            expect(watcher.isSettled).toBe(false);

            await jest.advanceTimersByTimeAsync(1);
            await expect(open).rejects.toMatchObject({ name: 'AbortError' });
        });
    });
});

/** The foliate `EPUB` the loader builds: `init` gives the book. */
class EpubStub {
    readonly init: jest.Mock;

    constructor(book: unknown) {
        this.init = jest.fn().mockResolvedValue(book);
    }
}

describe('openBookAsync', () => {
    const SECTION = 'OEBPS/第一章.xhtml';
    const RESOURCE = 'OEBPS/style.css';

    let book: BookStub;

    beforeEach(() => {
        book = new BookStub([new SectionStub(SECTION)]);
        jest.mocked(EPUB).mockImplementation(() => new EpubStub(book) as never);
    });

    /**
     * Dispatches foliate's `data` event for [name] on [target] — the current
     * book's by default — and returns its detail, as listeners left it.
     */
    function dispatchData(name: string, data: unknown, target: EventTarget | undefined = book.transformTarget): DataEventDetail {
        const detail = new DataEventDetail(data);
        Object.defineProperty(detail, 'name', { value: name });
        target?.dispatchEvent(new CustomEvent('data', { detail }));
        return detail;
    }

    it('builds and init()s a new EPUB over this loader, and returns it', async () => {
        routes[buildEntryUrl(SECTION)] = respond(200, '<p>一</p>');
        const loader = await fetchLoaderAsync();

        await expect(loader.openBookAsync()).resolves.toBe(book);

        const epubLoader = jest.mocked(EPUB).mock.calls[0][0];
        expect(epubLoader.getSize(SECTION)).toBe(4096);
        await expect(epubLoader.loadText(SECTION)).resolves.toBe('<p>一</p>');
        await expect(epubLoader.loadBlob('OEBPS/missing.png')).resolves.toBeNull();
    });

    it('builds a new EPUB on every call, one per view', async () => {
        const loader = await fetchLoaderAsync();

        await loader.openBookAsync();
        await loader.openBookAsync();

        expect(EPUB).toHaveBeenCalledTimes(2);
    });

    /** Whether [data] is a page with an empty body, parsed as the XHTML a section declares. */
    async function isBlankPageAsync(data: unknown): Promise<boolean> {
        const doc = new DOMParser().parseFromString(
            String(await data),
            'application/xhtml+xml',
        );
        return doc.querySelector('parsererror') === null
            && doc.documentElement.namespaceURI === 'http://www.w3.org/1999/xhtml'
            && doc.body !== null
            && doc.body.childNodes.length === 0;
    }

    it('answers a refused section document with a blank page, and keeps its cause', async () => {
        const loader = await fetchLoaderAsync();
        await loader.openBookAsync();

        const detail = dispatchData(SECTION, Promise.reject(new FoliateBookEntryLoadError(FoliateChapterLoadFailureCauseEnum.Damaged)));

        await expect(isBlankPageAsync(detail.data)).resolves.toBe(true);
        expect(loader.findChapterLoadFailure(book as never, SECTION)).toBe(FoliateChapterLoadFailureCauseEnum.Damaged);
    });

    it('answers a refusal naming no cause with a blank page too, keeping no cause', async () => {
        const loader = await fetchLoaderAsync();
        await loader.openBookAsync();

        const detail = dispatchData(SECTION, Promise.reject(new FoliateBookEntryLoadError(null)));

        await expect(isBlankPageAsync(detail.data)).resolves.toBe(true);
        expect(loader.findChapterLoadFailure(book as never, SECTION)).toBeNull();
    });

    it('warns once, naming the loader, when a section document is refused with no cause', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const loader = await fetchLoaderAsync();
        await loader.openBookAsync();

        await dispatchData(SECTION, Promise.reject(new FoliateBookEntryLoadError(null))).data;

        expect(warn.mock.calls).toEqual([
            ['[FoliateBookEntryDataSource] a section document was refused with no cause and left blank'],
        ]);
    });

    it('warns nothing when a section document is refused with a cause: the cause is kept instead', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const loader = await fetchLoaderAsync();
        await loader.openBookAsync();

        await dispatchData(SECTION, Promise.reject(new FoliateBookEntryLoadError(FoliateChapterLoadFailureCauseEnum.Damaged))).data;

        expect(warn).not.toHaveBeenCalled();
    });

    it('warns once with the cause when a resource is refused and left empty', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const loader = await fetchLoaderAsync();
        await loader.openBookAsync();

        await dispatchData(RESOURCE, Promise.reject(new FoliateBookEntryLoadError(FoliateChapterLoadFailureCauseEnum.TooLarge))).data;

        expect(warn.mock.calls).toEqual([
            ['[FoliateBookEntryDataSource] a resource was refused and left empty:', FoliateChapterLoadFailureCauseEnum.TooLarge],
        ]);
    });

    it('passes a section document that loaded through unchanged, keeping no cause', async () => {
        const loader = await fetchLoaderAsync();
        await loader.openBookAsync();

        const detail = dispatchData(SECTION, '<html><body><p>一</p></body></html>');

        await expect(detail.data).resolves.toBe('<html><body><p>一</p></body></html>');
        expect(loader.findChapterLoadFailure(book as never, SECTION)).toBeNull();
    });

    it('lets a section failure that is not a refusal fail as foliate would', async () => {
        const loader = await fetchLoaderAsync();
        await loader.openBookAsync();
        const defect = new TypeError('network');

        const detail = dispatchData(SECTION, Promise.reject(defect));

        await expect(detail.data).rejects.toBe(defect);
        expect(loader.findChapterLoadFailure(book as never, SECTION)).toBeNull();
    });

    it('forgets a section\'s refusal once a later load of it succeeds', async () => {
        const loader = await fetchLoaderAsync();
        await loader.openBookAsync();
        await dispatchData(SECTION, Promise.reject(new FoliateBookEntryLoadError(FoliateChapterLoadFailureCauseEnum.Unreadable))).data;

        dispatchData(SECTION, '<html></html>');

        expect(loader.findChapterLoadFailure(book as never, SECTION)).toBeNull();
    });

    it('keeps each book\'s refusals to that book — another view\'s book has none', async () => {
        const loader = await fetchLoaderAsync();
        const refusedBook = await loader.openBookAsync();
        book = new BookStub([new SectionStub(SECTION)]);
        const otherBook = await loader.openBookAsync();

        const refusal = Promise.reject(new FoliateBookEntryLoadError(FoliateChapterLoadFailureCauseEnum.TooLarge));
        await dispatchData(SECTION, refusal, refusedBook.transformTarget).data;

        expect(loader.findChapterLoadFailure(refusedBook, SECTION)).toBe(FoliateChapterLoadFailureCauseEnum.TooLarge);
        expect(loader.findChapterLoadFailure(otherBook, SECTION)).toBeNull();
    });

    it('knows no refusal for a book it did not build', async () => {
        const loader = await fetchLoaderAsync();

        expect(loader.findChapterLoadFailure(book as never, SECTION)).toBeNull();
    });

    it('empties a refused resource and keeps no cause — the section still shows', async () => {
        const loader = await fetchLoaderAsync();
        await loader.openBookAsync();

        const detail = dispatchData(RESOURCE, Promise.reject(new FoliateBookEntryLoadError(FoliateChapterLoadFailureCauseEnum.TooLarge)));

        await expect(detail.data).resolves.toBe('');
        expect(loader.findChapterLoadFailure(book as never, RESOURCE)).toBeNull();
    });

    it('lets a resource failure that is not a refusal fail as foliate would', async () => {
        const loader = await fetchLoaderAsync();
        await loader.openBookAsync();
        const defect = new TypeError('defect');

        const detail = dispatchData(RESOURCE, Promise.reject(defect));

        await expect(detail.data).rejects.toBe(defect);
    });

    it('passes a resource that loaded through unchanged', async () => {
        const loader = await fetchLoaderAsync();
        await loader.openBookAsync();

        const detail = dispatchData(RESOURCE, 'p { color: red }');

        await expect(detail.data).resolves.toBe('p { color: red }');
    });

    describe('a section none of whose load comes through (gotcha #33)', () => {
        const BLANK_URL = 'blob:blank';
        const nativeCreateObjectUrl = URL.createObjectURL;
        const createObjectUrl = jest.fn((_blob: Blob) => BLANK_URL);

        /** The book of two sections that load through [load]. */
        function useSections(load: () => Promise<string | null>): void {
            const sections = [SECTION, 'OEBPS/c2.xhtml'].map((id) => Object.assign(new SectionStub(id), { load }));
            book = new BookStub(sections);
        }

        beforeEach(() => {
            URL.createObjectURL = createObjectUrl as never;
            jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        });

        afterEach(() => {
            URL.createObjectURL = nativeCreateObjectUrl;
            jest.mocked(console.warn).mockRestore();
        });

        it.each(['blob:chapter', null])('hands a section that loaded through as it is: %s', async (url) => {
            useSections(async () => url);
            const loader = await fetchLoaderAsync();
            const opened = await loader.openBookAsync();

            await expect(opened.sections[0].load()).resolves.toBe(url);
            expect(loader.hasUnreachableSection(opened, SECTION)).toBe(false);
            expect(loader.findChapterLoadFailure(opened, SECTION)).toBeNull();
            expect(console.warn).not.toHaveBeenCalled();
        });

        it('shows it as a blank page, keeps the cause, and says so of that section alone', async () => {
            useSections(async () => {
                throw new TypeError('entry?name=secret');
            });
            const loader = await fetchLoaderAsync();
            const opened = await loader.openBookAsync();

            await expect(opened.sections[0].load()).resolves.toBe(BLANK_URL);

            expect(loader.findChapterLoadFailure(opened, SECTION)).toBe(FoliateChapterLoadFailureCauseEnum.Unreadable);
            expect(loader.hasUnreachableSection(opened, SECTION)).toBe(true);
            expect(loader.hasUnreachableSection(opened, 'OEBPS/c2.xhtml')).toBe(false);
            expect(createObjectUrl.mock.calls[0][0].type).toBe('application/xhtml+xml');
            expect(createObjectUrl.mock.calls[0][0].size).toBeGreaterThan(0);
        });

        it('says so of the book wrapped to show one page at a time, too', async () => {
            useSections(async () => {
                throw new TypeError('network');
            });
            const loader = await fetchLoaderAsync();
            const opened = await loader.openBookAsync();
            Object.assign(opened, { rendition: { layout: 'pre-paginated' } });
            const shownAlone = new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource()).showAlone(opened);

            await shownAlone.sections[0].load();

            expect(shownAlone).not.toBe(opened);
            expect(loader.hasUnreachableSection(shownAlone, SECTION)).toBe(true);
        });

        it('warns with the name of the error only, never its message', async () => {
            const load = jest.fn(async () => 'blob:chapter')
                .mockRejectedValueOnce(new TypeError('entry?name=secret'))
                .mockRejectedValueOnce('entry?name=secret');
            useSections(load);
            const opened = await (await fetchLoaderAsync()).openBookAsync();

            await opened.sections[0].load();
            await opened.sections[0].load();

            const warning = '[FoliateBookEntryDataSource] a section could not be loaded and was left blank:';
            expect(jest.mocked(console.warn).mock.calls).toEqual([[warning, 'TypeError'], [warning, 'string']]);
        });

        it('makes one blank page for them all', async () => {
            useSections(async () => {
                throw new TypeError('network');
            });
            const opened = await (await fetchLoaderAsync()).openBookAsync();

            await opened.sections[0].load();
            await expect(opened.sections[1].load()).resolves.toBe(BLANK_URL);

            expect(createObjectUrl).toHaveBeenCalledTimes(1);
        });

        it('counts it as reached again once a later load comes through', async () => {
            useSections(jest.fn(async () => 'blob:chapter').mockRejectedValueOnce(new TypeError('network')));
            const loader = await fetchLoaderAsync();
            const opened = await loader.openBookAsync();
            await opened.sections[0].load();

            await expect(opened.sections[0].load()).resolves.toBe('blob:chapter');

            expect(loader.hasUnreachableSection(opened, SECTION)).toBe(false);
        });

        it('knows no unreachable section of a book it did not build', async () => {
            const loader = await fetchLoaderAsync();

            expect(loader.hasUnreachableSection(book as never, SECTION)).toBe(false);
        });
    });

    describe('a section parsed for search or a TOC lookup (createDocument)', () => {
        /** The book's one section, parsing through [createDocument], declared as [mediaType]. */
        function useSection(createDocument: () => Promise<Document>, mediaType = 'application/xhtml+xml'): void {
            book = new BookStub(
                [new SectionStub(SECTION, createDocument)],
                new ResourcesStub(new ResourceItemStub(SECTION, mediaType)),
            );
        }

        async function createDocumentOfAsync(): Promise<Document> {
            const loader = await fetchLoaderAsync();
            const opened = await loader.openBookAsync();
            return opened.sections[0].createDocument();
        }

        it('passes a document that parsed through unchanged', async () => {
            const parsed = new DOMParser().parseFromString('<p>一</p>', 'text/html');
            useSection(async () => parsed);

            await expect(createDocumentOfAsync()).resolves.toBe(parsed);
        });

        it('parses a refused document as the blank page, keeping no cause', async () => {
            useSection(async () => {
                throw new FoliateBookEntryLoadError(FoliateChapterLoadFailureCauseEnum.Damaged);
            });
            const loader = await fetchLoaderAsync();
            const opened = await loader.openBookAsync();

            const doc = await opened.sections[0].createDocument();

            expect(doc.querySelector('parsererror')).toBeNull();
            expect(doc.documentElement.namespaceURI).toBe('http://www.w3.org/1999/xhtml');
            expect(doc.body.childNodes).toHaveLength(0);
            expect(loader.findChapterLoadFailure(opened, SECTION)).toBeNull();
        });

        it.each([
            ['application/xhtml+xml', 'application/xhtml+xml'],
            ['text/html', 'text/html'],
        ])('parses the blank page as the section declares, %s', async (mediaType, contentType) => {
            useSection(async () => {
                throw new FoliateBookEntryLoadError(null);
            }, mediaType);

            const doc = await createDocumentOfAsync();

            expect(doc.contentType).toBe(contentType);
        });

        it('lets a failure that is not a refusal fail as foliate would', async () => {
            const defect = new TypeError('defect');
            useSection(async () => {
                throw defect;
            });

            await expect(createDocumentOfAsync()).rejects.toBe(defect);
        });
    });

    it('never fetches the book whole: every request is the listing or one entry', async () => {
        routes[buildEntryUrl(SECTION)] = respond(200, '<p>一</p>');
        routes[buildEntryUrl(RESOURCE)] = respond(200, 'p{}');
        const loader = await fetchLoaderAsync();
        await loader.openBookAsync();
        const epubLoader = jest.mocked(EPUB).mock.calls[0][0];

        await epubLoader.loadText('META-INF/encryption.xml');
        await epubLoader.loadText(SECTION);
        await epubLoader.loadBlob(RESOURCE);

        expect(listRequestedUrls()).toEqual([
            'entries',
            buildEntryUrl('META-INF/encryption.xml'),
            buildEntryUrl(SECTION),
            buildEntryUrl(RESOURCE),
        ]);
    });
});
