// Showing a page near the one in view for the host to photograph: what is told
// of it, and how it takes turns with the reader's page moves (gotcha #30). The
// views are stateful foliate fakes, so each keeps the page it was left at.

jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { FoliatePageMoveKindEnum } from '@src/core/foliate/domain/entities/FoliatePageMoveKindEnum';
import type { FoliatePreloadedPageEntity } from '@src/core/foliate/domain/entities/FoliatePreloadedPageEntity';
import { FakeBookEntryLoader } from '../../../../support/FakeBookEntryLoader';
import { FakeResizeObserverRegistry } from '../../../../support/FakeResizeObserver';
import {
    buildSectionIdOf, buildUniformLayout, createFoliateViewFake, FoliateBookFake, type FoliateBookLayout,
    type FoliateViewFake,
} from '../../../../support/FoliateViewFake';
import { HeldPromise } from '../../../../support/HeldPromise';
import { ReaderGraph } from '../../../../support/ReaderGraph';
import { ReaderPlace } from '../../../../support/ReaderPlace';

const originalCreateElement = document.createElement.bind(document);

/** Lets every queued microtask and timer callback run, and the frames due by then. */
async function settleAsync(): Promise<void> {
    for (let i = 0; i < 20; i++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

describe('FoliateReaderRepositoryImpl: a page near the one in view', () => {
    let graph: ReaderGraph;
    let layout: FoliateBookLayout;
    let openBookAsync: jest.Mock;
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
        const app = originalCreateElement('div');
        app.id = 'app';
        document.body.appendChild(app);
        layout = buildUniformLayout(10, 4);
        openBookAsync = jest.fn(async () => new FoliateBookFake(layout));
        graph = new ReaderGraph(new FakeBookEntryLoader(openBookAsync) as never);
    });

    afterEach(() => {
        document.getElementById('app')?.remove();
        delete (Range.prototype as Partial<Range>).getBoundingClientRect;
        jest.restoreAllMocks();
        resizeObservers.uninstall();
    });

    async function openAtAsync(section: number, page: number): Promise<void> {
        await graph.flutter.sendMainAsync({ destination: `${buildSectionIdOf(section)}#p${page}` });
        await settleAsync();
    }

    function findPlaceOf(view: unknown): ReaderPlace {
        const { renderer } = view as FoliateViewFake;
        return new ReaderPlace(renderer!.index, renderer!.page);
    }

    function findPlace(): ReaderPlace {
        return findPlaceOf(graph.foliateReaderRepository.view);
    }

    function showAsync(pageOffset: number): Promise<FoliatePreloadedPageEntity | null> {
        return graph.foliateReaderRepository.showPreloadedPageAsync(pageOffset);
    }

    function hideAsync(): Promise<void> {
        return graph.foliateReaderRepository.hidePreloadedPageAsync();
    }

    /** From now on no view opens its book until the returned promise is released. */
    function holdBookOpening(): HeldPromise {
        const opening = new HeldPromise();
        openBookAsync.mockImplementation(async () => {
            await opening.promise;
            return new FoliateBookFake(layout);
        });
        return opening;
    }

    function isAnyRaised(): boolean {
        return document.querySelector('[data-raised], [data-lowered]') !== null;
    }

    describe('what is told of the page', () => {
        it.each([
            { pageOffset: 1, page: 3, section: 4, cfi: 'epubcfi(/6/10)' },
            { pageOffset: 3, page: 1, section: 5, cfi: 'epubcfi(/6/12)' },
            { pageOffset: -2, page: 4, section: 3, cfi: 'epubcfi(/6/8)' },
        ])('$pageOffset pages on from page 2 of section 4: page $page of section $section', async ({ pageOffset, page, section, cfi }) => {
            await openAtAsync(4, 2);

            const preloadedPage = await showAsync(pageOffset);

            expect(preloadedPage).toMatchObject({ cfi, chapterCurrentPage: page });
            expect(findPlaceOf(preloadedPage!.view)).toEqual({ section, page });
            expect(preloadedPage!.view.hasAttribute('data-raised')).toBe(true);
        });

        it('the page in view stays, and the host is told of nothing', async () => {
            await openAtAsync(4, 2);
            graph.flutterChannelDataSource.sendMock.mockClear();

            await showAsync(3);
            await hideAsync();

            expect(findPlace()).toEqual({ section: 4, page: 2 });
            expect(graph.flutterChannelDataSource.sendMock).not.toHaveBeenCalled();
        });

        it('is null where the book ends, and a turn asked for next goes at once', async () => {
            await openAtAsync(0, 1);

            await expect(showAsync(-1)).resolves.toBeNull();
            await graph.foliateReaderRepository.turnPageForwardAsync();

            expect(findPlace()).toEqual({ section: 0, page: 2 });
        });

        it('a page foliate can\'t raise fails the call, and page moves go on', async () => {
            await openAtAsync(4, 2);
            const failure = new Error('no layout');
            jest.spyOn(graph.foliatePreloadDataSource, 'raisePreloadedPageAsync').mockRejectedValue(failure);

            await expect(showAsync(1)).rejects.toBe(failure);
            await graph.foliateReaderRepository.turnPageForwardAsync();

            expect(findPlace()).toEqual({ section: 4, page: 3 });
        });
    });

    describe('beside the reader\'s page moves', () => {
        it('a turn asked for while the page is shown goes once it is put away, from the page in view', async () => {
            await openAtAsync(4, 2);
            await showAsync(-1);

            const turn = graph.foliateReaderRepository.turnPageForwardAsync();
            await settleAsync();
            expect(findPlace()).toEqual({ section: 4, page: 2 });

            await hideAsync();
            await turn;
            expect(findPlace()).toEqual({ section: 4, page: 3 });
        });

        it('page moves go on without waiting for a frame, which none comes for in the background', async () => {
            await openAtAsync(4, 2);
            await showAsync(1);
            jest.spyOn(window, 'requestAnimationFrame').mockReturnValue(0);

            hideAsync().catch(() => undefined);
            await graph.foliateReaderRepository.turnPageForwardAsync();

            expect(findPlace()).toEqual({ section: 4, page: 3 });
        });

        it('a turn asked for while the page is still laid out goes at once, and there is no page', async () => {
            await openAtAsync(4, 2);
            const opening = holdBookOpening();
            const showing = showAsync(1);
            await settleAsync();

            await graph.foliateReaderRepository.turnPageForwardAsync();

            await expect(showing).resolves.toBeNull();
            expect(findPlace()).toEqual({ section: 4, page: 3 });
            opening.release();
            await settleAsync();
            expect(isAnyRaised()).toBe(false);
            await expect(showAsync(1)).resolves.toMatchObject({ chapterCurrentPage: 4 });
        });

        it('there is no page while a move is on its way', async () => {
            await openAtAsync(4, 2);
            const land = (graph.foliateReaderRepository.view as unknown as FoliateViewFake).renderer!.holdNextMove();
            const jump = graph.foliateReaderRepository.gotoAsync(`${buildSectionIdOf(4)}#p4`, FoliatePageMoveKindEnum.Jump);
            await settleAsync();

            await expect(showAsync(-3)).resolves.toBeNull();

            expect(isAnyRaised()).toBe(false);
            land();
            await jump;
            expect(findPlace()).toEqual({ section: 4, page: 4 });
        });

        it('hiding with no page shown leaves the lock with the move that holds it', async () => {
            await openAtAsync(4, 2);
            const land = (graph.foliateReaderRepository.view as unknown as FoliateViewFake).renderer!.holdNextMove();
            const jump = graph.foliateReaderRepository.gotoAsync(`${buildSectionIdOf(4)}#p4`, FoliatePageMoveKindEnum.Jump);
            await settleAsync();

            await hideAsync();
            const turn = graph.foliateReaderRepository.turnPageForwardAsync();
            await settleAsync();

            expect(findPlace()).toEqual({ section: 4, page: 2 });
            land();
            await Promise.all([jump, turn]);
            expect(findPlace()).toEqual({ section: 5, page: 1 });
        });
    });

    describe('a page no longer wanted', () => {
        it('hiding it while it is laid out ends the wait with no page', async () => {
            await openAtAsync(4, 2);
            const opening = holdBookOpening();
            const showing = showAsync(1);
            await settleAsync();

            await hideAsync();

            await expect(showing).resolves.toBeNull();
            opening.release();
            await settleAsync();
            expect(isAnyRaised()).toBe(false);
        });

        it('the page in view being laid out again ends the wait with no page', async () => {
            await openAtAsync(4, 2);
            const opening = holdBookOpening();
            const showing = showAsync(1);
            await settleAsync();

            graph.foliateReaderRepository.startLayoutSettleTimer();

            await expect(showing).resolves.toBeNull();
            opening.release();
            await settleAsync();
            expect(isAnyRaised()).toBe(false);
        });

        it('one asked for again while it is laid out: the earlier call has no page, the later one has', async () => {
            await openAtAsync(4, 2);
            const opening = holdBookOpening();
            const earlier = showAsync(1);
            const later = showAsync(2);

            opening.release();

            await expect(earlier).resolves.toBeNull();
            await expect(later).resolves.toMatchObject({ chapterCurrentPage: 4 });
        });
    });

    describe('when the window changes size', () => {
        function resizeWindow(): void {
            window.dispatchEvent(new Event('resize'));
        }

        it.each([
            ['a page of the same section', 2, { section: 4, page: 3 }],
            ['the first page of the next section', 4, { section: 5, page: 1 }],
        ])('%s that is raised is put away in the same step, and page moves go on', async (_case, page, nextPlace) => {
            await openAtAsync(4, page);
            await showAsync(1);
            expect(isAnyRaised()).toBe(true);

            resizeWindow();

            expect(isAnyRaised()).toBe(false);
            await hideAsync();
            await graph.foliateReaderRepository.turnPageForwardAsync();
            expect(findPlace()).toEqual(nextPlace);
        });

        it('a page on its way up is not shown, and page moves go on', async () => {
            await openAtAsync(4, 2);
            const { foliatePreloadDataSource } = graph;
            const raiseAsync = foliatePreloadDataSource.raisePreloadedPageAsync.bind(foliatePreloadDataSource);
            jest.spyOn(foliatePreloadDataSource, 'raisePreloadedPageAsync').mockImplementation(async (pageOffset) => {
                resizeWindow();
                await raiseAsync(pageOffset);
            });

            await expect(showAsync(1)).resolves.toBeNull();

            expect(isAnyRaised()).toBe(false);
            await graph.foliateReaderRepository.turnPageForwardAsync();
            expect(findPlace()).toEqual({ section: 4, page: 3 });
        });

        it('a page asked for after it is shown', async () => {
            await openAtAsync(4, 2);
            resizeWindow();

            await expect(showAsync(1)).resolves.not.toBeNull();

            expect(isAnyRaised()).toBe(true);
        });

        it('a page that can\'t be put away is reported', async () => {
            await openAtAsync(4, 2);
            await showAsync(1);
            const failure = new Error('gone');
            jest.spyOn(graph.foliatePreloadDataSource, 'hidePreloadedPageAsync').mockRejectedValue(failure);

            resizeWindow();
            await settleAsync();

            expect(console.error).toHaveBeenCalledWith('[PagePreload] putting it away failed:', failure);
        });
    });

    describe('whether a node is on the page, judged by the view its document is in', () => {
        /** The visible page spans [start - size, start). */
        function setVisiblePage(view: unknown, start: number, size: number): void {
            const { renderer } = view as FoliateViewFake;
            Object.defineProperty(renderer!, 'start', { configurable: true, value: start });
            Object.assign(renderer!, { size });
        }

        function findFirstText(view: unknown): Node {
            return (view as FoliateViewFake).renderer!.getContents()[0].doc.getElementById('p1')!.firstChild!;
        }

        it.each([
            { isVerticalRl: false, rect: new DOMRect(500, 0, 10, 10) },
            { isVerticalRl: true, rect: new DOMRect(0, 500, 10, 10) },
        ])('vertical: $isVerticalRl', async ({ isVerticalRl, rect }) => {
            layout = buildUniformLayout(10, 4, isVerticalRl);
            Range.prototype.getBoundingClientRect = (): DOMRect => rect;
            await openAtAsync(4, 2);
            const { foliateReaderRepository } = graph;
            const preloadedPage = await showAsync(1);
            setVisiblePage(foliateReaderRepository.view, 400, 400);
            setVisiblePage(preloadedPage!.view, 800, 400);

            expect(foliateReaderRepository.isNodeOnCurrentPage(findFirstText(preloadedPage!.view))).toBe(true);
            expect(foliateReaderRepository.isNodeOnCurrentPage(findFirstText(foliateReaderRepository.view))).toBe(false);

            setVisiblePage(foliateReaderRepository.view, 800, 400);
            setVisiblePage(preloadedPage!.view, 400, 400);
            expect(foliateReaderRepository.isNodeOnCurrentPage(findFirstText(preloadedPage!.view))).toBe(false);
            expect(foliateReaderRepository.isNodeOnCurrentPage(findFirstText(foliateReaderRepository.view))).toBe(true);
        });

        it('a vertical page beside a horizontal one is judged from top to bottom', async () => {
            Range.prototype.getBoundingClientRect = (): DOMRect => new DOMRect(0, 500, 10, 10);
            await openAtAsync(4, 2);
            const preloadedPage = await showAsync(1);
            setVisiblePage(preloadedPage!.view, 800, 400);
            jest.spyOn((preloadedPage!.view as unknown as FoliateViewFake).renderer!, 'sideProp', 'get').mockReturnValue('height');

            expect(graph.foliateReaderRepository.isNodeOnCurrentPage(findFirstText(preloadedPage!.view))).toBe(true);
        });
    });
});
