import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';
import { FoliateFixedLayoutShapeEnum } from '@src/core/foliate/domain/entities/FoliateFixedLayoutShapeEnum';
import type { FoliateBook } from '@src/core/foliate/types/FoliateBook';
import {
    buildFixedLayoutBook,
    PageDirectionEnum,
    PageSpreadPlacementEnum,
    SpreadGroupingEnum,
} from '../../../../support/FakeFixedLayoutView';

/**
 * `FoliateFixedLayoutDataSource`: which key a spread has (the smallest
 * section index it holds) and which section a turn comes to from one, over
 * the spread table `buildSpreadTable` groups with our foliate fork's
 * `getSpreads`, the grouping every fixed-layout view of the book uses.
 *
 * Techniques: equivalence partitioning (a book in pairs, a page at a time, an
 * rtl book, a book that mixes reflowed files in), boundary-value (the first
 * and last spread, a book of one spread), error guessing (two centered pages
 * in a row, a reflowed file out of the reading order).
 */

const FORWARD = 1;

const BACKWARD = -1;

/** Seven plain pages in pairs: the cover alone on the right, then 1+2, 3+4 and 5+6. */
const PAIRED_PAGE_COUNT = 7;

/** Five items whose second and third both say `page-spread-center`: the spreads are [0] [1] [2] [3 4]. */
const CENTER_PLACEMENTS = [null, PageSpreadPlacementEnum.Center, PageSpreadPlacementEnum.Center, null, null];

describe('FoliateFixedLayoutDataSource', () => {
    let finder: FoliateFixedLayoutDataSource;

    beforeEach(() => {
        finder = new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource());
    });

    /** A fixed-layout book of [count] pages read [dir], its table built as [grouping]. */
    function openBook(
        count: number,
        dir: PageDirectionEnum,
        grouping: SpreadGroupingEnum,
        placements: Array<PageSpreadPlacementEnum | null> = [],
    ): FoliateBook {
        const book = buildFixedLayoutBook(count, dir, grouping, placements) as never as FoliateBook;
        finder.buildSpreadTable(book, grouping as string as FoliateFixedLayoutShapeEnum);
        return book;
    }

    /** A book whose sections [reflowed] are laid out as text, the rest as pages in pairs. */
    function openMixedBook(count: number, reflowed: number[]): FoliateBook {
        const book = buildFixedLayoutBook(count, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both) as never as FoliateBook;
        book.sections.forEach((section, index) => {
            (section as { layout?: string }).layout = reflowed.includes(index) ? 'reflowable' : 'pre-paginated';
        });
        finder.buildSpreadTable(book, FoliateFixedLayoutShapeEnum.Paired);
        return book;
    }

    describe('findSpreadKey', () => {
        it.each([
            ['the cover, alone in its spread', 0, 0],
            ['the left page of a pair', 1, 1],
            ['[S10] the right page of a pair: the key is the left page, the smaller section', 2, 1],
            ['the left page of the next pair', 3, 3],
            ['the right page of the last pair', 6, 5],
        ])('%s', (_name, sectionIndex, key) => {
            openBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);

            expect(finder.findSpreadKey(sectionIndex)).toBe(key);
        });

        it.each([
            ['[S7] the right page of a right-to-left pair, whose first page is on the right', 1, 1],
            ['[S7] the left page of a right-to-left pair, the later section', 2, 1],
            ['[S7] the left page of the last right-to-left pair', 6, 5],
        ])('%s', (_name, sectionIndex, key) => {
            openBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Rtl, SpreadGroupingEnum.Both);

            expect(finder.findSpreadKey(sectionIndex)).toBe(key);
        });

        it.each([
            ['right to left it joins the page before it, on its left', PageDirectionEnum.Rtl, [0, 1, 1]],
            ['left to right it starts a spread of its own', PageDirectionEnum.Ltr, [0, 1, 2]],
        ])('a page marked for the left after a lone page: %s', (_name, dir, keys) => {
            const book = openBook(3, dir, SpreadGroupingEnum.Both, [null, null, PageSpreadPlacementEnum.Left]);

            expect(book.sections.map((_, index) => finder.findSpreadKey(index))).toEqual(keys);
        });

        it('[S10] a page at a time: every section is the key of its own spread', () => {
            const book = openBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.None);

            expect(book.sections.map((_, index) => finder.findSpreadKey(index))).toEqual([0, 1, 2, 3, 4, 5, 6]);
        });

        it('[B9] two centered pages in a row are a spread each, and the pair after them is not split', () => {
            openBook(5, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, CENTER_PLACEMENTS);

            expect([1, 2, 3, 4].map((index) => finder.findSpreadKey(index))).toEqual([1, 2, 3, 3]);
        });

        it('has no key for any section before a table is built', () => {
            expect(finder.findSpreadKey(1)).toBeNull();
        });

        it('has no key for a reflowed file, and pairs no page across one', () => {
            openMixedBook(6, [2]);

            expect([0, 1, 2, 3, 4, 5].map((index) => finder.findSpreadKey(index))).toEqual([0, 1, null, 3, 3, 5]);
        });
    });

    describe('findNeighbourKey', () => {
        it.each([
            ['from the cover to the first pair', 0, FORWARD, 1],
            ['from the left page of a pair', 1, FORWARD, 3],
            ['[S10] from the right page of a pair, as the pair', 2, FORWARD, 3],
            ['from the right page of the pair before the last', 4, FORWARD, 5],
            ['[B2] past the last pair: none', 6, FORWARD, null],
            ['[B2] from the last pair\'s left page: none', 5, FORWARD, null],
        ])('forward, %s', (_name, sectionIndex, dir, key) => {
            const book = openBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);

            expect(finder.findNeighbourKey(book, sectionIndex, dir as 1 | -1)).toBe(key);
        });

        it.each([
            ['[B2] before the cover: none', 0, BACKWARD, null],
            ['from the first pair to the cover', 1, BACKWARD, 0],
            ['from the right page of the first pair, as the pair', 2, BACKWARD, 0],
            ['from the second pair to the first, whose key is its left page', 3, BACKWARD, 1],
            ['from the last pair to the one before it', 5, BACKWARD, 3],
        ])('backward, %s', (_name, sectionIndex, dir, key) => {
            const book = openBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);

            expect(finder.findNeighbourKey(book, sectionIndex, dir as 1 | -1)).toBe(key);
        });

        it.each([
            ['forward from the cover', 0, FORWARD, 1],
            ['forward from a pair', 1, FORWARD, 3],
            ['backward from a pair', 3, BACKWARD, 1],
            ['backward from the first pair', 1, BACKWARD, 0],
        ])('[S7] a right-to-left book keeps its spread order in the section order: %s', (_name, sectionIndex, dir, key) => {
            const book = openBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Rtl, SpreadGroupingEnum.Both);

            expect(finder.findNeighbourKey(book, sectionIndex, dir as 1 | -1)).toBe(key);
        });

        it('a page at a time: the neighbours are the sections either side', () => {
            const book = openBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.None);

            expect([finder.findNeighbourKey(book, 3, FORWARD), finder.findNeighbourKey(book, 3, BACKWARD)]).toEqual([4, 2]);
        });

        it('[B1] a book of one spread has no neighbour either way', () => {
            const book = openBook(1, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);

            expect([finder.findNeighbourKey(book, 0, FORWARD), finder.findNeighbourKey(book, 0, BACKWARD)]).toEqual([null, null]);
        });

        it.each([
            ['forward from the cover to the first centered page', 0, FORWARD, 1],
            ['forward from the first centered page to the second', 1, FORWARD, 2],
            ['backward from the second centered page to the first', 2, BACKWARD, 1],
            ['backward from the pair\'s right page, as the pair', 4, BACKWARD, 2],
        ])('[B9] two centered pages in a row: %s', (_name, sectionIndex, dir, key) => {
            const book = openBook(5, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, CENTER_PLACEMENTS);

            expect(finder.findNeighbourKey(book, sectionIndex, dir as 1 | -1)).toBe(key);
        });

        it.each([
            ['forward from the spread before a reflowed file, to it', 1, FORWARD, 2],
            ['forward from the reflowed file, to the pair after it', 2, FORWARD, 3],
            ['backward from the pair after it, to it', 4, BACKWARD, 2],
            ['backward from it, to the spread before it', 2, BACKWARD, 1],
        ])('in a book that mixes reflowed files in: %s', (_name, sectionIndex, dir, key) => {
            const book = openMixedBook(6, [2]);

            expect(finder.findNeighbourKey(book, sectionIndex, dir as 1 | -1)).toBe(key);
        });

        it('skips a reflowed file out of the reading order', () => {
            const book = openMixedBook(6, [2]);
            (book.sections[2] as { linear?: string }).linear = 'no';

            expect([finder.findNeighbourKey(book, 1, FORWARD), finder.findNeighbourKey(book, 3, BACKWARD)]).toEqual([3, 1]);
        });
    });
});

describe('FoliateFixedLayoutDataSource.findFractionTarget', () => {
    /** A book whose sections are [sizes] bytes long, as foliate's `EPUB` sizes them. */
    function buildBook(sizes: number[]): FoliateBook {
        return { sections: sizes.map((size) => ({ size, linear: 'yes' })) } as never;
    }

    it.each([
        [0, 0, 0],
        [0.5, 1, 0.5],
        [1, 2, 1],
    ])('finds %p of the book in section %i, %p of the way into it, by size as foliate does', (fraction, index, anchor) => {
        const target = new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource()).findFractionTarget(buildBook([1000, 2000, 1000]), fraction);

        expect(target.index).toBe(index);
        expect(target.anchor).toBeCloseTo(anchor);
    });
});
