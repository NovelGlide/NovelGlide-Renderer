import type { FoliateBook } from '../../../foliate/types/FoliateBook';
import type { BookTextBlockEntity } from '../entities/BookTextBlockEntity';
import type { BookTextEpubMarkerKindEnum } from '../entities/BookTextEpubMarkerKindEnum';

/**
 * What a section document holds for a reader (gotcha #39): its read text,
 * judged on its laid-out document, and what its markup marks. The judgement
 * of a document is kept until {@link forgetJudgements}.
 */
export interface BookTextDocumentRepository {
    /**
     * The blocks of [doc]'s read text, in document order. [doc] is the
     * laid-out document of section [sectionIndex] of [book], where its links
     * lead.
     */
    listBlocksAsync(
        doc: Document,
        book: FoliateBook,
        sectionIndex: number,
    ): Promise<readonly BookTextBlockEntity[]>;

    /**
     * Drops the judgement of every document, so each is judged again in the
     * layout that settled; a read already started answers from its own.
     */
    forgetJudgements(): void;

    /** Whether [node] is text the reader can see on the page, read or not (gotcha #42). */
    isVisibleOnPage(node: Text): boolean;

    /**
     * Whether the book itself writes a reading over [node] (`ruby`), or [node]
     * is such a reading.
     */
    isInRubyWithReading(node: Text): boolean;

    /**
     * Whether [element] carries the marker [kind] (`epub:type` with or
     * without the namespace, or `role`).
     */
    hasMarker(element: Element, kind: BookTextEpubMarkerKindEnum): boolean;

    /**
     * Copies [element]'s plain `epub:type` into the namespaced attribute, which
     * a section parsed as HTML (iOS, gotcha #17) lacks and foliate reads.
     */
    copyPlainTypeIntoNamespace(element: Element): void;

    /**
     * Whether the element [href] names in [book], or an element around it, is
     * a footnote body, read from the section parsed apart from any view.
     * False when [href] names no element.
     */
    isInFootnoteBodyAsync(book: FoliateBook, href: string): Promise<boolean>;
}
