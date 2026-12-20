import type { FixedLayout } from '@foliate/fixed-layout.js';

import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import type { FoliateBook } from '@src/core/foliate/types/FoliateBook';
import { FakeBookSection } from '../../../../support/FakeBookSection';

/**
 * `FoliateFixedLayoutDataSource.findPlace`: where the spread of a fixed-layout book in
 * view sits, which foliate's `FixedLayout` does not say.
 *
 * The renderer is a stand-in with the two things the finder reads: `index`
 * (the section on screen) and `getSpreadOf(section)`. The test gives each
 * section the spread it sits in and the side it is on.
 *
 * Techniques: equivalence partitioning (a book shown a page at a time, in
 * pairs, a section no spread holds), boundary-value (the first and last
 * spread, a one-spread book, a chapter's first and last spread), decision
 * table (the chapter of a section over the table of contents' starts).
 */

/** Where one section sits: the spread it is in and the side of it. */
interface SectionPlace {
    spread: number;
    side: string;
}

/** The stand-in `FixedLayout`: [placeOfSection] holds the place of each section. */
class FakeFixedLayout extends HTMLElement {
    index = 0;

    /** The place of each section; undefined for a section no spread holds. */
    placeOfSection: (SectionPlace | undefined)[] = [];

    getSpreadOf(section: FakeBookSection): { index: number; side: string } | undefined {
        const place = this.placeOfSection[Number(section.id)];
        return place === undefined ? undefined : { index: place.spread, side: place.side };
    }
}

customElements.define('fake-fixed-layout', FakeFixedLayout);

describe('FoliateFixedLayoutDataSource.findPlace', () => {
    const finder = new FoliateFixedLayoutDataSource();

    /** A book of [count] sections, named by their position. */
    function buildBook(count: number): FoliateBook {
        const sections = Array.from({ length: count }, (_, index) => new FakeBookSection(String(index)));
        return { sections } as never;
    }

    /** A renderer showing section [index] of sections [placeOfSection] lays out in spreads. */
    function buildRenderer(
        placeOfSection: (SectionPlace | undefined)[],
        index: number,
    ): FixedLayout {
        const renderer = document.createElement('fake-fixed-layout') as FakeFixedLayout;
        renderer.index = index;
        renderer.placeOfSection = placeOfSection;
        return renderer as never;
    }

    /** Every section on its own spread, centred: a book shown a page at a time. */
    function singles(count: number): SectionPlace[] {
        return Array.from({ length: count }, (_, spread) => ({ spread, side: 'center' }));
    }

    /**
     * Sections paired from the second: the first alone, then two to a spread,
     * right side first. Spreads of a book of 6: [0] [1 2] [3 4] [5].
     */
    function pairs(count: number): SectionPlace[] {
        return Array.from({ length: count }, (_, section) => ({
            spread: Math.ceil(section / 2),
            side: section % 2 === 0 ? 'right' : 'left',
        }));
    }

    function findAt(placeOfSection: SectionPlace[], index: number, chapterStarts: number[] = []) {
        return finder.findPlace(
            buildRenderer(placeOfSection, index),
            buildBook(placeOfSection.length),
            chapterStarts,
        );
    }

    /** The page and the page count of the chapter [place] says. */
    function chapterOf(place: ReturnType<typeof findAt>): number[] {
        return [place!.chapterCurrentPage, place!.chapterTotalPage];
    }

    it('has no place for a renderer that is not fixed-layout', () => {
        const paginator = document.createElement('div');

        expect(finder.findPlace(paginator as never, buildBook(3), [])).toBeNull();
    });

    describe('the book\'s ends', () => {
        it.each([
            [0, true, false],
            [1, false, false],
            [2, false, false],
            [3, false, true],
        ])('reads spread %i of a book shown a page at a time as start %s, end %s', (
            index,
            isAtStart,
            isAtEnd,
        ) => {
            const place = findAt(singles(4), index)!;

            expect({ isAtStart: place.isAtStart, isAtEnd: place.isAtEnd }).toEqual({ isAtStart, isAtEnd });
        });

        it.each([
            [0, true, false],
            [1, false, false],
            [2, false, false],
            [3, false, false],
            [4, false, false],
            [5, false, true],
        ])('reads section %i of a paired book as start %s, end %s', (index, isAtStart, isAtEnd) => {
            const place = findAt(pairs(6), index)!;

            expect({ isAtStart: place.isAtStart, isAtEnd: place.isAtEnd }).toEqual({ isAtStart, isAtEnd });
        });

        it('is both ends for a book of one spread', () => {
            const place = findAt(singles(1), 0)!;

            expect({ isAtStart: place.isAtStart, isAtEnd: place.isAtEnd }).toEqual({
                isAtStart: true,
                isAtEnd: true,
            });
        });
    });

    describe('how many pages the spread lays out', () => {
        it('is one for a page on its own', () => {
            expect(findAt(singles(3), 1)!.columnCount).toBe(1);
        });

        it.each([[0], [1], [2]])('is two for section %i of a pair, a blank side too', (index) => {
            expect(findAt(pairs(3), index)!.columnCount).toBe(2);
        });

        it('is one for a section no spread holds', () => {
            const places: (SectionPlace | undefined)[] = [{ spread: 0, side: 'left' }, undefined];

            const place = finder.findPlace(buildRenderer(places, 1), buildBook(2), [])!;

            expect(place.columnCount).toBe(1);
        });
    });

    describe('the section in view', () => {
        it.each([[0], [3], [5]])('is reported as %i', (index) => {
            expect(findAt(pairs(6), index)!.sectionIndex).toBe(index);
        });
    });

    describe('the pages the spread shows', () => {
        it.each([[0], [1], [2]])('is section %i alone in a book shown a page at a time', (index) => {
            expect(findAt(singles(3), index)!.pageSectionIndexes).toEqual([index]);
        });

        it.each([
            [1, [1, 2]],
            [2, [1, 2]],
            [3, [3, 4]],
            [4, [3, 4]],
        ])('is both sections of a pair, in reading order, from section %i', (index, sections) => {
            // Spreads of 6: [0] [1 2] [3 4] [5].
            expect(findAt(pairs(6), index)!.pageSectionIndexes).toEqual(sections);
        });

        it.each([[1], [2]])('is in spine order in a right-to-left book too, from section %i', (index) => {
            // A right-to-left book puts the earlier page on the right: [0] [1r 2l] [3r 4l].
            const rtlPairs = pairs(5).map((place) => ({
                ...place,
                side: place.side === 'left' ? 'right' : 'left',
            }));

            expect(findAt(rtlPairs, index)!.pageSectionIndexes).toEqual([1, 2]);
        });

        it.each([[0], [5]])('is section %i alone when the other side of its pair is blank', (index) => {
            expect(findAt(pairs(6), index)!.pageSectionIndexes).toEqual([index]);
        });

        it('is the section alone when no spread holds it, nor the one after it', () => {
            const places: (SectionPlace | undefined)[] = [{ spread: 0, side: 'left' }, undefined];

            const place = finder.findPlace(buildRenderer(places, 1), buildBook(2), [])!;

            expect(place.pageSectionIndexes).toEqual([1]);
        });
    });

    describe('the page of the chapter', () => {
        it('counts a book with no table of contents as one chapter', () => {
            expect(chapterOf(findAt(singles(5), 3))).toEqual([4, 5]);
        });

        it.each([
            [0, 1, 3],
            [2, 3, 3],
            [3, 1, 3],
            [5, 3, 3],
            [6, 1, 2],
            [7, 2, 2],
        ])('numbers section %i as page %i of the %i its chapter holds', (index, page, total) => {
            // Chapters start at sections 0, 3 and 6 of 8.
            expect(chapterOf(findAt(singles(8), index, [0, 3, 6]))).toEqual([page, total]);
        });

        it('takes the sections before the first chapter start as a chapter of their own', () => {
            expect(chapterOf(findAt(singles(6), 1, [2, 4]))).toEqual([2, 2]);
            expect(chapterOf(findAt(singles(6), 2, [2, 4]))).toEqual([1, 2]);
        });

        it('counts spreads, not sections, in a paired book', () => {
            // Spreads of 6: [0] [1 2] [3 4] [5]; chapters start at sections 1 and 5.
            expect(chapterOf(findAt(pairs(6), 2, [1, 5]))).toEqual([1, 2]);
            expect(chapterOf(findAt(pairs(6), 4, [1, 5]))).toEqual([2, 2]);
            expect(chapterOf(findAt(pairs(6), 5, [1, 5]))).toEqual([1, 1]);
        });

        it('numbers a chapter that starts mid-spread from the spread it starts in', () => {
            // [0] [1 2] [3 4] [5]; a chapter starts at section 2, the right side of [1 2].
            expect(chapterOf(findAt(pairs(6), 3, [2]))).toEqual([2, 3]);
        });

        it('reads a section no spread holds as the first spread', () => {
            const places: (SectionPlace | undefined)[] = [
                { spread: 0, side: 'left' },
                undefined,
                { spread: 1, side: 'left' },
            ];

            const place = finder.findPlace(buildRenderer(places, 1), buildBook(3), [])!;

            expect({ isAtStart: place.isAtStart, chapter: chapterOf(place) })
                .toEqual({ isAtStart: true, chapter: [1, 2] });
        });
    });

    describe('how far into the book the page ends', () => {
        it.each([
            [0, 0.25],
            [1, 0.5],
            [2, 0.75],
            [3, 1],
        ])('reads spread %i of 4 as ending %p of the way through', (index, fraction) => {
            expect(findAt(singles(4), index)!.bookFraction).toBe(fraction);
        });

        it('counts a pair as one page', () => {
            // Spreads of 6: [0] [1 2] [3 4] [5].
            expect(findAt(pairs(6), 2)!.bookFraction).toBe(0.5);
        });
    });
});
