declare module '@foliate/fixed-layout.js' {
    /**
     * foliate's renderer of a pre-paginated book (`<foliate-fxl>`): one page, or
     * two side by side as a spread, each a section document in a frame scaled
     * to fit. It lays no text out, so it has no pages and no column count. Our
     * fork gives each loaded page an overlayer, and `getContents()` lists each
     * with its `index` and `overlayer` (gotcha #43).
     */
    export class FixedLayout extends HTMLElement {
        /** The section in view: the one on the side the last move landed on. */
        readonly index: number;

        /** Where [section] sits in the spreads, or undefined for a section no spread holds. */
        getSpreadOf(
            section: import('./FoliateSection').FoliateSection,
        ): import('./FoliateFixedLayoutSpreadPlace').FoliateFixedLayoutSpreadPlace | undefined;

        /** Whether the book reads right to left, so a spread's first page is its right one. */
        readonly rtl: boolean;

        /** Shows spread [index] on its first page, or on `center` if asked (gotcha #43). */
        goToSpread(index: number, side: string, reason?: string): Promise<unknown>;

        /** The frames on screen, one per page of the spread. */
        getContents(): import('./FoliateLoadedContent').FoliateLoadedContent[];
    }
}
