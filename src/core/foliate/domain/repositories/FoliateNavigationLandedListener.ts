/**
 * Hears that a navigation of the view in viewport is over: a page turn, a
 * voice's follow, a tapped link's jump, a jump asked for or the opening of a
 * book. One that failed is told too, with the page then in view.
 */
export interface FoliateNavigationLandedListener {
    /** The view in viewport now holds the page at [cfi]; it may not be drawn yet. */
    onNavigationLanded(cfi: string): void;
}
