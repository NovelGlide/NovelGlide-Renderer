/** What a move of the view is for. */
export enum FoliatePageMoveKindEnum {
    /** A page turn, or a voice's follow. */
    Turn = 'turn',

    /** A jump to a place: a table of contents entry, a search result, a link. */
    Jump = 'jump',

    /** The move to the place a book opens at. */
    Opening = 'opening',
}
