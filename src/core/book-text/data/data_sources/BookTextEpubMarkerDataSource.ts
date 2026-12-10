import { BookTextEpubMarkerAttributeEntity } from '../../domain/entities/BookTextEpubMarkerAttributeEntity';
import { BookTextEpubMarkerKindEnum } from '../../domain/entities/BookTextEpubMarkerKindEnum';
import { BookTextEpubMarkerTokensEntity } from '../../domain/entities/BookTextEpubMarkerTokensEntity';

/** The EPUB structural-semantics namespace `epub:type` lives in. */
const OPS_NAMESPACE = 'http://www.idpf.org/2007/ops';

export const TOKENS_BY_KIND: Readonly<
    Record<BookTextEpubMarkerKindEnum, BookTextEpubMarkerTokensEntity>
> = {
    [BookTextEpubMarkerKindEnum.Noteref]: new BookTextEpubMarkerTokensEntity(['noteref'], ['doc-noteref']),
    [BookTextEpubMarkerKindEnum.Footnote]: new BookTextEpubMarkerTokensEntity(['footnote'], ['doc-footnote']),
    // `rearnote` is the deprecated EPUB name for an endnote.
    [BookTextEpubMarkerKindEnum.Endnote]: new BookTextEpubMarkerTokensEntity(['endnote', 'rearnote'], ['doc-endnote']),
    // `rearnotes` is the deprecated EPUB name for an endnotes container.
    [BookTextEpubMarkerKindEnum.EndnoteCollection]: new BookTextEpubMarkerTokensEntity(['endnotes', 'rearnotes'], ['doc-endnotes']),
    // DPUB-ARIA has no `doc-footnotes`.
    [BookTextEpubMarkerKindEnum.FootnoteCollection]: new BookTextEpubMarkerTokensEntity(['footnotes'], []),
    [BookTextEpubMarkerKindEnum.Pagebreak]: new BookTextEpubMarkerTokensEntity(['pagebreak'], ['doc-pagebreak']),
    [BookTextEpubMarkerKindEnum.Pullquote]: new BookTextEpubMarkerTokensEntity(['pullquote'], ['doc-pullquote']),
};

/** Markers whose element is a note. */
const NOTE_MARKERS: readonly BookTextEpubMarkerKindEnum[] = [
    BookTextEpubMarkerKindEnum.Footnote,
    BookTextEpubMarkerKindEnum.Endnote,
];

/**
 * Markers of an element whose content is a part of a note: a note, or a
 * notes container, whose notes need no marker of their own.
 */
const NOTE_HOLDER_MARKERS: readonly BookTextEpubMarkerKindEnum[] = [
    ...NOTE_MARKERS,
    BookTextEpubMarkerKindEnum.EndnoteCollection,
    BookTextEpubMarkerKindEnum.FootnoteCollection,
];

/**
 * `epub:type` reaches the renderer in the OPS namespace from a section parsed
 * as XHTML, and as a plain attribute named `epub:type` from one parsed as
 * HTML (iOS, gotcha #17), which has no namespaces.
 */
const ATTRIBUTES: readonly BookTextEpubMarkerAttributeEntity[] = [
    new BookTextEpubMarkerAttributeEntity(
        (element) => element.getAttributeNS(OPS_NAMESPACE, 'type'),
        (tokens) => tokens.types,
    ),
    new BookTextEpubMarkerAttributeEntity(
        (element) => element.getAttribute('epub:type'),
        (tokens) => tokens.types,
    ),
    new BookTextEpubMarkerAttributeEntity(
        (element) => element.getAttribute('role'),
        (tokens) => tokens.roles,
    ),
];

/**
 * The one owner of the markers a book puts on its elements: which values mean
 * which kind, and how they are read from an element. `book-content.sass` hides
 * footnote bodies by selectors written by hand, so a change to the footnote
 * or noteref values or attributes here needs the same change there.
 */
export class BookTextEpubMarkerDataSource {
    /** Whether [element] itself, apart from its ancestors, is marked as [kind]. */
    has(element: Element, kind: BookTextEpubMarkerKindEnum): boolean {
        const tokens = TOKENS_BY_KIND[kind];
        return ATTRIBUTES.some((attribute) => {
            const words = attribute.read(element)?.split(/\s/);
            return attribute.listTokens(tokens).some((token) => words?.includes(token) ?? false);
        });
    }

    /**
     * Whether [element] holds a footnote's content: marked as a footnote and
     * not as a footnote reference, as `<a epub:type="noteref footnote">` is a
     * reference a reader taps.
     */
    isFootnoteBody(element: Element): boolean {
        return this.has(element, BookTextEpubMarkerKindEnum.Footnote)
            && !this.has(element, BookTextEpubMarkerKindEnum.Noteref);
    }

    /**
     * Whether [element], or an element around it, is a footnote body
     * ({@link isFootnoteBody}); never for no element.
     */
    isInFootnoteBody(element: Element | null): boolean {
        for (let at: Element | null = element; at !== null; at = at.parentElement) {
            if (this.isFootnoteBody(at)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Whether [element] is a part of a note: it is marked as a footnote or an
     * endnote, or an element around it is, or is a notes container. A notes
     * container itself is not a part of a note: a link to it names the notes
     * as a whole, as 「見書末註釋」 does.
     */
    isPartOfNote(element: Element): boolean {
        if (NOTE_MARKERS.some((kind) => this.has(element, kind))) {
            return true;
        }
        for (let at = element.parentElement; at !== null; at = at.parentElement) {
            const holder = at;
            if (NOTE_HOLDER_MARKERS.some((kind) => this.has(holder, kind))) {
                return true;
            }
        }
        return false;
    }

    /**
     * The links of [doc] whose own markup does not tell whether they lead to
     * a note, so only their target can: not marked as a footnote reference,
     * and not a part of a note themselves ({@link isPartOfNote}), as a link
     * inside a note is never read.
     */
    listUnmarkedLinks(doc: Document): Element[] {
        return Array.from(doc.querySelectorAll('a[href]')).filter((link) => (
            !this.has(link, BookTextEpubMarkerKindEnum.Noteref)
            && !this.isPartOfNote(link)
        ));
    }

    /**
     * Gives [element] its plain `epub:type` attribute again in the OPS
     * namespace, when it has only the plain one: foliate reads `epub:type`
     * only through the namespace. Only an attribute is added, never a node,
     * so the section's CFIs stay as they are.
     */
    copyPlainTypeIntoNamespace(element: Element): void {
        const plain = element.getAttribute('epub:type');
        if (plain !== null && !element.hasAttributeNS(OPS_NAMESPACE, 'type')) {
            element.setAttributeNS(OPS_NAMESPACE, 'epub:type', plain);
        }
    }
}
