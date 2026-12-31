/**
 * The sizes a book gives a section document, which the reader's are taken by: its
 * root's and its body's font size in px, and its body's line height in times that size.
 */
export class TextStyleBookSizesEntity {
    constructor(
        readonly rootFontSize: number,
        readonly bodyFontSize: number,
        readonly bodyLineHeight: number,
    ) {}
}
