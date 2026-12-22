declare module '@foliate/spreads.js' {
    /** One spread of fixed-layout pages, as our foliate fork's `getSpreads` builds it. */
    export interface FoliateSpread<TSection> {
        left?: TSection;
        right?: TSection;
        center?: TSection;
    }

    /**
     * The spreads [sections]' fixed-layout pages make, in reading order (our
     * foliate fork): a reflowed file is in none and ends the spread before
     * it; a centered page, or one with no spread, stands alone. [spread] is
     * the book's own spread value: `none` centers every page.
     */
    export function getSpreads<TSection extends import('./FoliateSection').FoliateSection>(
        sections: TSection[],
        options: { rtl: boolean; spread?: string },
    ): Array<FoliateSpread<TSection>>;
}
