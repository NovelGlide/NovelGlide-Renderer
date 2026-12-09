import { EPUB } from '@foliate/epub.js';
import type { EpubBook, EpubEntryDataDetail } from '@foliate/epub.js';
import type { View } from '@foliate/view.js';

import { FoliateBookEntryLoadError } from '../../domain/exceptions/FoliateBookEntryLoadError';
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
 * What a refused section document is answered with. Left failing, the section
 * is not shown blank: foliate's paginator swallows the failed load and stays
 * on the section it was showing, scrolled back to that section's start. This
 * parses the same as XHTML and as HTML, whichever the section declares.
 */
const BLANK_SECTION_DOCUMENT = '<html xmlns="http://www.w3.org/1999/xhtml">'
    + '<head><title></title></head><body></body></html>';

/** One `EPUB`'s section name → the cause its document's latest load was refused with. */
type ChapterLoadFailuresBySection = Map<string, FoliateChapterLoadFailureCauseEnum>;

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
    private readonly _sizes: ReadonlyMap<string, number>;

    /** Held weakly, so a disposed view's `EPUB` takes its entries with it. */
    private readonly _chapterLoadFailures = new WeakMap<View['book'], ChapterLoadFailuresBySection>();

    private constructor(sizes: ReadonlyMap<string, number>) {
        this._sizes = sizes;
    }

    /** A loader for the book the reader server holds, its listing fetched once. */
    static fetchAsync(): Promise<FoliateBookEntryDataSource> {
        return FoliateBookEntryDataSource._fetchWithTimeoutAsync(
            ENTRIES_ROUTE,
            FoliateBookEntryDataSource._buildLoaderAsync,
        );
    }

    /**
     * The cause [book]'s latest load of section [sectionName] was refused
     * with, which is why that section shows blank; null when it loaded, or
     * was refused naming no cause.
     */
    findChapterLoadFailure(book: View['book'], sectionName: string): FoliateChapterLoadFailureCauseEnum | null {
        return this._chapterLoadFailures.get(book)?.get(sectionName) ?? null;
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
        return FoliateBookEntryDataSource._fetchEntryAsync(
            name,
            FoliateBookEntryDataSource._readTextAsync,
        );
    }

    /**
     * [name]'s bytes as a `Blob` of [type]. With no type the `Blob` has an
     * empty one, as zip.js's `BlobWriter` leaves it, which is what foliate
     * was written against.
     */
    async loadBlobAsync(name: string, type?: string): Promise<Blob | null> {
        const blob = await FoliateBookEntryDataSource._fetchEntryAsync(
            name,
            FoliateBookEntryDataSource._readBlobAsync,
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
     */
    async openBookAsync(): Promise<EpubBook> {
        const book = await new EPUB({
            loadText: this.loadTextAsync.bind(this),
            loadBlob: this.loadBlobAsync.bind(this),
            getSize: this.getSize.bind(this),
        }).init();
        for (const section of book.sections) {
            section.createDocument = FoliateBookEntryDataSource._createDocumentOrBlankAsync.bind(
                null,
                book,
                section.id,
                section.createDocument,
            );
        }
        const sectionNames = new Set(book.sections.map((section) => section.id));
        const failures: ChapterLoadFailuresBySection = new Map();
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
    private static _fetchEntryAsync<T>(
        name: string,
        readAsync: (response: Response) => Promise<T>,
    ): Promise<T | null> {
        const query = `${ENTRY_NAME_QUERY_KEY}=${encodeURIComponent(name)}`;
        return FoliateBookEntryDataSource._fetchWithTimeoutAsync(
            `${ENTRY_ROUTE}?${query}`,
            FoliateBookEntryDataSource._readEntryAsync.bind(null, readAsync),
        );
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
    private static async _fetchWithTimeoutAsync<T>(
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

    /** A loader over the listing [response] carries. */
    private static async _buildLoaderAsync(
        response: Response,
    ): Promise<FoliateBookEntryDataSource> {
        if (!response.ok) {
            throw new FoliateBookEntryLoadError(
                await FoliateBookEntryDataSource._readFailureCauseAsync(response),
            );
        }
        return new FoliateBookEntryDataSource(
            FoliateBookEntryDataSource._readSizes(await response.json()),
        );
    }

    /** One entry's [response] read by [readAsync]; null for a name the ZIP lacks. */
    private static async _readEntryAsync<T>(
        readAsync: (response: Response) => Promise<T>,
        response: Response,
    ): Promise<T | null> {
        if (response.status === NOT_FOUND_STATUS) {
            return null;
        }
        if (!response.ok) {
            throw new FoliateBookEntryLoadError(
                await FoliateBookEntryDataSource._readFailureCauseAsync(response),
            );
        }
        return readAsync(response);
    }

    private static _readTextAsync(response: Response): Promise<string> {
        return response.text();
    }

    private static _readBlobAsync(response: Response): Promise<Blob> {
        return response.blob();
    }

    private _onBookData(
        failures: ChapterLoadFailuresBySection,
        sectionNames: ReadonlySet<string>,
        event: Event,
    ): void {
        const { detail } = event as CustomEvent<EpubEntryDataDetail>;
        if (sectionNames.has(detail.name)) {
            // This load's outcome replaces the last one's: a section that
            // loads after a refusal no longer counts as refused.
            failures.delete(detail.name);
            detail.data = Promise.resolve(detail.data).catch(
                FoliateBookEntryDataSource._absorbRefusedSection.bind(null, failures, detail.name),
            );
        } else {
            detail.data = Promise.resolve(detail.data)
                .catch(FoliateBookEntryDataSource._absorbRefusedResource);
        }
    }

    /**
     * A blank page in place of section [name]'s refused document, its cause
     * kept in [failures]. Anything else is not this loader's to absorb, and
     * fails the section as foliate would have.
     */
    private static _absorbRefusedSection(
        failures: ChapterLoadFailuresBySection,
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
    private static async _createDocumentOrBlankAsync(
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
     * An empty resource in place of one the server refused. Anything else is
     * not this loader's to absorb, and fails the section as foliate would
     * have.
     */
    private static _absorbRefusedResource(error: unknown): string {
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
    private static async _readFailureCauseAsync(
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
    private static _readSizes(listing: unknown): Map<string, number> {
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
