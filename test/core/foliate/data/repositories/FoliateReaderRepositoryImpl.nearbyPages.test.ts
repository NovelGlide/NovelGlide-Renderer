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

    function findViewOf(section: number): FoliateViewFake {
        return Array.from(document.querySelectorAll('fake-paged-foliate-view'), (view) => view as FoliateViewFake)
            .find((view) => view.renderer?.index === section)!;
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

    it.each([0, 1])('hold the one page of an empty section, whichever of foliate\'s own the view stands on, %p', async (page) => {
        await openAtAsync(1, 1);
        jest.spyOn(findPaginator(), 'pages', 'get').mockReturnValue(2);
        jest.spyOn(findPaginator(), 'page', 'get').mockReturnValue(page);

        expect(await listPlacesAsync()).toEqual([[-1, 0, 4], [0, 1, 1], [1, 2, 1]]);
    });

    it('are none while the view holds no document, or there is no room for a page', async () => {
        await openAtAsync(1, 2);
        const contents = jest.spyOn(findPaginator(), 'getContents').mockReturnValue([]);
        expect(await readPagesAsync()).toEqual([]);

        contents.mockRestore();
        const container = originalCreateElement('div');
        jest.spyOn(container, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 0, 800));
        Object.defineProperty(findPaginator(), 'shadowRoot', { value: { getElementById: () => container } });
        expect(await readPagesAsync()).toEqual([]);
    });

    it('are the shown one alone while the views beside it have laid nothing out', async () => {
        await openAtAsync(1, 4);
        findViewOf(2).renderer = null;

        expect(await listPlacesAsync()).toEqual([[-1, 1, 3], [0, 1, 4]]);
    });

    it('leave the next move free to go', async () => {
        await openAtAsync(1, 2);
        await readPagesAsync();

        await graph.foliateReaderRepository.turnPageForwardAsync();

        expect((await listPlacesAsync())[1]).toEqual([0, 1, 3]);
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
        findViewOf(2).renderer!.getBoundingClientRect.mockReturnValue(new DOMRect(-9000, 0, PAGE_SIZE, 800));

        const [, , next] = await readPagesAsync();

        // Its frame is at 0 and its view at -9000: 9000 into the view.
        expect(next.documents[0].toScreenX(0)).toBe(9000);
    });

    it('stands in its view where its frame does', async () => {
        await openAtAsync(1, 2);
        findPaginator().getBoundingClientRect.mockReturnValue(new DOMRect(10, 20, PAGE_SIZE, 800));
        const [{ doc }] = findPaginator().getContents();
        doc.defaultView!.frameElement!.getBoundingClientRect = () => new DOMRect(13, 27, PAGE_SIZE, 800);

        const [, { documents: [shown] }] = await readPagesAsync();

        // Both are on the screen already, so the view's own place falls away.
        expect([shown.toScreenX(0), shown.toScreenY(0)]).toEqual([13, 27]);
    });

    it('a page past the edge stands as far down as its view will', async () => {
        await openAtAsync(1, 4);
        findViewOf(2).renderer!.getBoundingClientRect.mockReturnValue(new DOMRect(0, 50, PAGE_SIZE, 800));

        expect((await readPagesAsync())[2].documents[0].toScreenY(0)).toBe(-50);
    });

    it('a page of vertical text stands a page\'s length above or below', async () => {
        await openAtAsync(1, 2);
        findPaginator().size = PAGE_SIZE;
        jest.spyOn(findPaginator(), 'sideProp', 'get').mockReturnValue('height');
        Object.assign(findPaginator(), { columnCount: 2 });

        const pages = await readPagesAsync();

        expect(pages.map(({ documents: [shown] }) => [shown.toScreenX(0), shown.toScreenY(0), shown.firstColumn, shown.lastColumn]))
            .toEqual([[0, PAGE_SIZE, 0, 0], [0, 0, 1, 1], [0, -PAGE_SIZE, 2, 2]]);
        expect(pages[0].documents[0].findColumn(new DOMRect(900, PAGE_SIZE + 10, 10, 10))).toBe(1);
    });

    it('a fixed-layout pair is one page of its two files, in reading order, at the scale they are shown', async () => {
        await openAtAsync(1, 2);
        const view = graph.foliateReaderRepository.view as unknown as FoliateViewFake;
        const [{ doc }] = findPaginator().getContents();
        view.isFixedLayout = true;
        findPaginator().getBoundingClientRect.mockReturnValue(new DOMRect(0, 0, PAGE_SIZE, 800));
        jest.spyOn(findPaginator(), 'getContents').mockReturnValue([{ doc, index: 2 }, { doc, index: 1 }]);
        jest.spyOn(graph.foliateReaderRepository, 'readFrameScale').mockReturnValue(0.5);

        const shown = (await readPagesAsync()).find(({ offset }) => offset === 0)!;

        expect([shown.sectionIndex, shown.page, shown.documents.map(({ sectionIndex }) => sectionIndex)]).toEqual([1, 1, [1, 2]]);
        const [half] = shown.documents;
        expect([half.firstColumn, half.lastColumn, half.findColumn(new DOMRect(5000, 5000, 10, 10)), half.toScreenX(100)])
            .toEqual([0, 0, 0, 50]);
    });

    it('a spread holds as many columns of its section as it shows', async () => {
        await openAtAsync(1, 2);
        findPaginator().size = PAGE_SIZE;
        Object.assign(findPaginator(), { columnCount: 2 });

        const pages = await readPagesAsync();

        expect(pages.map(({ documents: [shown] }) => [shown.firstColumn, shown.lastColumn]))
            .toEqual([[0, 1], [2, 3], [4, 5]]);
        expect(pages[1].documents[0].findColumn(new DOMRect(PAGE_SIZE + 10, 0, 10, 10))).toBe(2);
    });

    it('only the page in view has its feet', async () => {
        await openAtAsync(1, 2);
        expect((await readPagesAsync()).map(({ feet }) => feet)).toEqual([[], [], []]);
        const foot = originalCreateElement('div');
        Object.assign(findPaginator(), { feet: [foot] });

        expect((await readPagesAsync()).map(({ feet }) => feet)).toEqual([[], [foot], []]);
    });
});
