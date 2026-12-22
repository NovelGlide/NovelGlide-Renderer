/**
 * How a book's fixed-layout pages are grouped into spreads for one shape and
 * one direction, by section index: the same spreads every fixed-layout view
 * of the book builds (our foliate fork's `getSpreads`), known while the view
 * in viewport shows a reflowed file too. A reflowed file is in no spread.
 */
export class FoliateSpreadTableEntity {
    constructor(
        /** The sections of each spread, in reading order: one, or two for a pair. */
        readonly spreads: ReadonlyArray<readonly number[]>,
        /** Whether each spread shows one page alone and centred. */
        readonly centred: readonly boolean[],
        /** The position of the spread that holds each fixed-layout section. */
        readonly spreadIndexBySection: ReadonlyMap<number, number>,
    ) {}
}
