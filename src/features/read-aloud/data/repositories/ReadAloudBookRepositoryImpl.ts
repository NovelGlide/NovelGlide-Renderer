import { ReadAloudCurrentSectionEntity } from '../../domain/entities/ReadAloudCurrentSectionEntity';
import { ReadAloudSpineEntity } from '../../domain/entities/ReadAloudSpineEntity';
import { ReadAloudSpineSectionEntity } from '../../domain/entities/ReadAloudSpineSectionEntity';
import { ReadAloudTocEntity } from '../../domain/entities/ReadAloudTocEntity';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { ReadAloudBookRepository } from '../../domain/repositories/ReadAloudBookRepository';
import type { FoliateBook, FoliateTocItem } from '../../../../core/foliate/types/FoliateBook';
import type { FoliateHrefTarget } from '../../../../core/foliate/types/FoliateHrefTarget';
import type { FoliateSection } from '../../../../core/foliate/types/FoliateSection';
import type { FoliateSectionHrefDataSource } from '../../../../core/foliate/data/data_sources/FoliateSectionHrefDataSource';

/**
 * What the renderer knows about the book for the Dart read-aloud service,
 * handed to `ReadAloudService` to send: the reading order, the chapter titles
 * and the section in view. Playback and the highlight live elsewhere: the
 * voices are played by the host, and the sentence highlight is painted by
 * `ReadAloudHighlightRepositoryImpl`.
 *
 * - {@link buildSpine}: `readAloudSpine {sections}`.
 * - {@link buildToc}: `narrationToc {sections}` — the book's TOC chapter titles
 *   keyed by the container-relative file name of the spine section, once per
 *   book open so the lock screen can name the chapter a read-aloud voice reads.
 * - {@link buildCurrentSection}: `narrationCurrentSection {sectionHref}` — the
 *   active spine section's container-relative file name, so the host
 *   can begin narration at the chapter the reader is on.
 *   `sectionHref` is `book.sections[i].id`
 *   decoded by {@link FoliateSectionHrefDataSource}.
 */
export class ReadAloudBookRepositoryImpl implements ReadAloudBookRepository {
    /** Last section href handed out — dedup the section-change report. */
    private _lastReportedSectionHref: string | null = null;

    constructor(
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _foliateSectionHrefDataSource: FoliateSectionHrefDataSource,
    ) {}

    /**
     * Reset per-book state, so a fresh book never carries the prior book's
     * reported section.
     */
    resetBook(): void {
        this._lastReportedSectionHref = null;
    }

    /**
     * The book's TOC chapter titles keyed by container-relative section
     * file name. Dart names the chapter a read-aloud voice
     * reads on the lock screen by them, keyed by the same file name
     * {@link buildCurrentSection} gives.
     * A section with no entry of its own (a chapter split over several files)
     * takes the entry the reader labels its pages with; a section before the
     * first entry, or in a book with no TOC, is omitted.
     */
    buildToc(): ReadAloudTocEntity {
        const { book } = this._foliateReaderRepository.view;
        const out: Record<string, string> = {};

        // Walk the TOC depth-first, mapping each item's href to its spine
        // section's container-relative id. The FIRST entry that resolves to a
        // given section wins — the section-level title, ahead of any deeper
        // same-section fragment entries — matching the section-level href the
        // Dart side keys by.
        this._walkToc(book.toc, book, out);

        // A section the walk named nothing for gets foliate's own TOC entry
        // for it — the nearest one before it, which the reader's page label
        // shows too. Asked without a range, foliate gives that section's first
        // entry, the chapter's title rather than a heading inside it. `null`
        // (no entry before the section) and `undefined` (a book foliate tracks
        // no TOC progress for) both mean the section has no title.
        for (let index = 0; index < book.sections.length; index++) {
            const sectionHref = this._foliateSectionHrefDataSource.readSectionFileName(
                book.sections[index].id,
            );
            if (!(sectionHref in out)) {
                const { view } = this._foliateReaderRepository;
                const label = view.getProgressOf(index).tocItem?.label;
                const title = typeof label === 'string' ? label.trim() : '';
                if (title.length > 0) {
                    out[sectionHref] = title;
                }
            }
        }

        return new ReadAloudTocEntity(out);
    }

    /**
     * Walks [items] depth-first into [out], which names each spine section
     * by its first entry.
     */
    private _walkToc(
        items: FoliateTocItem[] | null | undefined,
        book: FoliateBook,
        out: Record<string, string>,
    ): void {
        // Non-array guard: foliate leaves `book.toc` null (a nav doc with no
        // toc-type entry) OR undefined (no nav doc AND no NCX) — it never
        // normalizes it to `[]` (epub.js, unlike `landmarks`). A leaf's
        // `subitems` is likewise absent. The OPF-declared type isn't honest
        // about either, so one `Array.isArray` bails on every non-array shape.
        if (!Array.isArray(items)) {
            return;
        }

        for (const item of items) {
            this._nameSectionOfTocItem(item, book, out);
            this._walkToc(item.subitems, book, out);
        }
    }

    private _nameSectionOfTocItem(
        item: FoliateTocItem,
        book: FoliateBook,
        out: Record<string, string>,
    ): void {
        const resolved = this._resolveTocHref(item.href, book);
        if (!resolved) {
            return;
        }
        // An href may resolve to an index the spine does not hold.
        const section = book.sections[resolved.index] as FoliateSection | undefined;
        if (section === undefined) {
            return;
        }
        const sectionHref = this._foliateSectionHrefDataSource.readSectionFileName(section.id);
        const title = typeof item.label === 'string' ? item.label.trim() : '';
        if (!(sectionHref in out) && title.length > 0) {
            out[sectionHref] = title;
        }
    }

    /**
     * An entry that links nowhere (an EPUB 3 `<span>` heading) has
     * a null href; foliate's resolveHref would throw on it. Its
     * subitems still link to sections.
     *
     * foliate has decoded a TOC href twice by now and resolveHref
     * decodes it once more (gotcha #31), so a file whose name
     * literally contains `%25` (written `100%2525.xhtml`) reads as
     * `100%.xhtml` there and throws a URIError. Either way the entry
     * is left out, as a section with no TOC entry is, rather than
     * aborting the book open.
     */
    private _resolveTocHref(href: unknown, book: FoliateBook): FoliateHrefTarget | null {
        if (typeof href !== 'string') {
            return null;
        }
        try {
            return book.resolveHref(href);
        } catch (e: unknown) {
            if (!(e instanceof URIError)) {
                throw e;
            }
            console.warn('[Narration] TOC entry href could not be decoded; title skipped');
            return null;
        }
    }

    /**
     * The active spine section when it is not the one handed out last; null
     * when it is, or when no section is on screen or it is unknown. The host
     * caches the last value and, at narration start, begins at
     * the chapter it maps to.
     */
    buildCurrentSection(): ReadAloudCurrentSectionEntity | null {
        const index = this._foliateReaderRepository.findShownSectionIndex();
        if (index === null) {
            // Mid-navigation window with nothing laid out yet — the next
            // relocate reports once a section is on screen.
            return null;
        }

        // Resolve its container-relative file name.
        const id = this._foliateReaderRepository.view.book.sections[index]?.id;
        if (typeof id !== 'string') {
            // Unknown section — nothing to send.
            return null;
        }
        const href = this._foliateSectionHrefDataSource.readSectionFileName(id);
        if (href === this._lastReportedSectionHref) {
            // No change since the last report — nothing to send.
            return null;
        }

        this._lastReportedSectionHref = href;
        return new ReadAloudCurrentSectionEntity(href);
    }

    /**
     * The book's reading order: every spine section in order, each marked
     * linear or not, so read-aloud started on a non-linear one (`linear="no"`,
     * shown only when linked to) goes on where a forward page turn goes. The
     * table of contents is no substitute: a chapter split across several
     * files is listed once, by its first.
     */
    buildSpine(): ReadAloudSpineEntity {
        const sections = this._foliateReaderRepository.view.book.sections.map(
            (section) => new ReadAloudSpineSectionEntity(
                this._foliateSectionHrefDataSource.readSectionFileName(section.id),
                section.linear !== 'no',
            ),
        );
        return new ReadAloudSpineEntity(sections);
    }
}
