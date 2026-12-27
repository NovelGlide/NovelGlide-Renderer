/** Hears of the jumps the reader makes by tapping a link in the text. */
export interface FoliateLinkJumpListener {
    /** A link was tapped, and the view is about to leave its page for the link's target. */
    onLinkJumpStarted(): void;

    /**
     * The jump last started is over: the view holds the link's target
     * ([hasReached]), or could not reach it and kept its page.
     */
    onLinkJumpEnded(hasReached: boolean): void;
}
