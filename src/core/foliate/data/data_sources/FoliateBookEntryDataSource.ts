import { EPUB } from '@foliate/epub.js';
import type { EpubBook, EpubEntryDataDetail } from '@foliate/epub.js';

import { FoliateBookEntryLoadError } from '../../domain/exceptions/FoliateBookEntryLoadError';
import type { FoliateBook } from '../../types/FoliateBook';
import type { FoliateBookEntryFailureBody } from '../../types/FoliateBookEntryFailureBody';
import { FoliateChapterLoadFailureCauseEnum } from '../../domain/entities/FoliateChapterLoadFailureCauseEnum';

/**
 * The reader server's route listing, with their declared sizes, the files
 * the book keeps: `mimetype`, `META-INF/`, the package document and the
 * manifest's files — not every file in the ZIP.
 */
const ENTRIES_ROUTE = 'entries';

/** The reader server's route serving one file, named by its ZIP name. */
const ENTRY_ROUTE = 'entry';

const ENTRY_NAME_QUERY_KEY = 'name';

/** The status the reader server answers a name the book's ZIP lacks with. */
const NOT_FOUND_STATUS = 404;

/**
 * The status the reader server refuses an entry the book could not give
 * with; only this one carries a cause.
 */
const UNPROCESSABLE_STATUS = 422;

/**
 * How long one request to the reader server — the listing or one entry — may
 * take, its body read included: far past the time the local server takes to
 * inflate one entry, so it ends only a request nobody is answering.
 */
const FETCH_TIMEOUT_MS = 30_000;

/**
 * What a section that was refused or could not be reached shows instead. Left
 * failing, it would strand the reader (gotcha #33). This parses the same as
 * XHTML and as HTML, whichever the section declares.
 */
const BLANK_SECTION_DOCUMENT = '<html xmlns="http://www.w3.org/1999/xhtml">'
    + '<head><title></title></head><body></body></html>';

/**
 * The one loader every foliate `EPUB` of the open book reads through: each
 * entry fetched on its own from the reader server, which inflates it on its
 * side, held to its limit. The book is never fetched whole, and zip.js never
 * sees it.
 *
 * Shared by every preload slot: each slot builds its own `EPUB` over it,
 * since one `EPUB` opened into several views gathers a `transformTarget`
 * listener per open.
 */
export class FoliateBookEntryDataSource {
    /** The open book's listing; empty until `fetchListingAsync` has read it. */
    private _sizes: ReadonlyMap<string, number> = new Map();

    /** Held weakly, so a disposed view's `EPUB` takes its entries with it. */
    private readonly _chapterLoadFailures: WeakMap<
        FoliateBook,
        Map<string, FoliateChapterLoadFailureCauseEnum>
    > = new WeakMap();

    /**
     * The sections of each book whose latest load could not be reached. Held
     * weakly by the book's `sections`, which a book wrapped to show one page
     * at a time shares with the book itself.
     */
    private readonly _unreachableSectionNames: WeakMap<
        FoliateBook['sections'],
        Set<string>
    > = new WeakMap();

    /** One blank page's `blob:` URL for every section that cannot be reached; made by the first. */
    private _blankSectionUrl: string | null = null;

    /**
     * Reads the listing of the book the reader server holds, once, before any
     * `EPUB` of it is opened.
     */
    async fetchListingAsync(): Promise<void> {
        this._sizes = await this._fetchWithTimeoutAsync(
            ENTRIES_ROUTE,
            this._readListingAsync.bind(this),
        );
    }

    /**
     * Why [book]'s latest load of section [sectionName] failed, so that it
     * shows blank; null when it loaded, or was refused naming no cause.
     */
    findChapterLoadFailure(
        book: FoliateBook,
        sectionName: string,
    ): FoliateChapterLoadFailureCauseEnum | null {
        return this._chapterLoadFailures.get(book)?.get(sectionName) ?? null;
    }

    /**
     * Whether [book]'s latest load of section [sectionName] never got an
     * answer, so that section shows blank and may load when asked again; a
     * refused one would only be refused again.
     */
    hasUnreachableSection(book: FoliateBook, sectionName: string): boolean {
        return this._unreachableSectionNames.get(book.sections)?.has(sectionName) ?? false;
    }

    /**
     * The size [name] declares; 0 for a name the listing lacks, as foliate's
     * own zip loader answers a name the book does not hold. Synchronous:
     * `EPUB.init()` calls it without awaiting, so it reads only the listing.
     */
    getSize(name: string): number {
        return this._sizes.get(name) ?? 0;
    }

    loadTextAsync(name: string): Promise<string | null> {
        return this._fetchEntryAsync(
            name,
            (response: Response) => this._readTextAsync(response),
        );
    }

    /**
     * [name]'s bytes as a `Blob` of [type]. With no type the `Blob` has an
     * empty one, as zip.js's `BlobWriter` leaves it, which is what foliate
     * was written against.
     */
    async loadBlobAsync(name: string, type?: string): Promise<Blob | null> {
        const blob = await this._fetchEntryAsync(
            name,
            (response: Response) => this._readBlobAsync(response),
        );
        return blob === null ? null : new Blob([blob], { type: type ?? '' });
    }

    /**
     * A new foliate `EPUB` of the book, `init()`ed and ready for
     * `view.open()`, with its refused entries sorted: a section document
     * becomes a blank page, its cause kept for `findChapterLoadFailure`, so
     * the section shows blank and reading goes on past it; any other entry —
     * a stylesheet, an image, a font — becomes an empty resource, and the
     * section around it still shows. A section parsed for search or a TOC
     * lookup (`createDocument`) reads its document past that transform, so
     * a refused one parses as the same blank page there, keeping no cause.
     *
     * A section any of whose entries cannot be reached shows as that blank
     * page as a whole (`_loadSectionOrBlankAsync`); a search still fails on it.
     */
    async openBookAsync(): Promise<EpubBook> {
        const book = await new EPUB({
            loadText: this.loadTextAsync.bind(this),
            loadBlob: this.loadBlobAsync.bind(this),
            getSize: this.getSize.bind(this),
        }).init();
        // foliate builds no section for a spine item whose file the manifest
        // lacks, but finds a section by its place in the spine: left in, such
        // an item sends every jump past it one file off.
        const { resources } = book;
        resources.spine = resources.spine.filter(({ idref }) => resources.getItemByID(idref));
        this._unreachableSectionNames.set(book.sections, new Set());
        for (const section of book.sections) {
            section.load = this._loadSectionOrBlankAsync.bind(
                this,
                book,
                section.id,
                section.load,
            );
            section.createDocument = this._createDocumentOrBlankAsync.bind(
                this,
                book,
                section.id,
                section.createDocument,
            );
        }
        const sectionNames = new Set(book.sections.map((section) => section.id));
        const failures = new Map<string, FoliateChapterLoadFailureCauseEnum>();
        this._chapterLoadFailures.set(book, failures);
        book.transformTarget?.addEventListener(
            'data',
            this._onBookData.bind(this, failures, sectionNames),
        );
        return book;
    }

    /**
     * [name]'s body as [readAsync] reads it, or null when the server answers
     * that the book does not hold it: foliate probes for optional files, and
     * a missing one is not a failure, as foliate's own zip loader answers. A
     * name the listing lacks is asked for all the same: the listing holds
     * only the files the book keeps, and a book may use one its manifest
     * leaves out — an image only a stylesheet names.
     */
    private _fetchEntryAsync<T>(
        name: string,
        readAsync: (response: Response) => Promise<T>,
    ): Promise<T | null> {
        const query = `${ENTRY_NAME_QUERY_KEY}=${encodeURIComponent(name)}`;
        return this._fetchWithRetryAsync(
            `${ENTRY_ROUTE}?${query}`,
            this._readEntryAsync.bind(this, readAsync),
        );
    }

    /**
     * [url]'s response as [readAsync] reads it, asked for once more, at once,
     * when the connection fails, which `fetch` tells by a `TypeError`: the
     * local server's connection can be gone after the app was in the
     * background. A refusal would only come again, and a request that ran out
     * of time has held the reader long enough.
     */
    private async _fetchWithRetryAsync<T>(
        url: string,
        readAsync: (response: Response) => Promise<T>,
    ): Promise<T> {
        try {
            return await this._fetchWithTimeoutAsync(url, readAsync);
        } catch (e) {
            if (!(e instanceof TypeError)) {
                throw e;
            }
            return this._fetchWithTimeoutAsync(url, readAsync);
        }
    }

    /**
     * [url]'s response as [readAsync] reads it, aborted once it has taken
     * `FETCH_TIMEOUT_MS`. A request the server never answers would hold its
     * caller forever — the open waits on the listing, a whole-book search on
     * each section in turn — so it rejects like any other failed fetch
     * (gotcha #37). The timer runs until [readAsync] is done, since a body
     * can stall after its headers. `AbortSignal.timeout` needs iOS 16; earlier iOS
     * has none.
     */
    private async _fetchWithTimeoutAsync<T>(
        url: string,
        readAsync: (response: Response) => Promise<T>,
    ): Promise<T> {
        const controller = new AbortController();
        const timeoutTimer = window.setTimeout(controller.abort.bind(controller), FETCH_TIMEOUT_MS);
        try {
            return await readAsync(await fetch(url, { signal: controller.signal }));
        } finally {
            clearTimeout(timeoutTimer);
        }
    }

    /** The listing [response] carries, each name with its declared size. */
    private async _readListingAsync(response: Response): Promise<Map<string, number>> {
        if (!response.ok) {
            throw new FoliateBookEntryLoadError(await this._readFailureCauseAsync(response));
        }
        return this._readSizes(await response.json());
    }

    /** One entry's [response] read by [readAsync]; null for a name the ZIP lacks. */
    private async _readEntryAsync<T>(
        readAsync: (response: Response) => Promise<T>,
        response: Response,
    ): Promise<T | null> {
        if (response.status === NOT_FOUND_STATUS) {
            return null;
        }
        if (!response.ok) {
            throw new FoliateBookEntryLoadError(
                await this._readFailureCauseAsync(response),
            );
        }
        return readAsync(response);
    }

    private _readTextAsync(response: Response): Promise<string> {
        return response.text();
    }

    private _readBlobAsync(response: Response): Promise<Blob> {
        return response.blob();
    }

    /**
     * Section [sectionName] of [book] as [load] loads it, or a blank page when
     * that fails, its cause kept for `findChapterLoadFailure`. Left rejecting,
     * foliate's paginator loses its place in the book and turns no page past
     * the section it was showing (gotcha #33).
     */
    private async _loadSectionOrBlankAsync(
        book: EpubBook,
        sectionName: string,
        load: () => Promise<string | null>,
    ): Promise<string | null> {
        const unreachableNames = this._unreachableSectionNames.get(book.sections)!;
        unreachableNames.delete(sectionName);
        try {
            return await load();
        } catch (e) {
            // The error's name only: its message may hold a file name.
            const errorName = e instanceof Error ? e.name : typeof e;
            console.warn('[FoliateBookEntryDataSource] a section could not be loaded and was left blank:', errorName);
            unreachableNames.add(sectionName);
            this._chapterLoadFailures.get(book)!
                .set(sectionName, FoliateChapterLoadFailureCauseEnum.Unreadable);
            this._blankSectionUrl ??= URL.createObjectURL(
                new Blob([BLANK_SECTION_DOCUMENT], { type: 'application/xhtml+xml' }),
            );
            return this._blankSectionUrl;
        }
    }

    private _onBookData(
        failures: Map<string, FoliateChapterLoadFailureCauseEnum>,
        sectionNames: ReadonlySet<string>,
        event: Event,
    ): void {
        const { detail } = event as CustomEvent<EpubEntryDataDetail>;
        if (sectionNames.has(detail.name)) {
            // This load's outcome replaces the last one's: a section that
            // loads after a refusal no longer counts as refused.
            failures.delete(detail.name);
            detail.data = Promise.resolve(detail.data).catch(
                this._absorbRefusedSection.bind(this, failures, detail.name),
            );
        } else {
            detail.data = Promise.resolve(detail.data)
                .catch(this._absorbRefusedResource.bind(this));
        }
    }

    /**
     * A blank page in place of section [name]'s refused document, its cause
     * kept in [failures]. Anything else fails the section's load, which
     * `_loadSectionOrBlankAsync` answers.
     */
    private _absorbRefusedSection(
        failures: Map<string, FoliateChapterLoadFailureCauseEnum>,
        name: string,
        error: unknown,
    ): string {
        if (!(error instanceof FoliateBookEntryLoadError)) {
            throw error;
        }
        if (error.failureCause === null) {
            console.warn('[FoliateBookEntryDataSource] a section document was refused with no cause and left blank');
        } else {
            failures.set(name, error.failureCause);
        }
        return BLANK_SECTION_DOCUMENT;
    }

    /**
     * Section [sectionName]'s document as [createDocument] parses it, or,
     * when the server refused it, the blank page parsed as the section's own
     * media type. Left rejecting, a whole-book search stops at that section
     * and never reports its results.
     */
    private async _createDocumentOrBlankAsync(
        book: EpubBook,
        sectionName: string,
        createDocument: () => Promise<Document>,
    ): Promise<Document> {
        try {
            return await createDocument();
        } catch (e) {
            if (!(e instanceof FoliateBookEntryLoadError)) {
                throw e;
            }
            // `init()` builds a section only from a manifest item, with that
            // item's href as its id, so the lookup always finds it.
            const mediaType = book.resources.getItemByHref(sectionName)?.mediaType;
            return new DOMParser().parseFromString(
                BLANK_SECTION_DOCUMENT,
                mediaType as DOMParserSupportedType,
            );
        }
    }

    /**
     * An empty resource in place of one the server refused. Anything else
     * fails the load of the section around it, which
     * `_loadSectionOrBlankAsync` answers.
     */
    private _absorbRefusedResource(error: unknown): string {
        if (!(error instanceof FoliateBookEntryLoadError)) {
            throw error;
        }
        console.warn('[FoliateBookEntryDataSource] a resource was refused and left empty:', error.failureCause);
        return '';
    }

    /**
     * The cause a refusal carries. Only the book's own failures carry one; a
     * body that is not the expected JSON names none.
     */
    private async _readFailureCauseAsync(
        response: Response,
    ): Promise<FoliateChapterLoadFailureCauseEnum | null> {
        if (response.status !== UNPROCESSABLE_STATUS) {
            return null;
        }
        let body: unknown;
        try {
            body = JSON.parse(await response.text());
        } catch (e) {
            if (!(e instanceof SyntaxError)) {
                throw e;
            }
            return null;
        }
        // A body of any other JSON shape — null, a number — names no cause.
        const cause = (body as FoliateBookEntryFailureBody | null)?.cause;
        return FoliateBookEntryLoadError.isCause(cause) ? cause : null;
    }

    /**
     * The `entries` listing as a map. A listing of another shape fails the
     * open rather than opening a book with no files.
     */
    private _readSizes(listing: unknown): Map<string, number> {
        if (typeof listing !== 'object' || listing === null || Array.isArray(listing)) {
            throw new TypeError('The book entry listing is not a JSON object');
        }
        const sizes = new Map<string, number>();
        for (const [name, size] of Object.entries(listing)) {
            if (typeof size !== 'number') {
                throw new TypeError('A book entry listing size is not a number');
            }
            sizes.set(name, size);
        }
        return sizes;
    }
}
