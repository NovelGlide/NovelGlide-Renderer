/**
 * The swipes the paginator would turn the page by. A touch inside a section
 * goes to its document and one on the margins around the text to the page
 * itself; neither sees the other's, so each is blocked where it lands.
 */
export interface PageNavigationSwipeRepository {
    /**
     * Stops each swipe in [doc] before the paginator sees it while
     * [isBlocking] answers true; asked on every move and on the lift.
     */
    blockSwipes(doc: Document, isBlocking: () => boolean): void;

    /** As {@link blockSwipes}, for the swipes outside every section's document. */
    blockPageSwipes(isBlocking: () => boolean): void;
}
