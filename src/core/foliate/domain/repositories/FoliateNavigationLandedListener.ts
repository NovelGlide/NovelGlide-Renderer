/**
 * Hears that a navigation of the view in viewport is over: a page turn, a
 * voice's follow, a tapped link's jump or a jump asked for. A turn, a follow or
 * a link's jump that failed is told too, with the page then in view; a jump
 * asked for that did not reach its target is not.
 */
export interface FoliateNavigationLandedListener {
    /** The view in viewport now holds the page at [cfi]; it may not be drawn yet. */
    onNavigationLanded(cfi: string): void;
}
