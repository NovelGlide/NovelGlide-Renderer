/** What a book's markup can mark an element as. */
export enum BookTextEpubMarkerKindEnum {
    Noteref,
    Footnote,
    Endnote,
    /** The container of a work's or a section's endnotes, not a note itself. */
    EndnoteCollection,
    /** The container of a work's or a section's footnotes, not a note itself. */
    FootnoteCollection,
    Pagebreak,
    Pullquote,
}
