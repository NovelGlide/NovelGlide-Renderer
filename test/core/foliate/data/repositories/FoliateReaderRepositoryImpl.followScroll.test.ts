// The browser scrolls the paginator by itself to show what a screen reader
// moved to (gotcha #57). The views are stateful foliate fakes, whose scroll
// offset is counted in pages.

jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { FoliatePageMoveKindEnum } from '@src/core/foliate/domain/entities/FoliatePageMoveKindEnum';
import { FoliateMisplacedTextDataSource } from '@src/core/foliate/data/data_sources/FoliateMisplacedTextDataSource';
import { FakeBookEntryLoader } from '../../../../support/FakeBookEntryLoader';
import { FakeResizeObserverRegistry } from '../../../../support/FakeResizeObserver';
import {
    buildSectionIdOf, buildUniformLayout, createFoliateViewFake, FoliateBookFake,
    type FoliatePaginatorFake, type FoliateViewFake,
} from '../../../../support/FoliateViewFake';
import { ReaderGraph } from '../../../../support/ReaderGraph';
import { ReaderPlace } from '../../../../support/ReaderPlace';

const originalCreateElement = document.createElement.bind(document);

/** Lets every queued microtask and timer callback run, and the frames due by then. */
async function settleAsync(): Promise<void> {
    for (let i = 0; i < 20; i++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

describe('FoliateReaderRepositoryImpl: a scroll of the browser\'s own', () => {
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

    async function openAtAsync(section: number, page: number, pagesPerSection: number = 4): Promise<void> {
        const layout = buildUniformLayout(10, pagesPerSection);
        graph = new ReaderGraph(new FakeBookEntryLoader(async () => new FoliateBookFake(layout)) as never);
        await graph.flutter.sendMainAsync({ destination: `${buildSectionIdOf(section)}#p${page}` });
        await settleAsync();
        graph.flutterChannelDataSource.sendMock.mockClear();
    }

    function findPaginator(): FoliatePaginatorFake {
        return (graph.foliateReaderRepository.view as unknown as FoliateViewFake).renderer!;
    }

    function findPlace(): ReaderPlace {
        const { index, page } = findPaginator();
        return new ReaderPlace(index, page);
    }

    /** What the host was told on [route], in order. */
    function findSent(route: string): unknown[] {
        return graph.flutterChannelDataSource.sendMock.mock.calls
            .filter(([sentRoute]) => sentRoute === route)
            .map(([, data]) => data);
    }

    it.each([
        { from: 2, to: 3 },
        { from: 1, to: 4 },
        { from: 4, to: 1 },
    ])('from page $from to page $to: the host is told of the new page, then that it landed', async ({ from, to }) => {
        await openAtAsync(4, from);

        findPaginator().scrollByBrowser(to);
        await settleAsync();

        expect(findPlace()).toEqual({ section: 4, page: to });
        expect(findSent('setState').pop()).toMatchObject({ chapterCurrentPage: to });
        expect(findSent('navigationLanded')).toHaveLength(1);
    });

    it('to the blank page after the last: the last is shown', async () => {
        await openAtAsync(4, 2);

        findPaginator().scrollByBrowser(5);
        await settleAsync();

        expect(findPlace()).toEqual({ section: 4, page: 4 });
    });

    it.each([
        { state: 'the blank page before the first, where a lost layout leaves it', page: 0 },
        { state: 'no page, as a container with no size has', page: NaN },
    ])('is not taken for one when the paginator stands on $state', async ({ page }) => {
        await openAtAsync(4, 2);

        findPaginator().scrollByBrowser(page);
        await settleAsync();

        expect(graph.flutterChannelDataSource.sendMock).not.toHaveBeenCalled();
        expect(findPaginator().scrollToAnchor).not.toHaveBeenCalled();
    });

    it('is not taken for one while the container has no width, whatever its offset', async () => {
        await openAtAsync(4, 2);
        const container = document.createElement('div');
        container.id = 'container';
        jest.spyOn(container, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 0, 780));
        Object.defineProperty(findPaginator(), 'shadowRoot', {
            configurable: true, value: { getElementById: () => container },
        });

        findPaginator().scrollByBrowser(Infinity);
        await settleAsync();

        expect(graph.flutterChannelDataSource.sendMock).not.toHaveBeenCalled();
        expect(findPaginator().scrollToAnchor).not.toHaveBeenCalled();
    });

    it('is not taken for one while a jump lays out another section: the jump lands once', async () => {
        await openAtAsync(4, 2);
        const land = findPaginator().holdNextMove();
        const jump = graph.foliateReaderRepository.gotoAsync(
            buildSectionIdOf(8), FoliatePageMoveKindEnum.Jump,
        );
        await settleAsync();

        findPaginator().scrollByBrowser(0);
        const isPageMoving = graph.foliateReaderRepository.isPageMoving;
        land();
        await jump;
        await settleAsync();

        expect(isPageMoving).toBe(false);
        expect(findSent('navigationLanded')).toHaveLength(1);
        expect(findPlace()).toEqual({ section: 8, page: 1 });
    });

    it('is given up when the layout is lost before the page can follow', async () => {
        await openAtAsync(4, 2);

        findPaginator().scrollByBrowser(3);
        findPaginator().scrollByBrowser(0);
        await settleAsync();

        expect(findPaginator().scrollToAnchor).not.toHaveBeenCalled();
        expect(findSent('setState')).toEqual([]);
    });

    describe('to a text the browser misplaced (gotcha #59)', () => {
        function setPageSize(size: number): void {
            Object.defineProperty(findPaginator(), 'size', { configurable: true, value: size });
        }

        it.each([
            { name: 'at its left edge', textStart: 1200, page: 4 },
            { name: 'a fraction of a pixel before its left edge', textStart: 1199.5, page: 4 },
            { name: 'within the page before', textStart: 1190, page: 3 },
        ])('lands on the page the text starts on: $name', async ({ textStart, page }) => {
            await openAtAsync(4, 4);
            setPageSize(400);
            jest.spyOn(FoliateMisplacedTextDataSource.prototype, 'findText').mockReturnValue(document.createTextNode('x'));
            jest.spyOn(FoliateMisplacedTextDataSource.prototype, 'findStart').mockReturnValue(textStart);

            findPaginator().scrollByBrowser(2);
            await settleAsync();

            expect(findPlace()).toEqual({ section: 4, page });
            expect(findSent('navigationLanded')).toHaveLength(1);
        });

        it.each([
            { sideProp: 'width', isVertical: false },
            { sideProp: 'height', isVertical: true },
        ])('is asked of the page last landed on, by the middle of the view: $sideProp', async ({ sideProp, isVertical }) => {
            await openAtAsync(4, 3);
            setPageSize(400);
            Object.defineProperty(findPaginator(), 'sideProp', { configurable: true, value: sideProp });
            const findText = jest.spyOn(FoliateMisplacedTextDataSource.prototype, 'findText').mockReturnValue(null);

            findPaginator().scrollByBrowser(2);
            await settleAsync();

            expect(findText).toHaveBeenCalledTimes(1);
            const [firstNode, lastTexts, center, pageStart, pageEnd, isVerticalAsked] = findText.mock.calls[0];
            expect(lastTexts).toEqual([]);
            expect(firstNode.ownerDocument).toBe(findPaginator().getContents()[0].doc);
            // The scroll offset of the fake is its page.
            expect([center, isVerticalAsked]).toEqual([2 - 200, isVertical]);
            expect([pageStart, pageEnd]).toEqual([3 - 400, 3]);
            expect(findPlace()).toEqual({ section: 4, page: 2 });
        });

        it.each([
            { sideProp: 'width', isVertical: false },
            { sideProp: 'height', isVertical: true },
        ])('starts where the side the pages follow one another on says: $sideProp', async ({ sideProp, isVertical }) => {
            await openAtAsync(4, 4);
            setPageSize(400);
            Object.defineProperty(findPaginator(), 'sideProp', { configurable: true, value: sideProp });
            const text = document.createTextNode('x');
            jest.spyOn(FoliateMisplacedTextDataSource.prototype, 'findText').mockReturnValue(text);
            const findStart = jest.spyOn(FoliateMisplacedTextDataSource.prototype, 'findStart').mockReturnValue(1200);

            findPaginator().scrollByBrowser(2);
            await settleAsync();

            expect(findStart).toHaveBeenCalledWith(text, isVertical);
        });

        describe('the last texts found', () => {
            const texts = ['a', 'b', 'c'].map((data) => document.createTextNode(data));
            let findText: jest.SpyInstance;

            async function scrollToAsync(text: Text | null): Promise<void> {
                findText.mockReturnValue(text);
                findPaginator().scrollByBrowser(2);
                await settleAsync();
            }

            function findLastTextsAsked(): Text[] {
                return findText.mock.lastCall[1];
            }

            beforeEach(async () => {
                await openAtAsync(4, 4);
                setPageSize(400);
                findText = jest.spyOn(FoliateMisplacedTextDataSource.prototype, 'findText');
                jest.spyOn(FoliateMisplacedTextDataSource.prototype, 'findStart').mockReturnValue(1200);
            });

            it('are the last two, the last first', async () => {
                await scrollToAsync(texts[0]);
                await scrollToAsync(texts[1]);
                expect(findLastTextsAsked()).toEqual([texts[0]]);
                await scrollToAsync(texts[2]);
                expect(findLastTextsAsked()).toEqual([texts[1], texts[0]]);
                await scrollToAsync(null);

                expect(findLastTextsAsked()).toEqual([texts[2], texts[1]]);
            });

            it('are forgotten when the browser scrolls where it should', async () => {
                await scrollToAsync(texts[0]);
                await scrollToAsync(null);
                findPaginator().scrollByBrowser(4);
                await settleAsync();

                expect(findLastTextsAsked()).toEqual([]);
            });

            it('are forgotten when the page is turned', async () => {
                await scrollToAsync(texts[0]);
                await graph.foliateReaderRepository.turnPageBackwardAsync();
                await scrollToAsync(null);

                expect(findLastTextsAsked()).toEqual([]);
            });
        });

        it('is not looked for in text that runs right to left', async () => {
            await openAtAsync(4, 4);
            setPageSize(400);
            findPaginator().setAttribute('dir', 'rtl');
            const findText = jest.spyOn(FoliateMisplacedTextDataSource.prototype, 'findText').mockReturnValue(document.createTextNode('x'));

            findPaginator().scrollByBrowser(2);
            await settleAsync();

            expect(findText).not.toHaveBeenCalled();
            expect(findPlace()).toEqual({ section: 4, page: 2 });
        });
    });

    it('counts as a page on its way until it is followed', async () => {
        await openAtAsync(4, 2);

        findPaginator().scrollByBrowser(3);

        expect(graph.foliateReaderRepository.isPageMoving).toBe(true);
        await settleAsync();
        expect(graph.foliateReaderRepository.isPageMoving).toBe(false);
    });

    it('in a section of one page: that page is shown', async () => {
        await openAtAsync(4, 1, 1);

        findPaginator().scrollByBrowser(2);
        await settleAsync();

        expect(findPlace()).toEqual({ section: 4, page: 1 });
        expect(findPaginator().scrollToAnchor).toHaveBeenLastCalledWith(0, true);
    });

    it('a re-layout then stays with the text of that page', async () => {
        await openAtAsync(4, 1);
        findPaginator().scrollByBrowser(4);
        await settleAsync();

        const [{ doc }] = findPaginator().getContents();
        doc.documentElement.style.setProperty('--reader-font-size', '32px');
        findPaginator().render();

        expect(findPlace()).toEqual({ section: 4, page: 4 });
    });

    it('the next turn starts from the page scrolled to', async () => {
        await openAtAsync(4, 1);

        findPaginator().scrollByBrowser(4);
        await graph.foliateReaderRepository.turnPageForwardAsync();

        expect(findPlace()).toEqual({ section: 5, page: 1 });
    });

    it('is followed in a section that came into view from its preload slot too', async () => {
        await openAtAsync(4, 4);
        await graph.foliateReaderRepository.turnPageForwardAsync();
        await settleAsync();

        findPaginator().scrollByBrowser(3);
        await settleAsync();

        expect(findSent('setState').pop()).toMatchObject({ chapterCurrentPage: 3 });
    });

    it('many while a turn is on its way are followed once, after the turn, which goes on from there', async () => {
        await openAtAsync(4, 1);
        const land = findPaginator().holdNextMove();
        const turn = graph.foliateReaderRepository.turnPageForwardAsync();
        await settleAsync();
        graph.flutterChannelDataSource.sendMock.mockClear();

        findPaginator().scrollByBrowser(2);
        findPaginator().scrollByBrowser(3);
        expect(graph.foliateReaderRepository.isPageMoving).toBe(true);
        land();
        await turn;
        await settleAsync();

        expect(findPlace()).toEqual({ section: 4, page: 4 });
        expect(findSent('navigationLanded')).toHaveLength(2);
        expect(graph.foliateReaderRepository.isPageMoving).toBe(false);
    });

    it('the event of a move of foliate\'s own moves nothing', async () => {
        await openAtAsync(4, 2);

        findPaginator().dispatchEvent(new Event('scroll'));
        await settleAsync();

        expect(graph.flutterChannelDataSource.sendMock).not.toHaveBeenCalled();
    });

    it('one that a move in between has put right moves nothing', async () => {
        await openAtAsync(4, 2);
        const paginator = findPaginator();

        paginator.scrollByBrowser(3);
        // Lands before the follow has its turn, as a re-layout does.
        paginator.snap();
        await settleAsync();

        expect(paginator.scrollToAnchor).not.toHaveBeenCalled();
    });

    it('under a selection is left alone', async () => {
        await openAtAsync(4, 2);
        const [{ doc }] = findPaginator().getContents();
        const range = doc.createRange();
        range.selectNodeContents(doc.body);
        jest.spyOn(doc, 'getSelection').mockReturnValue({ type: 'Range' } as Selection);

        findPaginator().scrollByBrowser(3);
        await settleAsync();

        expect(findSent('setState')).toEqual([]);
    });

    it('in a view out of viewport is left alone', async () => {
        await openAtAsync(4, 4);
        const leftPaginator = findPaginator();
        await graph.foliateReaderRepository.turnPageForwardAsync();
        await settleAsync();
        graph.flutterChannelDataSource.sendMock.mockClear();

        leftPaginator.scrollByBrowser(2);
        await settleAsync();

        expect(leftPaginator.page).toBe(2);
        expect(graph.flutterChannelDataSource.sendMock).not.toHaveBeenCalled();
    });

    it('that can\'t be followed is logged, and the next one is followed', async () => {
        await openAtAsync(4, 2);
        const paginator = findPaginator();
        paginator.holdNextMove()(new Error('gone'));

        paginator.scrollByBrowser(3);
        await settleAsync();
        paginator.scrollByBrowser(4);
        await settleAsync();

        expect(console.error).toHaveBeenCalledWith('[FollowScroll] failed:', expect.any(Error));
        expect(findSent('setState').pop()).toMatchObject({ chapterCurrentPage: 4 });
    });
});
