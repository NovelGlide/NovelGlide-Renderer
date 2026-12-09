/** Where a section sits in a fixed-layout book's spreads, as `FixedLayout.getSpreadOf` answers. */
export interface FoliateFixedLayoutSpreadPlace {
    /** The spread's position in the book, from 0. */
    index: number;
    /** Which side of the spread the section is on: `left`, `right` or `center`. */
    side: string;
}
