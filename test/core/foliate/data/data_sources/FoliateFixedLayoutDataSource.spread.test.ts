import type { FixedLayout } from '@foliate/fixed-layout.js';
import type { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import {
    buildFixedLayoutBook,
    FakeTurningFixedLayoutRenderer,
    PageDirectionEnum,
    PageSpreadPlacementEnum,
    SpreadGroupingEnum,
    type FakeFixedLayoutBook,
} from '../../../../support/FakeFixedLayoutView';

/**
 * `FoliateFixedLayoutDataSource`: which key a spread has (the smallest
 * section index it holds) and which spread comes before or after one, over
 * foliate's `getSpreadOf` and nothing else of a `FixedLayout`.
 *
 * The renderer is the stand-in that groups sections into spreads as foliate's
 * `open()` does, so a book's spreads are what foliate would make of it, not
 * a table a test wrote by hand.
 *
 * Techniques: equivalence partitioning (a book in pairs, a page at a time, an
 * rtl book), boundary-value (the first and last spread, a book of one
 * spread), error guessing (a section foliate leaves in no spread).
 */

const FORWARD = 1;

const BACKWARD = -1;

/** Seven plain pages in pairs: the cover alone on the right, then 1+2, 3+4 and 5+6. */
const PAIRED_PAGE_COUNT = 7;

/** Five items whose second and third both say `page-spread-center`: foliate leaves item 1 in no spread. */
const CENTER_PLACEMENTS = [null, PageSpreadPlacementEnum.Center, PageSpreadPlacementEnum.Center, null, null];

/** The data source, loaded when a test runs. */
async function buildFinderAsync(): Promise<FoliateFixedLayoutDataSource> {
    const { FoliateFixedLayoutDataSource } = await import('@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource');
    return new FoliateFixedLayoutDataSource();
}

/** A renderer that has opened [book], handed over as the `FixedLayout` it stands in for. */
function openRenderer(book: FakeFixedLayoutBook): FixedLayout {
    const renderer = document.createElement('foliate-fxl') as FakeTurningFixedLayoutRenderer;
    renderer.attach(null as never, book);
    return renderer as never;
}

describe('FoliateFixedLayoutDataSource', () => {
    describe('findSpreadKey', () => {
        it.each([
            ['the cover, alone in its spread', 0, 0],
            ['the left page of a pair', 1, 1],
            ['[S10] the right page of a pair: the key is the left page, the smaller section', 2, 1],
            ['the left page of the next pair', 3, 3],
            ['the right page of the last pair', 6, 5],
        ])('%s', async (_name, sectionIndex, key) => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);
            const finder = await buildFinderAsync();

            expect(finder.findSpreadKey(openRenderer(book), book as never, sectionIndex)).toBe(key);
        });

        it.each([
            ['[S7] the right page of a right-to-left pair, whose first page is on the right', 1, 1],
            ['[S7] the left page of a right-to-left pair, the later section', 2, 1],
            ['[S7] the left page of the last right-to-left pair', 6, 5],
        ])('%s', async (_name, sectionIndex, key) => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Rtl, SpreadGroupingEnum.Both);
            const finder = await buildFinderAsync();

            expect(finder.findSpreadKey(openRenderer(book), book as never, sectionIndex)).toBe(key);
        });

        it('[S10] a page at a time: every section is the key of its own spread', async () => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.None);
            const finder = await buildFinderAsync();
            const renderer = openRenderer(book);

            expect(book.sections.map((_, index) => finder.findSpreadKey(renderer, book as never, index)))
                .toEqual([0, 1, 2, 3, 4, 5, 6]);
        });

        it('[B9] a section in no spread has no key, and the section after it is not mistaken for its pair', async () => {
            const book = buildFixedLayoutBook(5, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, CENTER_PLACEMENTS);
            const finder = await buildFinderAsync();
            const renderer = openRenderer(book);

            expect([1, 2, 3, 4].map((index) => finder.findSpreadKey(renderer, book as never, index))).toEqual([null, 2, 3, 3]);
        });

        it('a renderer that is no fixed-layout one has no key for any section', async () => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);
            const finder = await buildFinderAsync();

            expect(finder.findSpreadKey(document.createElement('div') as never, book as never, 1)).toBeNull();
        });

        it('[B9] the same book a page at a time shows the section as a spread of its own', async () => {
            const book = buildFixedLayoutBook(5, PageDirectionEnum.Ltr, SpreadGroupingEnum.None, CENTER_PLACEMENTS);
            const finder = await buildFinderAsync();

            expect(finder.findSpreadKey(openRenderer(book), book as never, 1)).toBe(1);
        });
    });

    describe('findNeighbourSpreadKey', () => {
        it.each([
            ['from the cover to the first pair', 0, FORWARD, 1],
            ['from the left page of a pair', 1, FORWARD, 3],
            ['[S10] from the right page of a pair, as the pair', 2, FORWARD, 3],
            ['from the right page of the pair before the last', 4, FORWARD, 5],
            ['[B2] past the last pair: none', 6, FORWARD, null],
            ['[B2] from the last pair\'s left page: none', 5, FORWARD, null],
        ])('forward, %s', async (_name, sectionIndex, dir, key) => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);
            const finder = await buildFinderAsync();

            expect(finder.findNeighbourSpreadKey(openRenderer(book), book as never, sectionIndex, dir as 1 | -1)).toBe(key);
        });

        it.each([
            ['[B2] before the cover: none', 0, BACKWARD, null],
            ['from the first pair to the cover', 1, BACKWARD, 0],
            ['from the right page of the first pair, as the pair', 2, BACKWARD, 0],
            ['from the second pair to the first, whose key is its left page', 3, BACKWARD, 1],
            ['from the last pair to the one before it', 5, BACKWARD, 3],
        ])('backward, %s', async (_name, sectionIndex, dir, key) => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);
            const finder = await buildFinderAsync();

            expect(finder.findNeighbourSpreadKey(openRenderer(book), book as never, sectionIndex, dir as 1 | -1)).toBe(key);
        });

        it.each([
            ['forward from the cover', 0, FORWARD, 1],
            ['forward from a pair', 1, FORWARD, 3],
            ['backward from a pair', 3, BACKWARD, 1],
            ['backward from the first pair', 1, BACKWARD, 0],
        ])('[S7] a right-to-left book keeps its spread order in the section order: %s', async (_name, sectionIndex, dir, key) => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Rtl, SpreadGroupingEnum.Both);
            const finder = await buildFinderAsync();

            expect(finder.findNeighbourSpreadKey(openRenderer(book), book as never, sectionIndex, dir as 1 | -1)).toBe(key);
        });

        it('a page at a time: the neighbours are the sections either side', async () => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.None);
            const finder = await buildFinderAsync();
            const renderer = openRenderer(book);

            expect([
                finder.findNeighbourSpreadKey(renderer, book as never, 3, FORWARD),
                finder.findNeighbourSpreadKey(renderer, book as never, 3, BACKWARD),
            ]).toEqual([4, 2]);
        });

        it('[B1] a book of one spread has no neighbour either way', async () => {
            const book = buildFixedLayoutBook(1, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);
            const finder = await buildFinderAsync();
            const renderer = openRenderer(book);

            expect([
                finder.findNeighbourSpreadKey(renderer, book as never, 0, FORWARD),
                finder.findNeighbourSpreadKey(renderer, book as never, 0, BACKWARD),
            ]).toEqual([null, null]);
        });

        it.each([
            ['forward from the cover skips the section in no spread', 0, FORWARD, 2],
            ['backward from the spread after it skips it', 2, BACKWARD, 0],
            ['forward from that spread', 2, FORWARD, 3],
            ['backward from the pair after it', 3, BACKWARD, 2],
            ['backward from the pair\'s right page, as the pair', 4, BACKWARD, 2],
        ])('[B9] a section in no spread: %s', async (_name, sectionIndex, dir, key) => {
            const book = buildFixedLayoutBook(5, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, CENTER_PLACEMENTS);
            const finder = await buildFinderAsync();

            expect(finder.findNeighbourSpreadKey(openRenderer(book), book as never, sectionIndex, dir as 1 | -1)).toBe(key);
        });

        it('[B9] asked about the section in no spread itself, there is no neighbour to give', async () => {
            const book = buildFixedLayoutBook(5, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, CENTER_PLACEMENTS);
            const finder = await buildFinderAsync();
            const renderer = openRenderer(book);

            expect([
                finder.findNeighbourSpreadKey(renderer, book as never, 1, FORWARD),
                finder.findNeighbourSpreadKey(renderer, book as never, 1, BACKWARD),
            ]).toEqual([null, null]);
        });
    });
});
