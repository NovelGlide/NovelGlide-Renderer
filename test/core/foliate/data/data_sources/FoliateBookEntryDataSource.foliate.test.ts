// `FoliateBookEntryDataSource` against foliate's real `EPUB`.
//
// **What this file pins.** A section whose document the server refuses still
// LOADS: `section.load()` resolves to a URL of a blank page, and the cause is
// kept for that book. foliate's paginator (`#goTo`) keys on exactly this — a
// load that rejects is swallowed and the reader stays on the section it was
// showing, scrolled back to that section's start; one that resolves is shown.
// The paginator itself lays out in a real engine only, so what it then shows
// is not asserted here. A whole-book search, which parses each section past
// that load (`createDocument`), passes over the refused one and finishes.
//
// **Technique.** A three-chapter book served by a fetch stub keyed by URL,
// its middle chapter refused with 422; `URL.createObjectURL`, which jsdom
// lacks, records each blob and hands back a key for it. The search runs on a
// real `<foliate-view>`; its paginator only needs `ResizeObserver` and
// `matchMedia` to exist, and lays nothing out.

import '@foliate/view.js';
import type { View } from '@foliate/view.js';

import { FoliateBookEntryDataSource } from '@src/core/foliate/data/data_sources/FoliateBookEntryDataSource';
import { FoliateChapterLoadFailureCauseEnum } from '@src/core/foliate/domain/entities/FoliateChapterLoadFailureCauseEnum';

function buildChapterOf(title: string): string {
    return '<?xml version="1.0" encoding="utf-8"?>'
        + '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>' + title
        + '</title></head><body><p>chapter ' + title + '</p></body></html>';
}

const REFUSED_SECTION = 'OEBPS/c2.xhtml';

const FILES: Record<string, string> = {
    'META-INF/container.xml': '<?xml version="1.0"?>'
        + '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">'
        + '<rootfiles><rootfile full-path="OEBPS/content.opf" '
        + 'media-type="application/oebps-package+xml"/></rootfiles></container>',
    'OEBPS/content.opf': '<?xml version="1.0"?>'
        + '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">'
        + '<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">x</dc:identifier>'
        + '<dc:title>T</dc:title><dc:language>en</dc:language></metadata><manifest>'
        + '<item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/>'
        + '<item id="c2" href="c2.xhtml" media-type="application/xhtml+xml"/>'
        + '<item id="c3" href="c3.xhtml" media-type="application/xhtml+xml"/>'
        + '</manifest><spine><itemref idref="c1"/><itemref idref="c2"/><itemref idref="c3"/>'
        + '</spine></package>',
    'OEBPS/c1.xhtml': buildChapterOf('one'),
    [REFUSED_SECTION]: buildChapterOf('two'),
    'OEBPS/c3.xhtml': buildChapterOf('three'),
};

/** The server's answer to a fetch: a status, and a body read as text, JSON or a blob. */
class FakeResponse {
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

const ENTRY_PREFIX = 'entry?name=';

/**
 * The book's routes, the refused section answering 422 with a cause and a
 * name the book lacks — foliate's probes for optional files — 404.
 */
async function fetchBook(url: string): Promise<object> {
    if (url === 'entries') {
        const listing = Object.fromEntries(Object.keys(FILES).map((name) => [name, 1]));
        return new FakeResponse(200, JSON.stringify(listing));
    }
    const name = decodeURIComponent(url.slice(ENTRY_PREFIX.length));
    if (name === REFUSED_SECTION) {
        return new FakeResponse(422, JSON.stringify({ cause: 'damaged' }));
    }
    if (!(name in FILES)) {
        return new FakeResponse(404, '');
    }
    return new FakeResponse(200, FILES[name]);
}

/** Object URL → the blob it names, in place of jsdom's missing registry. */
const blobsByUrl = new Map<string, Blob>();

beforeEach(() => {
    blobsByUrl.clear();
    global.fetch = jest.fn(fetchBook) as never;
    URL.createObjectURL = (blob: Blob): string => {
        const url = `blob:test/${blobsByUrl.size}`;
        blobsByUrl.set(url, blob);
        return url;
    };
    URL.revokeObjectURL = (): void => {};
});

/** The document section [index]'s load hands foliate, as the view would parse it. */
async function loadSectionDocumentAsync(book: Awaited<ReturnType<FoliateBookEntryDataSource['openBookAsync']>>, index: number): Promise<Document> {
    const url = await book.sections[index].load();
    const blob = blobsByUrl.get(String(url));
    if (blob === undefined) {
        throw new Error(`section ${index} loaded no object URL`);
    }
    // jsdom's Blob has no `text()`.
    const text = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsText(blob);
    });
    return new DOMParser().parseFromString(text, 'application/xhtml+xml');
}

it('loads a refused section as a blank page, so the reader can go to it', async () => {
    const loader = new FoliateBookEntryDataSource();
    await loader.fetchListingAsync();
    const book = await loader.openBookAsync();

    const refused = await loadSectionDocumentAsync(book, 1);

    expect(refused.querySelector('parsererror')).toBeNull();
    expect(refused.body.childNodes).toHaveLength(0);
    expect(loader.findChapterLoadFailure(book, REFUSED_SECTION)).toBe(FoliateChapterLoadFailureCauseEnum.Damaged);
});

it('loads the sections around it as they are, with no cause kept', async () => {
    const loader = new FoliateBookEntryDataSource();
    await loader.fetchListingAsync();
    const book = await loader.openBookAsync();

    const before = await loadSectionDocumentAsync(book, 0);
    const after = await loadSectionDocumentAsync(book, 2);

    expect(before.body.textContent).toBe('chapter one');
    expect(after.body.textContent).toBe('chapter three');
    expect(loader.findChapterLoadFailure(book, 'OEBPS/c1.xhtml')).toBeNull();
    expect(loader.findChapterLoadFailure(book, 'OEBPS/c3.xhtml')).toBeNull();
});

describe('a book whose spine names a file its manifest lacks', () => {
    const OPF = 'OEBPS/content.opf';
    const intact = FILES[OPF];

    beforeEach(() => {
        FILES[OPF] = intact.replace('<spine>', '<spine><itemref idref="gone"/>');
    });

    afterEach(() => {
        FILES[OPF] = intact;
    });

    it.each([0, 1, 2])('resolves an href and a CFI to their own section: %i', async (index) => {
        const loader = new FoliateBookEntryDataSource();
        await loader.fetchListingAsync();
        const book = await loader.openBookAsync();
        const { id, cfi } = book.sections[index];

        expect(book.sections).toHaveLength(3);
        expect(book.resolveHref!(`${id}#p`)?.index).toBe(index);
        expect(book.resolveCFI!(cfi!).index).toBe(index);
    });
});

/** A resize observer that watches nothing. */
class IdleResizeObserver {
    observe(): void {}

    unobserve(): void {}

    disconnect(): void {}
}

/** A media query that never matches and has no listeners to keep. */
class QuietMediaQuery {
    readonly matches = false;

    readonly addEventListener = jest.fn();

    readonly removeEventListener = jest.fn();
}

it('searches the whole book past the refused section, and finishes', async () => {
    Object.assign(global, { ResizeObserver: IdleResizeObserver });
    window.matchMedia = jest.fn(() => new QuietMediaQuery()) as never;
    const loader = new FoliateBookEntryDataSource();
    await loader.fetchListingAsync();
    const book = await loader.openBookAsync();
    const view = document.createElement('foliate-view') as View;
    document.body.append(view);
    await view.open(book);

    const results = [];
    for await (const result of view.search({ query: 'chapter' })) {
        results.push(result);
    }

    const hits = results.flatMap((result) => (typeof result === 'object' && 'subitems' in result
        ? (result.subitems ?? []).map((item) => `${item.excerpt.match}${item.excerpt.post}`)
        : []));
    expect(hits).toEqual(['chapter one', 'chapter three']);
    expect(results[results.length - 1]).toBe('done');
    view.remove();
});
