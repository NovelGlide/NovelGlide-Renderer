/**
 * What the paginator shows of a section: which of its pages, and how many
 * sides (the columns of a two-page spread) that page has something on.
 */
export class PageNumberPlaceEntity {
    constructor(
        /** The page in view, counted from 1; a spread is one. */
        readonly page: number,
        /** The pages the section has. */
        readonly pageCount: number,
        /** The sides of a page: 2 in a spread, else 1. */
        readonly sideCount: number,
        /** Whether the section leaves the first side of its first page blank. */
        readonly hasBlankFirstSide: boolean,
        /** Whether nothing is on the last side of the page in view, at the section's end. */
        readonly hasBlankLastSide: boolean,
    ) {}

    /**
     * The number of each side in view, in reading order; null for a side with
     * none: a blank side, which isn't counted either, and the only side of a section.
     */
    buildNumbers(): (number | null)[] {
        const firstSide = (this.page - 1) * this.sideCount + (this.hasBlankFirstSide ? 0 : 1);
        const numbers = Array.from({ length: this.sideCount }, (_, i) => firstSide + i);
        // Before the first page the numbers are below 1.
        const isPastSection = this.page > this.pageCount;
        return numbers.map((number, i) => {
            const isBlank = number < 1 || (this.hasBlankLastSide && i === this.sideCount - 1);
            return isPastSection || isBlank || this._hasOneSide ? null : number;
        });
    }

    private get _hasOneSide(): boolean {
        const blankSideCount = Number(this.hasBlankFirstSide) + Number(this.hasBlankLastSide);
        return this.pageCount === 1 && this.sideCount - blankSideCount <= 1;
    }
}
