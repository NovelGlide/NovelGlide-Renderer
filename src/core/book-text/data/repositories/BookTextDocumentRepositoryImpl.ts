import type { BookTextBlockDataSource } from '../data_sources/BookTextBlockDataSource';
import type { BookTextEpubMarkerDataSource } from '../data_sources/BookTextEpubMarkerDataSource';
import type { FoliateSectionHrefDataSource } from '../../../foliate/data/data_sources/FoliateSectionHrefDataSource';
import type { FoliateBook } from '../../../foliate/types/FoliateBook';
import type { BookTextBlockEntity } from '../../domain/entities/BookTextBlockEntity';
import type { BookTextEpubMarkerKindEnum } from '../../domain/entities/BookTextEpubMarkerKindEnum';
import type { BookTextJudgementEntity } from '../../domain/entities/BookTextJudgementEntity';
import type { BookTextDocumentRepository } from '../../domain/repositories/BookTextDocumentRepository';

/**
 * The one owner of which text nodes of a laid-out section document are read,
 * and of the blocks cut from them. A document is judged once per settled
 * layout: the judgement lives until {@link forgetJudgements} or until the
 * document is let go.
 *
 * Which links of a document lead to a note though not marked as a footnote
 * reference is told by their targets alone. A target is found in its
 * section's document parsed apart from any view: the markup as the book
 * wrote it, which a view may have moved since (foliate moves a note it shows
 * out of its ancestors). Where an href leads depends only on the book's
 * files, never on a layout, so each href is looked up once for the opened
 * book: the repository lives as long as the page, which the Dart reader
 * loads fresh for every book open.
 */
export class BookTextDocumentRepositoryImpl implements BookTextDocumentRepository {
    private _judgements = new WeakMap<Document, BookTextJudgementEntity>();

    /**
     * Whether each href, resolved against the book, leads to a note; the
     * promise is kept from the start, so lookups of one href share it.
     * Never evicted: it holds one answer per href the book's sections link
     * with, and goes with the page.
     */
    private readonly _leadsToNoteByHref = new Map<string, Promise<boolean>>();

    constructor(
        private readonly _bookTextBlockDataSource: BookTextBlockDataSource,
        private readonly _bookTextEpubMarkerDataSource: BookTextEpubMarkerDataSource,
        private readonly _foliateSectionHrefDataSource: FoliateSectionHrefDataSource,
    ) {}

    /**
     * The blocks of [doc]'s read text, in document order. [doc] is the
     * laid-out document of section [sectionIndex] of [book], where its links
     * lead.
     */
    listBlocksAsync(
        doc: Document,
        book: FoliateBook,
        sectionIndex: number,
    ): Promise<readonly BookTextBlockEntity[]> {
        const judgement = this._findOrBuildJudgement(doc);
        judgement.blocks ??= this._cutBlocksAsync(doc, book, sectionIndex, judgement);
        return judgement.blocks;
    }

    /**
     * Drops the judgement of every document, so each is judged again in the
     * layout that settled. A `listBlocksAsync` already started still answers
     * from the judgement it started with.
     */
    forgetJudgements(): void {
        // A WeakMap has no `clear()` and cannot list its keys.
        this._judgements = new WeakMap<Document, BookTextJudgementEntity>();
    }

    isVisibleOnPage(node: Text): boolean {
        return this._bookTextBlockDataSource.isVisibleOnPage(node);
    }

    isInRubyWithReading(node: Text): boolean {
        return this._bookTextBlockDataSource.isInRubyWithReading(node);
    }

    hasMarker(element: Element, kind: BookTextEpubMarkerKindEnum): boolean {
        return this._bookTextEpubMarkerDataSource.has(element, kind);
    }

    copyPlainTypeIntoNamespace(element: Element): void {
        this._bookTextEpubMarkerDataSource.copyPlainTypeIntoNamespace(element);
    }

    async isInFootnoteBodyAsync(book: FoliateBook, href: string): Promise<boolean> {
        const target = await this._findHrefTargetAsync(book, href, new Map());
        return this._bookTextEpubMarkerDataSource.isInFootnoteBody(target);
    }

    private _findOrBuildJudgement(doc: Document): BookTextJudgementEntity {
        let judgement = this._judgements.get(doc);
        if (judgement === undefined) {
            judgement = this._bookTextBlockDataSource.buildJudgement(doc);
            this._judgements.set(doc, judgement);
        }
        return judgement;
    }

    private async _cutBlocksAsync(
        doc: Document,
        book: FoliateBook,
        sectionIndex: number,
        judgement: BookTextJudgementEntity,
    ): Promise<readonly BookTextBlockEntity[]> {
        const noteLinks = await this._findNoteLinksAsync(doc, book, sectionIndex);
        // Loading a font lays the section out again (foliate re-expands on
        // `fonts.ready`), so boxes measured before it may not last.
        await doc.fonts.ready;
        await this._bookTextBlockDataSource.measureInSlicesAsync(judgement);
        return this._bookTextBlockDataSource.collect(doc, judgement.shown, noteLinks);
    }

    /**
     * The links of [doc], the laid-out document of section [sectionIndex] of
     * [book], whose target is a part of a note, in this section or in
     * another. A link that is itself a part of a note is not looked up: its
     * text is never read.
     */
    private async _findNoteLinksAsync(
        doc: Document,
        book: FoliateBook,
        sectionIndex: number,
    ): Promise<ReadonlySet<Element>> {
        const section = book.sections[sectionIndex];
        // The documents parsed for the hrefs looked up now, so a file several
        // of them lead into is parsed once.
        const documents = new Map<number, Promise<Document | null>>();
        const links = this._bookTextEpubMarkerDataSource.listUnmarkedLinks(doc);
        const leadsToNoteOfEach = await Promise.all(links.map((link) => {
            // The links listed all have an href.
            const href = link.getAttribute('href')!;
            // As foliate's view resolves a link it follows.
            return this._isNoteTargetAsync(book, section.resolveHref?.(href) ?? href, documents);
        }));
        return new Set(links.filter((_, index) => leadsToNoteOfEach[index]));
    }

    private _isNoteTargetAsync(
        book: FoliateBook,
        href: string,
        documents: Map<number, Promise<Document | null>>,
    ): Promise<boolean> {
        let leadsToNote = this._leadsToNoteByHref.get(href);
        if (leadsToNote === undefined) {
            leadsToNote = this._isTargetPartOfNoteAsync(book, href, documents);
            this._leadsToNoteByHref.set(href, leadsToNote);
        }
        return leadsToNote;
    }

    private async _isTargetPartOfNoteAsync(
        book: FoliateBook,
        href: string,
        documents: Map<number, Promise<Document | null>>,
    ): Promise<boolean> {
        const target = await this._findHrefTargetAsync(book, href, documents);
        return target !== null && this._bookTextEpubMarkerDataSource.isPartOfNote(target);
    }

    /**
     * The element [href] names in [book], an href resolved against the book
     * as foliate resolves a link it follows, in its section's document
     * parsed apart from any view; [documents] holds the documents parsed
     * for one question, each section parsed once. Null when it names none:
     * foliate cannot decode it (gotcha #31), no file of the book has its name
     * (a link out of the book), the file is not in the reading order, the
     * section has no document, it has no fragment (the section's start), or
     * the document has no element the fragment names.
     */
    private async _findHrefTargetAsync(
        book: FoliateBook,
        href: string,
        documents: Map<number, Promise<Document | null>>,
    ): Promise<Element | null> {
        if (!this._foliateSectionHrefDataSource.isDecodable(href)) {
            return null;
        }
        const resolved = book.resolveHref(href);
        if (resolved === null) {
            return null;
        }
        let doc = documents.get(resolved.index);
        if (doc === undefined) {
            doc = this._parseReadablePartAsync(book, resolved.index);
            documents.set(resolved.index, doc);
        }
        const parsed = await doc;
        const target = parsed === null ? null : resolved.anchor(parsed);
        return target === 0 ? null : target;
    }

    /**
     * Section [index]'s document as far as it parses: a file that isn't valid
     * XHTML gives the part before the error, whose links still count. Null when
     * the section has no document; a file that can't be read rejects.
     */
    private async _parseReadablePartAsync(
        book: FoliateBook,
        index: number,
    ): Promise<Document | null> {
        // foliate resolves a file the package lists outside the spine to
        // index -1, which names no section.
        const section = book.sections[index];
        if (section?.createDocument === undefined) {
            return null;
        }
        return section.createDocument();
    }
}
