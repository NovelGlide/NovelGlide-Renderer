/**
 * A layer of marks over the book's text. Its value is the prefix of its
 * overlayer keys, and the attribute `TextMarkDrawingRepositoryImpl` puts on the elements
 * holding the text it marks is built from it (`data-<value>-text`, whose
 * rules `book-content.sass` writes).
 */
export enum TextMarkLayerEnum {
    ReadAloud = 'ng-read-aloud',
}
