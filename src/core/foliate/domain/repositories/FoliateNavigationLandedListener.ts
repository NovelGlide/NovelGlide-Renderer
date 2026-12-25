/** Hears that a navigation of the view in viewport landed. */
export interface FoliateNavigationLandedListener {
    /** The view in viewport now holds the page at [cfi]; it may not be drawn yet. */
    onNavigationLanded(cfi: string): void;
}
