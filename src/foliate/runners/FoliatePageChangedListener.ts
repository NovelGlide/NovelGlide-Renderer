/** Hears that the page in view changed, once the column width is repaired. */
export interface FoliatePageChangedListener {
    /** The same relocate as the position's, after the stale column width is repaired. */
    onPageChanged(): void;
}
