import type { View } from '@foliate/view.js';

import { BookTextHrefTargetDataSource } from './BookTextHrefTargetDataSource';
import { BookTextEpubMarkerDataSource } from './BookTextEpubMarkerDataSource';
import { BookTextEpubMarkerKindEnum } from '../../domain/entities/BookTextEpubMarkerKindEnum';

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
 * Finds the links of a section document that lead to a note though not
 * marked as a footnote reference. Where an href leads depends only on the
 * book's files, never on a layout, so each href is looked up once for the
 * opened book: one finder lives as long as the page, which the Dart reader
 * loads fresh for every book open.
 */
export class BookTextNoteLinkDataSource {
    /**
     * Whether each href, resolved against the book, leads to a note; the
     * promise is kept from the start, so lookups of one href share it.
     * Never evicted: it holds one answer per href the book's sections link
     * with, and goes with the page.
     */
    private readonly _leadsToNoteByHref = new Map<string, Promise<boolean>>();
    private readonly _epubMarkerReader = new BookTextEpubMarkerDataSource();

    /**
     * The links of [doc], the laid-out document of section [sectionIndex] of
     * [book], whose target {@link _isPartOfNote}, in this section or in
     * another. A link that is itself a part of a note is not looked up: its
     * text is never read.
     */
    async findAsync(
        doc: Document,
        book: View['book'],
        sectionIndex: number,
    ): Promise<ReadonlySet<Element>> {
        const section = book.sections[sectionIndex];
        // One finder for the hrefs looked up now, so a file several of them
        // lead into is parsed once.
        const targets = new BookTextHrefTargetDataSource(book);
        const links = Array.from(doc.querySelectorAll('a[href]')).filter((link) => (
            !this._epubMarkerReader.has(link, BookTextEpubMarkerKindEnum.Noteref)
            && !this._isPartOfNote(link)
        ));
        const leadsToNoteOfEach = await Promise.all(links.map((link) => {
            // The selector picked only links that have an href.
            const href = link.getAttribute('href')!;
            // As foliate's view resolves a link it follows.
            return this._isNoteTargetAsync(targets, section.resolveHref?.(href) ?? href);
        }));
        return new Set(links.filter((_, index) => leadsToNoteOfEach[index]));
    }

    private _isNoteTargetAsync(
        targets: BookTextHrefTargetDataSource,
        href: string,
    ): Promise<boolean> {
        let leadsToNote = this._leadsToNoteByHref.get(href);
        if (leadsToNote === undefined) {
            leadsToNote = this._isTargetPartOfNoteAsync(targets, href);
            this._leadsToNoteByHref.set(href, leadsToNote);
        }
        return leadsToNote;
    }

    private async _isTargetPartOfNoteAsync(
        targets: BookTextHrefTargetDataSource,
        href: string,
    ): Promise<boolean> {
        const target = await targets.findAsync(href);
        return target !== null && this._isPartOfNote(target);
    }

    /**
     * Whether [element] is a part of a note: it is marked as a footnote or an
     * endnote, or an element around it is, or is a notes container. A notes
     * container itself is not a part of a note: a link to it names the notes
     * as a whole, as 「見書末註釋」 does.
     */
    private _isPartOfNote(element: Element): boolean {
        if (NOTE_MARKERS.some((kind) => this._epubMarkerReader.has(element, kind))) {
            return true;
        }
        for (let at = element.parentElement; at !== null; at = at.parentElement) {
            const holder = at;
            if (NOTE_HOLDER_MARKERS.some((kind) => this._epubMarkerReader.has(holder, kind))) {
                return true;
            }
        }
        return false;
    }
}
