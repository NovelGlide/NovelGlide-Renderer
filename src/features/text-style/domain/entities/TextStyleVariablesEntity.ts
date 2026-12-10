/**
 * The values `book-content.sass` reads from a section document's root: the
 * reader's font size in px, line height, the text colour the section takes
 * (`inherit` keeps the book's) and the theme's text colour.
 */
export class TextStyleVariablesEntity {
    constructor(
        readonly fontSize: number,
        readonly lineHeight: number,
        readonly fontColor: string,
        readonly themeFontColor: string,
    ) {}
}
