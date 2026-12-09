/**
 * How a fixed-layout book's pages are grouped into spreads. The values are
 * what `FixedLayout.open` reads from the book's `rendition.spread`.
 */
export enum FoliateFixedLayoutShapeEnum {
    /** Every page on its own, centred: foliate's `none`. */
    Single = 'none',
    /** Pages paired side by side, whatever the screen's shape: foliate's `both`. */
    Paired = 'both',
}
