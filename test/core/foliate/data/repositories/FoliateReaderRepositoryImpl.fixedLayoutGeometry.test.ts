jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

jest.mock('@src/core/foliate/data/data_sources/FoliateBookEntryDataSource', () => ({
    FoliateBookEntryDataSource: { fetchAsync: jest.fn() },
}));

import { ReaderPage } from '../../../../support/ReaderPage';
import { FakeEmptyBook } from '../../../../support/FakeFoliateViewElement';
import { FakeBookSection } from '../../../../support/FakeBookSection';
import { FakeFixedLayoutRenderer } from '../../../../support/FakeFixedLayoutRenderer';

/**
 * What the bridge answers about the page in view, on a fixed-layout book (a
 * spread whose documents are all on the page, one page to count from) and on a
 * free-layout one (the paginator's own column and page counts). Read-aloud and
 * the reading aid ask these to place a sentence.
 *
 * Techniques: equivalence partitioning (layout kind), boundary value analysis
 * (a zero-size rect, a rect far outside the frame, a layout with no page size).
 */
describe('the bridge\'s answers about the page in view', () => {
    const page = new ReaderPage();
    const SPREAD_OF_SECTION = [0, 0, 1, 1, 2];

    beforeEach(() => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        page.tearDown();
    });

    function buildRect(left: number, top: number, size = 10): DOMRect {
        return new DOMRect(left, top, size, size);
    }

    /** The view in viewport opens a fixed-layout book; the section on screen is the one [renderer] holds. */
    function openAsFixedLayout(): FakeFixedLayoutRenderer {
        const view = page.findActiveView();
        const renderer = new FakeFixedLayoutRenderer(SPREAD_OF_SECTION);
        view.isFixedLayout = true;
        view.renderer = renderer;
        view.book = new FakeEmptyBook(SPREAD_OF_SECTION.map((_, index) => new FakeBookSection(String(index))));
        return renderer;
    }

    /** Foliate reports the spread whose key is [index] in view. */
    async function relocateToAsync(renderer: FakeFixedLayoutRenderer, index: number): Promise<void> {
        renderer.index = index;
        page.relocate({ fraction: 0.4, section: { current: index, total: SPREAD_OF_SECTION.length } });
        await page.settleAsync();
    }

    describe('the section in view', () => {
        it('[S2] on a fixed-layout book it is the key of the spread in view, not what the frames hold', async () => {
            const renderer = openAsFixedLayout();
            await page.graph.flutter.sendMainAsync({});
            renderer.getContents.mockReturnValue([{ index: 4 }]);

            await relocateToAsync(renderer, 2);

            expect(page.graph.foliateReaderRepositoryImpl.findShownSectionIndex()).toBe(2);
        });

        it('[S2] on a fixed-layout book none is in view before a spread is reported', () => {
            const renderer = openAsFixedLayout();
            renderer.getContents.mockReturnValue([{ index: 4 }]);

            expect(page.graph.foliateReaderRepositoryImpl.findShownSectionIndex()).toBeNull();
        });

        it('[S2] on a free-layout book it is the section the paginator shows', () => {
            page.renderer.getContents.mockReturnValue([{ index: 3 }, { index: 4 }]);

            expect(page.graph.foliateReaderRepositoryImpl.findShownSectionIndex()).toBe(3);
        });

        it('[S2] on a free-layout book none is in view while nothing is laid out', () => {
            page.renderer.getContents.mockReturnValue([]);

            expect(page.graph.foliateReaderRepositoryImpl.findShownSectionIndex()).toBeNull();
        });
    });

    describe('whether a rect is on the page in view', () => {
        it.each([
            ['inside the frame', buildRect(100, 100)],
            ['of no size', buildRect(100, 100, 0)],
            ['far left of the frame', buildRect(-5000, 0)],
            ['far right of the frame', buildRect(5000, 0)],
            ['far below the frame', buildRect(0, 5000)],
        ])('[S3] on a fixed-layout book a rect %s is on the page', (_name, rect) => {
            const renderer = openAsFixedLayout();
            Object.assign(renderer, { start: 800, size: 400 });

            expect(page.graph.foliateReaderRepositoryImpl.isRectOnCurrentPage(rect)).toBe(true);
        });

        it('[S3] on a free-layout book a rect of no size or outside the visible column is not', () => {
            const bridge = page.graph.foliateReaderRepositoryImpl;

            expect([
                bridge.isRectOnCurrentPage(buildRect(500, 0)),
                bridge.isRectOnCurrentPage(buildRect(500, 0, 0)),
                bridge.isRectOnCurrentPage(buildRect(-5000, 0)),
                bridge.isRectOnCurrentPage(buildRect(5000, 0)),
            ]).toEqual([true, false, false, false]);
        });

        it('[S3] on a free-layout book in vertical-rl text the column runs down the page', () => {
            const bridge = page.graph.foliateReaderRepositoryImpl;
            (bridge as any)._isVerticalRl = true;

            expect([
                bridge.isRectOnCurrentPage(buildRect(0, 500)),
                bridge.isRectOnCurrentPage(buildRect(500, 900)),
                bridge.isRectOnCurrentPage(buildRect(500, 500, 0)),
            ]).toEqual([true, false, false]);
        });
    });

    describe('which page a rect starts on', () => {
        it.each([
            ['far left of the frame', buildRect(-5000, 0)],
            ['far right of the frame', buildRect(5000, 0)],
            ['far below the frame', buildRect(0, 5000)],
        ])('[S3] on a fixed-layout book a rect %s is on the one page', (_name, rect) => {
            const renderer = openAsFixedLayout();
            Object.assign(renderer, { start: 800, size: 400 });

            expect(page.graph.foliateReaderRepositoryImpl.findPageIndexOfRect(rect)).toBe(0);
        });

        it('[S3] on a free-layout book it counts the pages from the visible one', () => {
            const bridge = page.graph.foliateReaderRepositoryImpl;

            expect([
                bridge.findPageIndexOfRect(buildRect(500, 0)),
                bridge.findPageIndexOfRect(buildRect(900, 0)),
                bridge.findPageIndexOfRect(buildRect(100, 0)),
            ]).toEqual([0, 1, -1]);
        });

        it('[S3] on a free-layout book with no page size every rect is on the visible page', () => {
            Object.assign(page.renderer, { size: 0 });
            const bridge = page.graph.foliateReaderRepositoryImpl;

            expect([
                bridge.findPageIndexOfRect(buildRect(5000, 0)),
                bridge.findPageIndexOfRect(buildRect(-5000, 0)),
            ]).toEqual([0, 0]);
        });
    });
});
