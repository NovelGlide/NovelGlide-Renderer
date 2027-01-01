/** What a move of the view is for. */
export enum FoliatePageMoveKindEnum {
    /** A turn to the previous page in reading order. */
    TurnBackward = 'turnBackward',

    /** A turn to the next page in reading order. */
    TurnForward = 'turnForward',

    /** A voice's move to the place it reads. */
    FollowVoice = 'followVoice',

    /** A move to the page the browser itself scrolled to, for a screen reader. */
    FollowScroll = 'followScroll',

    /** A jump to a place the host names: a table of contents entry, a search result. */
    Jump = 'jump',

    /** A jump to where a link in the text leads. */
    LinkJump = 'linkJump',

    /** The move to the place a book opens at. */
    Opening = 'opening',
}
