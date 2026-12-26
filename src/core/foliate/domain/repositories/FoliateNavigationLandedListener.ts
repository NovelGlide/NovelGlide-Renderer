/**
 * Hears that a navigation of the view in viewport is over: a page turn, a
 * voice's follow, a tapped link's jump, a jump asked for or the opening of a
 * book. One that failed is told too, with the page then in view; only a book
 * that fails to open is not, as no page of it is in view.
 */
export interface FoliateNavigationLandedListener {
    /** The view in viewport now holds the page at [cfi]; it may not be drawn yet. */
    onNavigationLanded(cfi: string): void;
}
