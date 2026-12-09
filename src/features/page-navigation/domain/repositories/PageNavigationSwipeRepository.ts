/** The swipes a section document hands the paginator. */
export interface PageNavigationSwipeRepository {
    /**
     * Stops each swipe in [doc] before the paginator sees it while
     * [isBlocking] answers true; asked on every move.
     */
    blockSwipes(doc: Document, isBlocking: () => boolean): void;
}
