/**
 * The values `book-content.sass` reads from a section document's root: the
 * reader's font size in px, line height as a multiple of the book's and the text colour the section
 * takes (`inherit` keeps the book's).
 */
export class TextStyleVariablesEntity {
    constructor(
        readonly fontSize: number,
        readonly lineHeightScale: number,
        readonly fontColor: string,
    ) {}
}
