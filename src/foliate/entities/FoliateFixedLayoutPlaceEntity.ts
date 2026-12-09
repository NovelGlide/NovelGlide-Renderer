/**
 * Where the spread in view of a fixed-layout book sits: whether it is the
 * book's first or last place, and how many pages it shows.
 */
export class FoliateFixedLayoutPlaceEntity {
    constructor(
        readonly isAtStart: boolean,
        readonly isAtEnd: boolean,
        /** How many pages are on screen, 1 or 2. */
        readonly pageCount: number,
    ) {}
}
