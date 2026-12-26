/** What a move of the view is for. */
export enum FoliatePageMoveKindEnum {
    /** A turn to the page on the left. */
    TurnLeft = 'turnLeft',

    /** A turn to the page on the right. */
    TurnRight = 'turnRight',

    /** A turn to the next page in reading order. */
    TurnForward = 'turnForward',

    /** A voice's move to the place it reads. */
    FollowVoice = 'followVoice',

    /** A jump to a place the host names: a table of contents entry, a search result. */
    Jump = 'jump',

    /** A jump to where a link in the text leads. */
    LinkJump = 'linkJump',

    /** The move to the place a book opens at. */
    Opening = 'opening',
}
