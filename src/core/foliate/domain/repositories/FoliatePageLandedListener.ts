/** Hears that a view, in viewport or not, landed on a page of a reflowed section. */
export interface FoliatePageLandedListener {
    /**
     * The view of [doc] landed on a page of it: after a turn, a jump or a new
     * layout, before the listeners of the view in viewport hear of it. May
     * come twice for one landing.
     */
    onPageLanded(doc: Document): void;
}
