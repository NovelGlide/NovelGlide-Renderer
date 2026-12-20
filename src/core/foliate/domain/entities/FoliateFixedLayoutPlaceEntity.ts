/**
 * Where the spread in view of a fixed-layout book sits: whether it is the
 * book's first or last place, how many pages its layout holds, and which page
 * of its chapter it is. A page here is a spread, as a column pair is one page
 * in a reflowed book's spread layout.
 */
export class FoliateFixedLayoutPlaceEntity {
    constructor(
        /** The section the spread's reader is on: the one on the side the last move landed on. */
        readonly sectionIndex: number,
        readonly isAtStart: boolean,
        readonly isAtEnd: boolean,
        /** How many pages the spread lays out: 2 for a pair (a blank side too), 1 for one alone. */
        readonly columnCount: number,
        /** The spread's number in its chapter, from 1. */
        readonly chapterCurrentPage: number,
        /** How many spreads the chapter holds. */
        readonly chapterTotalPage: number,
        /** How far into the book the end of the spread is, 0 to 1. */
        readonly bookFraction: number,
        /** The section of each page the spread shows, in reading order: one, or two for a pair. */
        readonly pageSectionIndexes: number[],
    ) {}
}
