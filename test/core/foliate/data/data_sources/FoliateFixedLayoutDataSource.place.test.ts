import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';
import { FoliateFixedLayoutShapeEnum } from '@src/core/foliate/domain/entities/FoliateFixedLayoutShapeEnum';
import type { FoliateBook } from '@src/core/foliate/types/FoliateBook';

/**
 * `FoliateFixedLayoutDataSource.findPlace`: where the spread holding a
 * section of a fixed-layout book sits, which foliate's `FixedLayout` does
 * not say, read from the spread table `buildSpreadTable` keeps.
 *
 * The book is a stand-in: each section has the `layout` our foliate fork
 * gives it, and the spreads are the fork's own `getSpreads` grouping.
 *
 * Techniques: equivalence partitioning (a book shown a page at a time, in
 * pairs, a book that mixes reflowed files in, a reflowed file), boundary-value
 * (the first and last spread, a one-spread book, a chapter's first and last
 * spread), decision table (the chapter of a section over the table of
 * contents' starts).
 */

/** A spine item: laid out as pages ('F') or as text ('R'). */
type Kind = 'F' | 'R';

/** A section of the stand-in book, as far as the data source reads one. */
class PlaceSection {
    constructor(readonly id: string, readonly layout: string) {}
}

describe('FoliateFixedLayoutDataSource.findPlace', () => {
    let finder: FoliateFixedLayoutDataSource;

    beforeEach(() => {
        finder = new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource());
    });

    /** A book of [kinds], read [dir], named by position. */
    function buildBook(kinds: Kind[], dir = 'ltr'): FoliateBook {
        const sections = kinds.map((kind, index) => new PlaceSection(
            String(index), kind === 'F' ? 'pre-paginated' : 'reflowable',
        ));
        return { sections, dir, rendition: { layout: 'pre-paginated' } } as never;
    }

    function fixedPages(count: number): Kind[] {
        return Array.from({ length: count }, (): Kind => 'F');
    }

    /** Where section [index] of [book] sits once its spreads are grouped as [shape]. */
    function findIn(
        book: FoliateBook,
        shape: FoliateFixedLayoutShapeEnum,
        index: number,
        chapterStarts: number[] = [],
        bookFraction: number | null = null,
    ) {
        finder.buildSpreadTable(book, shape);
        return finder.findPlace(book, index, chapterStarts, bookFraction);
    }

    /** Every page on its own: a book shown a page at a time. */
    function findInSingles(count: number, index: number, chapterStarts: number[] = []) {
        return findIn(buildBook(fixedPages(count)), FoliateFixedLayoutShapeEnum.Single, index, chapterStarts);
    }

    /** Pages in pairs from the second, left to right: spreads of 6 are [0] [1 2] [3 4] [5]. */
    function findInPairs(count: number, index: number, chapterStarts: number[] = []) {
        return findIn(buildBook(fixedPages(count)), FoliateFixedLayoutShapeEnum.Paired, index, chapterStarts);
    }

    /** The page and the page count of the chapter [place] says. */
    function chapterOf(place: ReturnType<typeof findIn>): number[] {
        return [place!.chapterCurrentPage, place!.chapterTotalPage];
    }

    it('has no place before a spread table is built', () => {
        expect(finder.findPlace(buildBook(fixedPages(3)), 0, [], null)).toBeNull();
    });

    it('has no place for a reflowed file', () => {
        expect(findIn(buildBook(['F', 'R', 'F']), FoliateFixedLayoutShapeEnum.Paired, 1)).toBeNull();
    });

    describe('the book\'s ends', () => {
        it.each([
            [0, true, false],
            [1, false, false],
            [2, false, false],
            [3, false, true],
        ])('reads spread %i of a book shown a page at a time as start %s, end %s', (index, isAtStart, isAtEnd) => {
            const place = findInSingles(4, index)!;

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
            const place = findInPairs(6, index)!;

            expect({ isAtStart: place.isAtStart, isAtEnd: place.isAtEnd }).toEqual({ isAtStart, isAtEnd });
        });

        it('is both ends for a book of one spread', () => {
            const place = findInSingles(1, 0)!;

            expect({ isAtStart: place.isAtStart, isAtEnd: place.isAtEnd }).toEqual({ isAtStart: true, isAtEnd: true });
        });

        it('are those of the whole book when reflowed files sit either side', () => {
            const place = findIn(buildBook(['R', 'F', 'F', 'R']), FoliateFixedLayoutShapeEnum.Paired, 1)!;

            expect({ isAtStart: place.isAtStart, isAtEnd: place.isAtEnd }).toEqual({ isAtStart: false, isAtEnd: false });
        });

        it('skip a reflowed file out of the reading order', () => {
            const book = buildBook(['R', 'F', 'R']);
            (book.sections[0] as { linear?: string }).linear = 'no';

            const place = findIn(book, FoliateFixedLayoutShapeEnum.Paired, 1)!;

            expect([place.isAtStart, place.isAtEnd]).toEqual([true, false]);
        });
    });

    describe('how many pages the spread lays out', () => {
        it('is one for a page on its own', () => {
            expect(findInSingles(3, 1)!.columnCount).toBe(1);
        });

        it.each([[0], [1], [2]])('is two for section %i of a pair, a blank side too', (index) => {
            expect(findInPairs(3, index)!.columnCount).toBe(2);
        });
    });

    describe('the section in view', () => {
        it.each([[0], [3], [5]])('is reported as %i', (index) => {
            expect(findInPairs(6, index)!.sectionIndex).toBe(index);
        });
    });

    describe('the pages the spread shows', () => {
        it.each([[0], [1], [2]])('is section %i alone in a book shown a page at a time', (index) => {
            expect(findInSingles(3, index)!.pageSectionIndexes).toEqual([index]);
        });

        it.each([
            [1, [1, 2]],
            [2, [1, 2]],
            [3, [3, 4]],
            [4, [3, 4]],
        ])('is both sections of a pair, in reading order, from section %i', (index, sections) => {
            expect(findInPairs(6, index)!.pageSectionIndexes).toEqual(sections);
        });

        it.each([[1], [2]])('is in spine order in a right-to-left book too, from section %i', (index) => {
            const book = buildBook(fixedPages(5), 'rtl');

            expect(findIn(book, FoliateFixedLayoutShapeEnum.Paired, index)!.pageSectionIndexes).toEqual([1, 2]);
        });

        it.each([[0], [5]])('is section %i alone when the other side of its pair is blank', (index) => {
            expect(findInPairs(6, index)!.pageSectionIndexes).toEqual([index]);
        });

        it('never pairs a page with one across a reflowed file', () => {
            // [0] [1] | text | [3 4]: page 1 waits for a partner that comes only after the text.
            const book = buildBook(['F', 'F', 'R', 'F', 'F']);

            expect([1, 3].map((index) => findIn(book, FoliateFixedLayoutShapeEnum.Paired, index)!.pageSectionIndexes))
                .toEqual([[1], [3, 4]]);
        });
    });

    describe('the page of the chapter', () => {
        it('counts a book with no table of contents as one chapter', () => {
            expect(chapterOf(findInSingles(5, 3))).toEqual([4, 5]);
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
            expect(chapterOf(findInSingles(8, index, [0, 3, 6]))).toEqual([page, total]);
        });

        it('takes the sections before the first chapter start as a chapter of their own', () => {
            expect(chapterOf(findInSingles(6, 1, [2, 4]))).toEqual([2, 2]);
            expect(chapterOf(findInSingles(6, 2, [2, 4]))).toEqual([1, 2]);
        });

        it('counts spreads, not sections, in a paired book', () => {
            // Spreads of 6: [0] [1 2] [3 4] [5]; chapters start at sections 1 and 5.
            expect(chapterOf(findInPairs(6, 2, [1, 5]))).toEqual([1, 2]);
            expect(chapterOf(findInPairs(6, 4, [1, 5]))).toEqual([2, 2]);
            expect(chapterOf(findInPairs(6, 5, [1, 5]))).toEqual([1, 1]);
        });

        it('numbers a chapter that starts mid-spread from the spread it starts in', () => {
            // [0] [1 2] [3 4] [5]; a chapter starts at section 2, the right side of [1 2].
            expect(chapterOf(findInPairs(6, 3, [2]))).toEqual([2, 3]);
        });

        it('counts only the chapter\'s own fixed-layout spreads in a chapter of reflowed files', () => {
            // A chapter of text with one full-page picture in it: the picture is page 1 of 1.
            const book = buildBook(['R', 'R', 'F', 'R', 'R']);

            expect(chapterOf(findIn(book, FoliateFixedLayoutShapeEnum.Single, 2, [0, 1, 4]))).toEqual([1, 1]);
        });
    });

    describe('how far into the book the page ends', () => {
        it.each([
            [0, 0.25],
            [1, 0.5],
            [2, 0.75],
            [3, 1],
        ])('reads spread %i of 4 as ending %p of the way through', (index, fraction) => {
            expect(findInSingles(4, index)!.bookFraction).toBe(fraction);
        });

        it('counts a pair as one page', () => {
            // Spreads of 6: [0] [1 2] [3 4] [5].
            expect(findInPairs(6, 2)!.bookFraction).toBe(0.5);
        });

        it('is the fraction foliate reports when the book mixes reflowed files in', () => {
            const book = buildBook(['R', 'F', 'R']);

            expect(findIn(book, FoliateFixedLayoutShapeEnum.Paired, 1, [], 0.4)!.bookFraction).toBe(0.4);
        });
    });
});
