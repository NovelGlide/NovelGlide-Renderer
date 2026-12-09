import {
    buildFixedLayoutBook,
    FixedLayoutRendererFake,
    PageDirectionEnum,
    PageSpreadPlacementEnum,
    SpreadGroupingEnum,
    type FixedLayoutBookFake,
} from '../../support/FixedLayoutViewFake';

/**
 * `FoliateFixedLayoutSpreadFinder`: which key a spread has (the smallest
 * section index it holds) and which spread comes before or after one, over
 * foliate's `getSpreadOf` and nothing else of a `FixedLayout`.
 *
 * The renderer is the stand-in that groups sections into spreads as foliate's
 * `open()` does, so a book's spreads are what foliate would make of it, not
 * a table a test wrote by hand.
 *
 * The module is loaded inside each test: it does not exist until the change
 * lands, and every test starts skipped (`not implemented yet`).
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

/** The finder, loaded when a test runs. */
async function buildFinderAsync(): Promise<{
    findKey(renderer: unknown, book: unknown, sectionIndex: number): number | null;
    findNeighbourKey(renderer: unknown, book: unknown, sectionIndex: number, dir: number): number | null;
}> {
    const { FoliateFixedLayoutSpreadFinder } = await import('@src/foliate/runners/FoliateFixedLayoutSpreadFinder');
    return new FoliateFixedLayoutSpreadFinder();
}

/** A renderer that has opened [book]. */
function openRenderer(book: FixedLayoutBookFake): FixedLayoutRendererFake {
    const renderer = document.createElement('foliate-fxl') as FixedLayoutRendererFake;
    renderer.attach(null as never, book);
    return renderer;
}

describe('FoliateFixedLayoutSpreadFinder', () => {
    describe('findKey', () => {
        it.skip.each([
            ['the cover, alone in its spread', 0, 0],
            ['the left page of a pair', 1, 1],
            ['[S10] the right page of a pair: the key is the left page, the smaller section', 2, 1],
            ['the left page of the next pair', 3, 3],
            ['the right page of the last pair', 6, 5],
        ])('%s (not implemented yet)', async (_name, sectionIndex, key) => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);
            const finder = await buildFinderAsync();

            expect(finder.findKey(openRenderer(book), book, sectionIndex)).toBe(key);
        });

        it.skip.each([
            ['[S7] the right page of a right-to-left pair, whose first page is on the right', 1, 1],
            ['[S7] the left page of a right-to-left pair, the later section', 2, 1],
            ['[S7] the left page of the last right-to-left pair', 6, 5],
        ])('%s (not implemented yet)', async (_name, sectionIndex, key) => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Rtl, SpreadGroupingEnum.Both);
            const finder = await buildFinderAsync();

            expect(finder.findKey(openRenderer(book), book, sectionIndex)).toBe(key);
        });

        it.skip('[S10] a page at a time: every section is the key of its own spread (not implemented yet)', async () => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.None);
            const finder = await buildFinderAsync();
            const renderer = openRenderer(book);

            expect(book.sections.map((_, index) => finder.findKey(renderer, book, index)))
                .toEqual([0, 1, 2, 3, 4, 5, 6]);
        });

        it.skip('[B9] a section in no spread has no key, and the section after it is not mistaken for its pair (not implemented yet)', async () => {
            const book = buildFixedLayoutBook(5, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, CENTER_PLACEMENTS);
            const finder = await buildFinderAsync();
            const renderer = openRenderer(book);

            expect([1, 2, 3, 4].map((index) => finder.findKey(renderer, book, index))).toEqual([null, 2, 3, 3]);
        });

        it.skip('[B9] the same book a page at a time shows the section as a spread of its own (not implemented yet)', async () => {
            const book = buildFixedLayoutBook(5, PageDirectionEnum.Ltr, SpreadGroupingEnum.None, CENTER_PLACEMENTS);
            const finder = await buildFinderAsync();

            expect(finder.findKey(openRenderer(book), book, 1)).toBe(1);
        });
    });

    describe('findNeighbourKey', () => {
        it.skip.each([
            ['from the cover to the first pair', 0, FORWARD, 1],
            ['from the left page of a pair', 1, FORWARD, 3],
            ['[S10] from the right page of a pair, as the pair', 2, FORWARD, 3],
            ['from the right page of the pair before the last', 4, FORWARD, 5],
            ['[B2] past the last pair: none', 6, FORWARD, null],
            ['[B2] from the last pair\'s left page: none', 5, FORWARD, null],
        ])('forward, %s (not implemented yet)', async (_name, sectionIndex, dir, key) => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);
            const finder = await buildFinderAsync();

            expect(finder.findNeighbourKey(openRenderer(book), book, sectionIndex, dir)).toBe(key);
        });

        it.skip.each([
            ['[B2] before the cover: none', 0, BACKWARD, null],
            ['from the first pair to the cover', 1, BACKWARD, 0],
            ['from the right page of the first pair, as the pair', 2, BACKWARD, 0],
            ['from the second pair to the first, whose key is its left page', 3, BACKWARD, 1],
            ['from the last pair to the one before it', 5, BACKWARD, 3],
        ])('backward, %s (not implemented yet)', async (_name, sectionIndex, dir, key) => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);
            const finder = await buildFinderAsync();

            expect(finder.findNeighbourKey(openRenderer(book), book, sectionIndex, dir)).toBe(key);
        });

        it.skip.each([
            ['forward from the cover', 0, FORWARD, 1],
            ['forward from a pair', 1, FORWARD, 3],
            ['backward from a pair', 3, BACKWARD, 1],
            ['backward from the first pair', 1, BACKWARD, 0],
        ])('[S7] a right-to-left book keeps its spread order in the section order: %s (not implemented yet)', async (_name, sectionIndex, dir, key) => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Rtl, SpreadGroupingEnum.Both);
            const finder = await buildFinderAsync();

            expect(finder.findNeighbourKey(openRenderer(book), book, sectionIndex, dir)).toBe(key);
        });

        it.skip('a page at a time: the neighbours are the sections either side (not implemented yet)', async () => {
            const book = buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.None);
            const finder = await buildFinderAsync();
            const renderer = openRenderer(book);

            expect([
                finder.findNeighbourKey(renderer, book, 3, FORWARD),
                finder.findNeighbourKey(renderer, book, 3, BACKWARD),
            ]).toEqual([4, 2]);
        });

        it.skip('[B1] a book of one spread has no neighbour either way (not implemented yet)', async () => {
            const book = buildFixedLayoutBook(1, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);
            const finder = await buildFinderAsync();
            const renderer = openRenderer(book);

            expect([
                finder.findNeighbourKey(renderer, book, 0, FORWARD),
                finder.findNeighbourKey(renderer, book, 0, BACKWARD),
            ]).toEqual([null, null]);
        });

        it.skip.each([
            ['forward from the cover skips the section in no spread', 0, FORWARD, 2],
            ['backward from the spread after it skips it', 2, BACKWARD, 0],
            ['forward from that spread', 2, FORWARD, 3],
            ['backward from the pair after it', 3, BACKWARD, 2],
            ['backward from the pair\'s right page, as the pair', 4, BACKWARD, 2],
        ])('[B9] a section in no spread: %s (not implemented yet)', async (_name, sectionIndex, dir, key) => {
            const book = buildFixedLayoutBook(5, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, CENTER_PLACEMENTS);
            const finder = await buildFinderAsync();

            expect(finder.findNeighbourKey(openRenderer(book), book, sectionIndex, dir)).toBe(key);
        });

        it.skip('[B9] asked about the section in no spread itself, there is no neighbour to give (not implemented yet)', async () => {
            const book = buildFixedLayoutBook(5, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, CENTER_PLACEMENTS);
            const finder = await buildFinderAsync();
            const renderer = openRenderer(book);

            expect([
                finder.findNeighbourKey(renderer, book, 1, FORWARD),
                finder.findNeighbourKey(renderer, book, 1, BACKWARD),
            ]).toEqual([null, null]);
        });
    });
});
