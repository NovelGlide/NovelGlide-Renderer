/** Who is told what Flutter asks of page navigation. */
export interface PageNavigationHostListener {
    /** Flutter asked for the previous page in reading order. */
    onPrevPageAsync(): Promise<void>;

    /** Flutter asked for the next page in reading order. */
    onNextPageAsync(): Promise<void>;

    /** Flutter asked to go to [destination] (a CFI, a fraction or an href). */
    onGotoAsync(destination: string): Promise<void>;

    /** Flutter switched the swipe that turns pages on or off. */
    onGestureEnabled(isEnabled: boolean): void;
}
