import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';
// The pages near the one in viewport, raised over it one at a time to be
// photographed: which view each is raised from, what is left behind once it is
// put away, and when there is none to raise.

import { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';
import { FoliateStaleColumnizeDataSource } from '@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';
import { FoliateFixedLayoutShapeEnum } from '@src/core/foliate/domain/entities/FoliateFixedLayoutShapeEnum';
import { FoliateSlotRoleEnum } from '@src/core/foliate/domain/entities/FoliateSlotRoleEnum';
import {
    buildFixedLayoutBook, createFakeFixedLayoutView, PageDirectionEnum, SpreadGroupingEnum, SpreadSideEnum,
    type FakeFixedLayoutView,
} from '../../../../support/FakeFixedLayoutView';
import {
    buildUniformLayout, createFoliateViewFake, FoliateBookFake, FoliateBookLayout, FoliateSectionLayout,
    type FoliateViewFake,
} from '../../../../support/FoliateViewFake';
import { HeldPromise } from '../../../../support/HeldPromise';
import { ReaderPlace } from '../../../../support/ReaderPlace';

const originalCreateElement = document.createElement.bind(document);
let createView: () => HTMLElement = createFoliateViewFake;
jest.spyOn(document, 'createElement').mockImplementation((tag: string) => (
    tag === 'foliate-view' ? createView() : originalCreateElement(tag)
));

/** The frames asked for and not run yet, which run only when a test says so. */
class HeldFrames {
    private _callbacks: FrameRequestCallback[] = [];

    constructor() {
        jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => this._callbacks.push(callback));
    }

    get count(): number {
        return this._callbacks.length;
    }

    /** Runs the frames asked for so far, then everything they let go on. */
    async runAsync(): Promise<void> {
        for (const callback of this._callbacks.splice(0)) {
            callback(0);
        }
        await settleAsync();
    }
}

/** Whether a promise has settled, kept up to date. */
class SettledProbe {
    isSettled = false;

    constructor(promise: Promise<unknown>) {
        promise.then(() => { this.isSettled = true; }, () => { this.isSettled = true; });
    }
}

/** Lets every queued microtask and timer callback run. */
async function settleAsync(): Promise<void> {
    for (let i = 0; i < 10; i++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

describe('FoliatePreloadDataSource: the pages near the one in viewport', () => {
    let container: HTMLElement;
    let staleColumnize: FoliateStaleColumnizeDataSource;
    let recolumnize: jest.SpyInstance;
    let coordinator: FoliatePreloadDataSource;
    let layout: FoliateBookLayout;

    function findSlotView(role: FoliateSlotRoleEnum): FoliateViewFake | null {
        return container.querySelector(`[data-slot="${role}"]`);
    }

    function findPlaceOf(view: FoliateViewFake | null): ReaderPlace {
        return new ReaderPlace(view!.renderer!.index, view!.renderer!.page);
    }

    /** Where the raised page stands; null when none is raised. */
    function findRaisedPlace(): ReaderPlace | null {
        const view = coordinator.raisedView as unknown as FoliateViewFake | null;
        return view === null ? null : findPlaceOf(view);
    }

    async function openAtAsync(section: number, page: number): Promise<void> {
        const active = findSlotView(FoliateSlotRoleEnum.Active)!;
        await active.open(new FoliateBookFake(layout));
        await active.renderer!.goTo({ index: section, anchor: (doc: Document) => doc.getElementById(`p${page}`)! });
        coordinator.notifyActiveSectionChanged(section);
        await coordinator.startPreloadPrevAsync(section);
        await coordinator.startPreloadNextAsync(section);
    }

    /** Raises the page [pageOffset] pages on, once its slot is laid out. */
    async function raiseAsync(pageOffset: number): Promise<void> {
        await coordinator.waitForNearbySlotAsync(pageOffset);
        await coordinator.raiseNearbyPageAsync(pageOffset);
    }

    beforeEach(() => {
        createView = createFoliateViewFake;
        layout = buildUniformLayout(10, 4);
        container = document.createElement('div');
        document.body.appendChild(container);
        staleColumnize = new FoliateStaleColumnizeDataSource();
        recolumnize = jest.spyOn(staleColumnize, 'recolumnizeIfStale');
        coordinator = new FoliatePreloadDataSource(container, staleColumnize, new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource()));
        coordinator.setBookOpener(async () => new FoliateBookFake(layout));
    });

    afterEach(() => {
        container.remove();
        jest.mocked(window.requestAnimationFrame).mockRestore?.();
    });

    describe('raising a page', () => {
        it.each([
            { page: 1, pageOffset: 3, expected: 4 },
            { page: 2, pageOffset: 1, expected: 3 },
            { page: 2, pageOffset: -1, expected: 1 },
            { page: 4, pageOffset: -2, expected: 2 },
        ])('from page $page, $pageOffset pages on in the same section is page $expected of a second layout of it', async ({ page, pageOffset, expected }) => {
            await openAtAsync(4, page);
            const active = findSlotView(FoliateSlotRoleEnum.Active);

            await raiseAsync(pageOffset);

            const nearby = findSlotView(FoliateSlotRoleEnum.Nearby);
            expect(coordinator.raisedView).toBe(nearby);
            expect(findPlaceOf(nearby)).toEqual({ section: 4, page: expected });
            expect(findPlaceOf(active)).toEqual({ section: 4, page });
            expect(coordinator.activeView).toBe(active);
        });

        it.each([
            { page: 4, pageOffset: 1, role: FoliateSlotRoleEnum.Next, section: 5, expected: 1 },
            { page: 3, pageOffset: 3, role: FoliateSlotRoleEnum.Next, section: 5, expected: 2 },
            { page: 4, pageOffset: 4, role: FoliateSlotRoleEnum.Next, section: 5, expected: 4 },
            { page: 1, pageOffset: -1, role: FoliateSlotRoleEnum.Prev, section: 3, expected: 4 },
            { page: 2, pageOffset: -3, role: FoliateSlotRoleEnum.Prev, section: 3, expected: 3 },
            { page: 1, pageOffset: -4, role: FoliateSlotRoleEnum.Prev, section: 3, expected: 1 },
        ])('from page $page, $pageOffset pages on past the section\'s edge is page $expected of the $role slot', async ({ page, pageOffset, role, section, expected }) => {
            await openAtAsync(4, page);

            await raiseAsync(pageOffset);

            expect(coordinator.raisedView).toBe(findSlotView(role));
            expect(findRaisedPlace()).toEqual({ section, page: expected });
            expect(findSlotView(FoliateSlotRoleEnum.Nearby)).toBeNull();
        });

        it('marks the view raised and the one in viewport lowered, and no other', async () => {
            await openAtAsync(4, 2);

            await raiseAsync(1);

            const raised = [...container.querySelectorAll('[data-raised]')];
            const lowered = [...container.querySelectorAll('[data-lowered]')];
            expect(raised).toEqual([findSlotView(FoliateSlotRoleEnum.Nearby)]);
            expect(lowered).toEqual([findSlotView(FoliateSlotRoleEnum.Active)]);
        });

        it('a neighbour of one page is raised on it', async () => {
            layout = new FoliateBookLayout([new FoliateSectionLayout(2), new FoliateSectionLayout(1)], false);
            await openAtAsync(0, 2);

            await raiseAsync(1);

            expect(findRaisedPlace()).toEqual({ section: 1, page: 1 });
        });

        it.each([
            { isVerticalRl: false },
            { isVerticalRl: true },
        ])('has the view laid out again first when it is stale (vertical: $isVerticalRl)', async ({ isVerticalRl }) => {
            layout = buildUniformLayout(10, 4, isVerticalRl);
            await openAtAsync(4, 2);

            await raiseAsync(1);

            expect(recolumnize.mock.calls).toEqual([[findSlotView(FoliateSlotRoleEnum.Nearby)!.renderer, isVerticalRl]]);
        });
    });

    describe('no page to raise', () => {
        /** Nothing is raised and the view in viewport is not lowered. */
        function expectNothingRaised(): void {
            expect(coordinator.raisedView).toBeNull();
            expect(container.querySelector('[data-raised], [data-lowered]')).toBeNull();
        }

        it.each([
            { name: 'before the book\'s first page', section: 0, page: 1, pageOffset: -1 },
            { name: 'after the book\'s last page', section: 9, page: 4, pageOffset: 1 },
            { name: 'past the section after', section: 4, page: 4, pageOffset: 5 },
            { name: 'before the section before', section: 4, page: 1, pageOffset: -5 },
        ])('$name', async ({ section, page, pageOffset }) => {
            await openAtAsync(section, page);

            await raiseAsync(pageOffset);

            expectNothingRaised();
        });

        it('a neighbour still loading: it is not turned', async () => {
            await openAtAsync(4, 4);
            coordinator.discardNeighbourSlots();
            coordinator.setBookOpener(() => new Promise<never>(() => undefined));
            coordinator.startPreloadNextAsync(4).catch(() => undefined);

            await coordinator.raiseNearbyPageAsync(1);

            expectNothingRaised();
        });

        it('a second layout with another number of pages than the reader\'s: its pages are others', async () => {
            await openAtAsync(4, 2);
            await coordinator.waitForNearbySlotAsync(1);
            findSlotView(FoliateSlotRoleEnum.Nearby)!.renderer!.setStyles('font-size: 32px');

            await coordinator.raiseNearbyPageAsync(1);

            expectNothingRaised();
        });

        it('foliate landing on another page than the one asked for', async () => {
            await openAtAsync(4, 4);
            findSlotView(FoliateSlotRoleEnum.Next)!.renderer!.goTo.mockResolvedValueOnce(undefined);

            await coordinator.raiseNearbyPageAsync(2);

            expectNothingRaised();
        });
    });

    describe('putting the page away', () => {
        it('takes both marks off at once, and settles after the second frame', async () => {
            await openAtAsync(4, 2);
            await raiseAsync(1);
            const nearby = findSlotView(FoliateSlotRoleEnum.Nearby)!;
            nearby.renderer!.goTo.mockClear();
            const frames = new HeldFrames();

            const hiding = new SettledProbe(coordinator.hideNearbyPageAsync());

            expect(coordinator.raisedView).toBeNull();
            expect(container.querySelector('[data-raised], [data-lowered]')).toBeNull();
            await settleAsync();
            await frames.runAsync();
            expect(hiding.isSettled).toBe(false);
            await frames.runAsync();
            expect(hiding.isSettled).toBe(true);
            // The second layout is nobody's to turn to: it stays where it is.
            expect(nearby.renderer!.goTo).not.toHaveBeenCalled();
        });

        it.each([
            { role: FoliateSlotRoleEnum.Next, page: 4, pageOffset: 3, section: 5, left: 1 },
            { role: FoliateSlotRoleEnum.Prev, page: 1, pageOffset: -3, section: 3, left: 4 },
        ])('puts the $role slot back on the page a turn lands on', async ({ role, page, pageOffset, section, left }) => {
            await openAtAsync(4, page);
            await raiseAsync(pageOffset);

            await coordinator.hideNearbyPageAsync();

            expect(findPlaceOf(findSlotView(role))).toEqual({ section, page: left });
        });

        it('with none raised, asks for no frame', async () => {
            await openAtAsync(4, 2);
            const frames = new HeldFrames();

            await coordinator.hideNearbyPageAsync();

            expect(frames.count).toBe(0);
        });
    });

    describe('the second layout of the section in viewport', () => {
        it('is made once and used for every page of the section', async () => {
            await openAtAsync(4, 2);
            await raiseAsync(1);
            await coordinator.hideNearbyPageAsync();
            const nearby = findSlotView(FoliateSlotRoleEnum.Nearby)!;

            await raiseAsync(2);

            expect(coordinator.raisedView).toBe(nearby);
            expect(nearby.renderer!.loads).toEqual([4]);
            expect(container.querySelectorAll('[data-slot="nearby"]')).toHaveLength(1);
        });

        it('is waited for until two frames after it is laid out, when foliate has counted its pages again', async () => {
            await openAtAsync(4, 2);
            const frames = new HeldFrames();

            const waiting = new SettledProbe(coordinator.waitForNearbySlotAsync(1));

            await settleAsync();
            expect(findSlotView(FoliateSlotRoleEnum.Nearby)!.renderer!.loads).toEqual([4]);
            await frames.runAsync();
            expect(waiting.isSettled).toBe(false);
            await frames.runAsync();
            expect(waiting.isSettled).toBe(true);
        });

        it('takes the reader\'s settings and is listed with the loaded documents', async () => {
            await openAtAsync(4, 2);
            await coordinator.waitForNearbySlotAsync(1);
            const { renderer } = findSlotView(FoliateSlotRoleEnum.Nearby)!;

            coordinator.broadcastStyles('font-size: 20px');

            expect(renderer!.setStyles).toHaveBeenLastCalledWith('font-size: 20px');
            expect(coordinator.getAllLoadedContents().map(({ index }) => index)).toEqual([4, 3, 5, 4]);
        });

        it('takes the styles the root of the reader\'s own has got since, and is waited for until foliate has counted its pages again', async () => {
            await openAtAsync(4, 2);
            await coordinator.waitForNearbySlotAsync(1);
            const [activeRoot, nearbyRoot] = [FoliateSlotRoleEnum.Active, FoliateSlotRoleEnum.Nearby]
                .map((role) => findSlotView(role)!.renderer!.getContents()[0].doc.documentElement);
            activeRoot.style.setProperty('padding-block-start', '0.6em', 'important');
            const frames = new HeldFrames();

            const waiting = new SettledProbe(coordinator.waitForNearbySlotAsync(1));
            await settleAsync();
            await frames.runAsync();
            expect(waiting.isSettled).toBe(false);
            await frames.runAsync();

            expect(waiting.isSettled).toBe(true);
            expect(nearbyRoot.style.cssText).toBe(activeRoot.style.cssText);
            const again = new SettledProbe(coordinator.waitForNearbySlotAsync(1));
            await settleAsync();
            expect(again.isSettled).toBe(true);
        });

        it('is the only one to take them: a neighbour is another section, with styles of its own', async () => {
            await openAtAsync(4, 4);
            const [activeRoot, nextRoot] = [FoliateSlotRoleEnum.Active, FoliateSlotRoleEnum.Next]
                .map((role) => findSlotView(role)!.renderer!.getContents()[0].doc.documentElement);
            activeRoot.style.setProperty('padding-block-start', '0.6em', 'important');

            await coordinator.waitForNearbySlotAsync(1);

            expect(nextRoot.style.cssText).not.toContain('0.6em');
        });

        it.each([FoliateSlotRoleEnum.Active, FoliateSlotRoleEnum.Nearby])('takes no styles while the %s view has no document', async (role) => {
            await openAtAsync(4, 2);
            await coordinator.waitForNearbySlotAsync(1);
            jest.spyOn(findSlotView(role)!.renderer!, 'getContents').mockReturnValue([]);

            await expect(coordinator.waitForNearbySlotAsync(1)).resolves.toBeUndefined();
        });

        it('can be put away after another section has come into viewport', async () => {
            await openAtAsync(4, 2);
            await raiseAsync(1);
            const goTo = jest.spyOn(findSlotView(FoliateSlotRoleEnum.Nearby)!.renderer!, 'goTo');
            goTo.mockClear();
            coordinator.notifyActiveSectionChanged(5);

            await expect(coordinator.hideNearbyPageAsync()).resolves.toBeUndefined();

            expect(goTo).not.toHaveBeenCalled();
            expect(coordinator.raisedView).toBeNull();
        });

        it('stays while its section is in viewport, and goes once another one is', async () => {
            await openAtAsync(4, 2);
            await coordinator.waitForNearbySlotAsync(1);
            const nearby = findSlotView(FoliateSlotRoleEnum.Nearby)!;

            coordinator.notifyActiveSectionChanged(4);
            expect(nearby.isConnected).toBe(true);

            coordinator.notifyActiveSectionChanged(5);
            expect(nearby.isConnected).toBe(false);
            expect(nearby.close).toHaveBeenCalledTimes(1);
            expect(coordinator.getAllLoadedContents().map(({ index }) => index)).toEqual([4]);
        });

        it('that fails to load ends the wait without a frame, raises nothing, and is made anew the next time', async () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            await openAtAsync(4, 2);
            coordinator.setBookOpener(async () => { throw new Error('unreadable'); });
            const frames = new HeldFrames();

            await raiseAsync(1);

            expect(frames.count).toBe(0);
            expect(coordinator.raisedView).toBeNull();
            expect(findSlotView(FoliateSlotRoleEnum.Nearby)).toBeNull();
            jest.mocked(window.requestAnimationFrame).mockRestore();
            coordinator.setBookOpener(async () => new FoliateBookFake(layout));
            await raiseAsync(1);
            expect(findRaisedPlace()).toEqual({ section: 4, page: 3 });
            warn.mockRestore();
        });

        it('that fails past the load\'s own error handling is logged as such', async () => {
            const loggerFailure = new Error('logger failed');
            const warn = jest.spyOn(console, 'warn').mockImplementation((message: unknown) => {
                if (message === '[Preload] failed') throw loggerFailure;
            });
            await openAtAsync(4, 2);
            coordinator.setBookOpener(async () => { throw new Error('unreadable'); });

            await raiseAsync(1);

            expect(warn).toHaveBeenCalledWith('[Preload] nearby spawn failed', loggerFailure);
            warn.mockRestore();
        });

        it('dropped while it loads, for another section, ends the wait', async () => {
            await openAtAsync(4, 2);
            const opening = new HeldPromise();
            coordinator.setBookOpener(async () => {
                await opening.promise;
                return new FoliateBookFake(layout);
            });
            const waiting = new SettledProbe(coordinator.waitForNearbySlotAsync(1));

            coordinator.notifyActiveSectionChanged(5);
            opening.release();
            await settleAsync();

            expect(waiting.isSettled).toBe(true);
            expect(findSlotView(FoliateSlotRoleEnum.Nearby)).toBeNull();
        });
    });

    describe('a fixed-layout book, one spread a page', () => {
        let views: FakeFixedLayoutView[];

        beforeEach(async () => {
            views = [];
            createView = (): HTMLElement => {
                const view = createFakeFixedLayoutView(originalCreateElement);
                views.push(view);
                return view;
            };
            const fixedLayout = new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource());
            coordinator = new FoliatePreloadDataSource(container, staleColumnize, fixedLayout);
            const build = (): ReturnType<typeof buildFixedLayoutBook> => (
                buildFixedLayoutBook(7, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both)
            );
            coordinator.setBookOpener(async () => build() as never);
            const active = coordinator.activeView as unknown as FakeFixedLayoutView;
            await active.open(build());
            fixedLayout.buildSpreadTable(active.book as never, FoliateFixedLayoutShapeEnum.Paired);
            await active.findLayout().goToSpread(2, SpreadSideEnum.Left);
            coordinator.notifyActiveSectionChanged(3);
            await coordinator.startPreloadPrevAsync(3);
            await coordinator.startPreloadNextAsync(3);
        });

        it.each([
            { pageOffset: 1, sections: [5, 6] },
            { pageOffset: -1, sections: [1, 2] },
        ])('the spread $pageOffset on is the neighbour\'s, raised as it stands and left so', async ({ pageOffset, sections }) => {
            const viewCount = views.length;

            await raiseAsync(pageOffset);

            const raised = coordinator.raisedView as unknown as FakeFixedLayoutView;
            const goTo = jest.spyOn(raised.findLayout(), 'goTo');
            expect(raised.findLayout().getContents().map(({ index }) => index)).toEqual(sections);
            expect(raised.hasAttribute('data-raised')).toBe(true);
            await coordinator.hideNearbyPageAsync();
            expect(raised.hasAttribute('data-raised')).toBe(false);
            expect(goTo).not.toHaveBeenCalled();
            expect(recolumnize).not.toHaveBeenCalled();
            expect(views).toHaveLength(viewCount);
        });

        it.each([2, -2])('a spread %i on is held by no slot', async (pageOffset) => {
            await raiseAsync(pageOffset);

            expect(coordinator.raisedView).toBeNull();
        });
    });
});
