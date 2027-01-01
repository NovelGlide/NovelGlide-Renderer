// The page in view and the ones a turn lands on, for a screen reader (gotcha
// #57). The views are stateful foliate fakes; where each stands is given by hand.

jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import type { FoliateNearbyPageEntity } from '@src/core/foliate/domain/entities/FoliateNearbyPageEntity';
import { FakeBookEntryLoader } from '../../../../support/FakeBookEntryLoader';
import { FakeResizeObserverRegistry } from '../../../../support/FakeResizeObserver';
import {
    buildSectionIdOf, buildUniformLayout, createFoliateViewFake, FoliateBookFake,
    type FoliatePaginatorFake, type FoliateViewFake,
} from '../../../../support/FoliateViewFake';
import { ReaderGraph } from '../../../../support/ReaderGraph';

const originalCreateElement = document.createElement.bind(document);
const PAGE_SIZE = 400;

async function settleAsync(): Promise<void> {
    for (let i = 0; i < 20; i++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

describe('FoliateReaderRepositoryImpl: the pages nearby', () => {
    let graph: ReaderGraph;
    const resizeObservers = new FakeResizeObserverRegistry();

    beforeEach(() => {
        resizeObservers.install();
        for (const level of ['log', 'warn', 'error'] as const) {
            jest.spyOn(console, level).mockImplementation(() => undefined);
        }
        jest.spyOn(document, 'createElement').mockImplementation((tag: string) => (
            tag === 'foliate-view' ? createFoliateViewFake() : originalCreateElement(tag)
        ));
        Range.prototype.getBoundingClientRect = (): DOMRect => new DOMRect();
        Range.prototype.getClientRects = (): DOMRectList => [] as unknown as DOMRectList;
        const app = originalCreateElement('div');
        app.id = 'app';
        document.body.appendChild(app);
    });

    afterEach(() => {
        document.getElementById('app')?.remove();
        delete (Range.prototype as Partial<Range>).getBoundingClientRect;
        delete (Range.prototype as Partial<Range>).getClientRects;
        jest.restoreAllMocks();
        resizeObservers.uninstall();
    });

    async function openAtAsync(section: number, page: number): Promise<void> {
        graph = new ReaderGraph(new FakeBookEntryLoader(async () => new FoliateBookFake(buildUniformLayout(3, 4))) as never);
        await graph.flutter.sendMainAsync({ destination: `${buildSectionIdOf(section)}#p${page}` });
        await settleAsync();
    }

    function findPaginator(): FoliatePaginatorFake {
        return (graph.foliateReaderRepository.view as unknown as FoliateViewFake).renderer!;
    }

    function readPagesAsync(): Promise<FoliateNearbyPageEntity[]> {
        return graph.foliateReaderRepository.readNearbyPagesAsync();
    }

    async function listPlacesAsync(): Promise<number[][]> {
        return (await readPagesAsync()).map(({ offset, sectionIndex, page }) => [offset, sectionIndex, page]);
    }

    it.each([
        { name: 'within a section', section: 1, page: 2, places: [[-1, 1, 1], [0, 1, 2], [1, 1, 3]] },
        { name: 'on a section\'s first page', section: 1, page: 1, places: [[-1, 0, 4], [0, 1, 1], [1, 1, 2]] },
        { name: 'on a section\'s last page', section: 1, page: 4, places: [[-1, 1, 3], [0, 1, 4], [1, 2, 1]] },
        { name: 'on the book\'s first page', section: 0, page: 1, places: [[0, 0, 1], [1, 0, 2]] },
        { name: 'on the book\'s last page', section: 2, page: 4, places: [[-1, 2, 3], [0, 2, 4]] },
    ])('are the ones a turn lands on, in reading order: $name', async ({ section, page, places }) => {
        await openAtAsync(section, page);

        expect(await listPlacesAsync()).toEqual(places);
    });

    it.each([0, 5])('are none while the view stands on a blank page of foliate\'s own, %p', async (page) => {
        await openAtAsync(1, 2);
        jest.spyOn(findPaginator(), 'page', 'get').mockReturnValue(page);

        expect(await readPagesAsync()).toEqual([]);
    });

    it('are read once the move on its way has landed', async () => {
        await openAtAsync(1, 2);
        const land = findPaginator().holdNextMove();
        const turn = graph.foliateReaderRepository.turnPageForwardAsync();
        const places = listPlacesAsync();
        await settleAsync();

        land();
        await turn;

        expect((await places)[1]).toEqual([0, 1, 3]);
    });

    it('a page of the section in view stands a page\'s length beside it', async () => {
        await openAtAsync(1, 2);
        findPaginator().size = PAGE_SIZE;
        findPaginator().getBoundingClientRect.mockReturnValue(new DOMRect(10, 20, PAGE_SIZE, 800));

        const pages = await readPagesAsync();

        // The section's own frame is at (0, 0): page 1 is shown as far right as page 2 is left.
        expect(pages.map(({ documents: [shown] }) => [shown.toScreenX(0), shown.firstColumn, shown.lastColumn]))
            .toEqual([[PAGE_SIZE, 0, 0], [0, 1, 1], [-PAGE_SIZE, 2, 2]]);
    });

    it('is as far the other way in a book that runs from right to left', async () => {
        await openAtAsync(1, 2);
        findPaginator().size = PAGE_SIZE;
        findPaginator().setAttribute('dir', 'rtl');

        const pages = await readPagesAsync();

        expect(pages.map(({ documents: [shown] }) => shown.toScreenX(0))).toEqual([-PAGE_SIZE, 0, PAGE_SIZE]);
    });

    it('a page past the section\'s edge stands where its view will be shown', async () => {
        await openAtAsync(1, 4);
        findPaginator().getBoundingClientRect.mockReturnValue(new DOMRect(0, 0, PAGE_SIZE, 800));
        const nextView = Array.from(document.querySelectorAll('fake-paged-foliate-view'), (view) => view as FoliateViewFake)
            .find((view) => view.renderer?.index === 2)!;
        nextView.renderer!.getBoundingClientRect.mockReturnValue(new DOMRect(-9000, 0, PAGE_SIZE, 800));

        const [, , next] = await readPagesAsync();

        // Its frame is at 0 and its view at -9000: 9000 into the view.
        expect(next.documents[0].toScreenX(0)).toBe(9000);
    });

    it('a spread holds as many columns of its section as it shows', async () => {
        await openAtAsync(1, 2);
        findPaginator().size = PAGE_SIZE;
        Object.assign(findPaginator(), { columnCount: 2 });

        const pages = await readPagesAsync();

        expect(pages.map(({ documents: [shown] }) => [shown.firstColumn, shown.lastColumn]))
            .toEqual([[0, 1], [2, 3], [4, 5]]);
    });

    it('only the page in view has its feet', async () => {
        await openAtAsync(1, 2);
        const foot = originalCreateElement('div');
        Object.assign(findPaginator(), { feet: [foot] });

        expect((await readPagesAsync()).map(({ feet }) => feet)).toEqual([[], [foot], []]);
    });
});
