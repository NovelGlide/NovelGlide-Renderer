import type { FoliateBook, FoliateTocItem } from '../../types/FoliateBook';
import type { FoliateSection } from '../../types/FoliateSection';

/**
 * `%XX` escapes of the URI-reserved characters `# $ & + , / : ; = ? @` — the
 * only escapes `decodeURI` leaves in place.
 */
const RESERVED_ESCAPE = /%(?:2[346BCF]|3[ABDF]|40)/gi;

/**
 * The bridge between foliate's hrefs and the file names the Dart side speaks
 * (gotcha #31).
 *
 * Dart names a chapter by its file name with every `%XX` decoded. The one other
 * form it sends is a place to go to, which may be a URL as the book writes it
 * (`OEBPS/ch%201.xhtml#p2`): foliate resolves that one itself, once
 * `decodeAnchor` has read its anchor. foliate keys a section by `decodeURI`
 * of the href the book wrote, which decodes every escape except the reserved ones — those stay
 * as the book wrote them, and a book may write `&` either raw or as `%26`.
 * Decoding the reserved escapes is therefore the one step from a foliate
 * spelling to Dart's name, and a Dart name is compared as it arrives.
 *
 * Two foliate spellings have lost the name before it reaches this class:
 * - `decodeURI` also turns `%25` into `%`, so a file whose literal name has a
 *   `%` before a reserved escape (`a%26b.xhtml`, written `a%2526b.xhtml`) reads
 *   the same as `a&b.xhtml`.
 * - A TOC href has been through `decodeURI` twice, so there a literal `%`
 *   before any two hex digits is decoded too (`100%41.xhtml` reads as
 *   `100A.xhtml`). A section id has been through it once and keeps that name.
 */
export class FoliateSectionHrefDataSource {
    /** The file name a foliate section id (`book.sections[i].id`) names. */
    readSectionFileName(sectionId: string): string {
        return sectionId.replace(RESERVED_ESCAPE, (escape) => decodeURIComponent(escape));
    }

    /**
     * The file name a foliate TOC href names, the fragment dropped. A `#` in a
     * foliate href always starts the fragment, since a `#` inside a file name
     * stays `%23` under `decodeURI`.
     */
    readTocFileName(tocHref: string): string {
        const hash = tocHref.indexOf('#');
        return this.readSectionFileName(hash >= 0 ? tocHref.slice(0, hash) : tocHref);
    }

    /**
     * The index of the section [item], an entry of [book]'s table of contents,
     * points at; null when it links nowhere or to a file the spine lacks. The
     * file is matched by section id, as foliate matches it for the page label,
     * so the index is always one of `book.sections`.
     */
    findTocSectionIndex(book: FoliateBook, item: FoliateTocItem): number | null {
        if (typeof item.href !== 'string' || book.splitTOCHref === undefined) {
            return null;
        }
        const [sectionId] = book.splitTOCHref(item.href);
        const index = book.sections.findIndex((section) => section.id === sectionId);
        return index === -1 ? null : index;
    }

    /**
     * Whether foliate can take [href] through the `decodeURI` its resolveHref
     * runs on the file part of every href it resolves. A `%` that does not begin an escape
     * (`100%.xhtml`, a Dart name for a file literally called that) cannot.
     */
    isDecodable(href: string): boolean {
        try {
            decodeURI(href.split('#')[0]);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * The index of the section Dart's [fileName] names, or null when none does.
     * [fileName] is relative to the package document or to the container, so a
     * section matches when its file name equals it or ends with it at a `/`.
     * When several do (`ch.xhtml` against both `OEBPS/ch.xhtml` and
     * `OEBPS/sub/ch.xhtml`), the shortest id is the one the name joins to.
     */
    findSectionIndex(
        sections: readonly FoliateSection[],
        fileName: string,
    ): number | null {
        let found: number | null = null;
        let foundLength = Infinity;
        sections.forEach((section, index) => {
            const name = this.readSectionFileName(section.id);
            const isMatch = name === fileName || name.endsWith(`/${fileName}`);
            if (isMatch && name.length < foundLength) {
                found = index;
                foundLength = name.length;
            }
        });
        return found;
    }

    /**
     * [href] with the anchor after its `#` decoded: a URL escapes the element
     * id it names, and foliate looks that id up as it arrives. The file part
     * stays escaped, for foliate decodes that itself. An anchor that isn't
     * escaped right comes back as it is, and so does a CFI, which is no URL.
     */
    decodeAnchor(href: string): string {
        if (href.startsWith('epubcfi(')) {
            return href;
        }
        try {
            return href.replace(/#.*/, (anchor) => decodeURIComponent(anchor));
        } catch {
            return href;
        }
    }
}
