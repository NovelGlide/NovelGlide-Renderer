/**
 * The values `book-content.sass` reads from a section document's root: the
 * reader's font size in px, line height and the text colour the section
 * takes (`inherit` keeps the colours the book gives its text).
 */
export class TextStyleVariablesEntity {
    constructor(
        readonly fontSize: number,
        readonly lineHeight: number,
        readonly fontColor: string,
    ) {}
}
