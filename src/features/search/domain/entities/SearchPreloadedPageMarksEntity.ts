/**
 * The search marks drawn on an off-screen view: those at [cfis], which held
 * [count] then (it grows as more is marked), with the one at
 * [currentCfi] as the current match.
 */
export class SearchPreloadedPageMarksEntity {
    constructor(
        readonly cfis: ReadonlySet<string>,
        readonly count: number,
        readonly currentCfi: string | null,
    ) {}

    /** Whether [marks] are these; undefined, when none were drawn, are not. */
    isSameAs(marks: SearchPreloadedPageMarksEntity | undefined): boolean {
        return marks?.cfis === this.cfis
            && marks.count === this.count
            && marks.currentCfi === this.currentCfi;
    }
}
