import { FoliateBookEntryDataSource } from '@src/core/foliate/data/data_sources/FoliateBookEntryDataSource';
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
        await coordinator.waitForPreloadedPageSlotAsync(pageOffset);
        await coordinator.raisePreloadedPageAsync(pageOffset);
    }

    beforeEach(() => {
        createView = createFoliateViewFake;
        layout = buildUniformLayout(10, 4);
        container = document.createElement('div');
        document.body.appendChild(container);
        staleColumnize = new FoliateStaleColumnizeDataSource();
        recolumnize = jest.spyOn(staleColumnize, 'recolumnizeIfStale');
        coordinator = new FoliatePreloadDataSource(container, staleColumnize, new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource()), new FoliateBookEntryDataSource());
        coordinator.setBookOpener(async () => new FoliateBookFake(layout));
    });

    afterEach(() => {
        container.remove();
        jest.mocked(window.requestAnimationFrame).mockRestore?.();
    });

    // What is inert is no stop for a screen reader or the Tab key (gotcha #56).
    describe('only the view in viewport is not inert', () => {
        function listNotInertViews(): Element[] {
            return [...container.querySelectorAll('[data-slot]:not([inert])')];
        }

        it('with both neighbours and a second layout beside it', async () => {
            await openAtAsync(4, 2);
            await coordinator.waitForPreloadedPageSlotAsync(1);

            expect(container.querySelectorAll('[data-slot]')).toHaveLength(4);
            expect(listNotInertViews()).toEqual([findSlotView(FoliateSlotRoleEnum.Active)]);
        });

        it('while another page is raised over it', async () => {
            await openAtAsync(4, 2);

            await raiseAsync(1);

            expect(listNotInertViews()).toEqual([findSlotView(FoliateSlotRoleEnum.Active)]);
        });

        it.each([
            { section: 5, role: FoliateSlotRoleEnum.Next },
            { section: 3, role: FoliateSlotRoleEnum.Prev },
        ])('after the $role view has come into viewport', async ({ section, role }) => {
            await openAtAsync(4, 2);
            const neighbour = findSlotView(role);

            await coordinator.swapToSectionAsync(section, () => 0);

            expect(coordinator.activeView).toBe(neighbour);
            expect(listNotInertViews()).toEqual([neighbour]);
        });
    });

    describe('the focus, once another section has come into viewport', () => {
        /** Stands in for the focus of the section document of [role]'s view. */
        function spyOnFocus(role: FoliateSlotRoleEnum, hasFocus: boolean): jest.Mock {
            const [{ doc }] = findSlotView(role)!.renderer!.getContents();
            const focus = jest.fn();
            jest.spyOn(doc, 'hasFocus').mockReturnValue(hasFocus);
            Object.defineProperty(doc, 'defaultView', { value: { focus } });
            return focus;
        }

        it.each([
            { hasFocus: true, expected: 1 },
            { hasFocus: false, expected: 0 },
        ])('goes with it only from the page it was in (focused: $hasFocus)', async ({ hasFocus, expected }) => {
            await openAtAsync(4, 4);
            spyOnFocus(FoliateSlotRoleEnum.Active, hasFocus);
            const focusNext = spyOnFocus(FoliateSlotRoleEnum.Next, false);

            await coordinator.swapToSectionAsync(5, () => 0);

            expect(focusNext).toHaveBeenCalledTimes(expected);
        });

        it('goes with it from either page of a spread', async () => {
            await openAtAsync(4, 4);
            const { renderer } = findSlotView(FoliateSlotRoleEnum.Active)!;
            const [content] = renderer!.getContents();
            const focusedDoc = document.implementation.createHTMLDocument();
            jest.spyOn(focusedDoc, 'hasFocus').mockReturnValue(true);
            jest.spyOn(renderer!, 'getContents').mockReturnValue([content, { ...content, doc: focusedDoc }]);
            const focusNext = spyOnFocus(FoliateSlotRoleEnum.Next, false);

            await coordinator.swapToSectionAsync(5, () => 0);

            expect(focusNext).toHaveBeenCalledTimes(1);
        });

        it('stays where it is, without error, when that section has no document', async () => {
            await openAtAsync(4, 4);
            spyOnFocus(FoliateSlotRoleEnum.Active, true);
            const next = findSlotView(FoliateSlotRoleEnum.Next)!;
            jest.spyOn(next.renderer!, 'getContents').mockReturnValue([]);

            await coordinator.swapToSectionAsync(5, () => 0);

            expect(findSlotView(FoliateSlotRoleEnum.Active)).toBe(next);
        });

        it('stays where it is, without error, when the document of that section has no window', async () => {
            await openAtAsync(4, 4);
            spyOnFocus(FoliateSlotRoleEnum.Active, true);
            const next = findSlotView(FoliateSlotRoleEnum.Next)!;
            Object.defineProperty(next.renderer!.getContents()[0].doc, 'defaultView', { value: null });

            await coordinator.swapToSectionAsync(5, () => 0);

            expect(findSlotView(FoliateSlotRoleEnum.Active)).toBe(next);
        });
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

            const preloadedPage = findSlotView(FoliateSlotRoleEnum.PreloadedPage);
            expect(coordinator.raisedView).toBe(preloadedPage);
            expect(findPlaceOf(preloadedPage)).toEqual({ section: 4, page: expected });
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
            expect(findSlotView(FoliateSlotRoleEnum.PreloadedPage)).toBeNull();
        });

        it('marks the view raised and the one in viewport lowered, and no other', async () => {
            await openAtAsync(4, 2);

            await raiseAsync(1);

            const raised = [...container.querySelectorAll('[data-raised]')];
            const lowered = [...container.querySelectorAll('[data-lowered]')];
            expect(raised).toEqual([findSlotView(FoliateSlotRoleEnum.PreloadedPage)]);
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

            expect(recolumnize.mock.calls).toEqual([[findSlotView(FoliateSlotRoleEnum.PreloadedPage)!.renderer, isVerticalRl]]);
        });
    });

    describe('no page to raise', () => {
        /** Nothing is raised and the view in viewport is not lowered. */
        function expectNothingRaised(): void {
            expect(coordinator.raisedView).toBeNull();
            expect(container.querySelector('[data-raised], [data-lowered]')).toBeNull();
        }

        it('when the second layout of the section cannot be reached', async () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            await openAtAsync(4, 2);
            jest.spyOn(FoliateBookEntryDataSource.prototype, 'hasUnreachableSection').mockReturnValueOnce(true);

            await raiseAsync(1);

            expectNothingRaised();
            expect(warn).toHaveBeenCalledWith('[Preload] failed', expect.objectContaining({ name: 'FoliateSectionUnreachableError' }));
            warn.mockRestore();
        });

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

            await coordinator.raisePreloadedPageAsync(1);

            expectNothingRaised();
        });

        it('a second layout with another number of pages than the reader\'s: its pages are others', async () => {
            await openAtAsync(4, 2);
            await coordinator.waitForPreloadedPageSlotAsync(1);
            findSlotView(FoliateSlotRoleEnum.PreloadedPage)!.renderer!.setStyles('font-size: 32px');

            await coordinator.raisePreloadedPageAsync(1);

            expectNothingRaised();
        });

        it('foliate landing on another page than the one asked for', async () => {
            await openAtAsync(4, 4);
            findSlotView(FoliateSlotRoleEnum.Next)!.renderer!.goTo.mockResolvedValueOnce(undefined);

            await coordinator.raisePreloadedPageAsync(2);

            expectNothingRaised();
        });
    });

    describe('putting the page away', () => {
        it('takes both marks off at once, and settles after the second frame', async () => {
            await openAtAsync(4, 2);
            await raiseAsync(1);
            const preloadedPage = findSlotView(FoliateSlotRoleEnum.PreloadedPage)!;
            preloadedPage.renderer!.goTo.mockClear();
            const frames = new HeldFrames();

            const hiding = new SettledProbe(coordinator.hidePreloadedPageAsync());

            expect(coordinator.raisedView).toBeNull();
            expect(container.querySelector('[data-raised], [data-lowered]')).toBeNull();
            await settleAsync();
            await frames.runAsync();
            expect(hiding.isSettled).toBe(false);
            await frames.runAsync();
            expect(hiding.isSettled).toBe(true);
            // The second layout is nobody's to turn to: it stays where it is.
            expect(preloadedPage.renderer!.goTo).not.toHaveBeenCalled();
        });

        it.each([
            { role: FoliateSlotRoleEnum.Next, page: 4, pageOffset: 3, section: 5, left: 1 },
            { role: FoliateSlotRoleEnum.Prev, page: 1, pageOffset: -3, section: 3, left: 4 },
        ])('puts the $role slot back on the page a turn lands on', async ({ role, page, pageOffset, section, left }) => {
            await openAtAsync(4, page);
            await raiseAsync(pageOffset);

            await coordinator.hidePreloadedPageAsync();

            expect(findPlaceOf(findSlotView(role))).toEqual({ section, page: left });
        });

        it('with none raised, asks for no frame', async () => {
            await openAtAsync(4, 2);
            const frames = new HeldFrames();

            await coordinator.hidePreloadedPageAsync();

            expect(frames.count).toBe(0);
        });
    });

    describe('the second layout of the section in viewport', () => {
        it('is made once and used for every page of the section', async () => {
            await openAtAsync(4, 2);
            await raiseAsync(1);
            await coordinator.hidePreloadedPageAsync();
            const preloadedPage = findSlotView(FoliateSlotRoleEnum.PreloadedPage)!;

            await raiseAsync(2);

            expect(coordinator.raisedView).toBe(preloadedPage);
            expect(preloadedPage.renderer!.loads).toEqual([4]);
            expect(container.querySelectorAll('[data-slot="preloaded-page"]')).toHaveLength(1);
        });

        it('is waited for until two frames after it is laid out, when foliate has counted its pages again', async () => {
            await openAtAsync(4, 2);
            const frames = new HeldFrames();

            const waiting = new SettledProbe(coordinator.waitForPreloadedPageSlotAsync(1));

            await settleAsync();
            expect(findSlotView(FoliateSlotRoleEnum.PreloadedPage)!.renderer!.loads).toEqual([4]);
            await frames.runAsync();
            expect(waiting.isSettled).toBe(false);
            await frames.runAsync();
            expect(waiting.isSettled).toBe(true);
        });

        it('takes the reader\'s settings and is listed with the loaded documents', async () => {
            await openAtAsync(4, 2);
            await coordinator.waitForPreloadedPageSlotAsync(1);
            const { renderer } = findSlotView(FoliateSlotRoleEnum.PreloadedPage)!;

            coordinator.broadcastStyles('font-size: 20px');

            expect(renderer!.setStyles).toHaveBeenLastCalledWith('font-size: 20px');
            expect(coordinator.getAllLoadedContents().map(({ index }) => index)).toEqual([4, 3, 5, 4]);
        });

        it('takes the styles the root of the reader\'s own has got since, and is waited for until foliate has counted its pages again', async () => {
            await openAtAsync(4, 2);
            await coordinator.waitForPreloadedPageSlotAsync(1);
            const [activeRoot, preloadedPageRoot] = [FoliateSlotRoleEnum.Active, FoliateSlotRoleEnum.PreloadedPage]
                .map((role) => findSlotView(role)!.renderer!.getContents()[0].doc.documentElement);
            activeRoot.style.setProperty('padding-block-start', '0.6em', 'important');
            const frames = new HeldFrames();

            const waiting = new SettledProbe(coordinator.waitForPreloadedPageSlotAsync(1));
            await settleAsync();
            await frames.runAsync();
            expect(waiting.isSettled).toBe(false);
            await frames.runAsync();

            expect(waiting.isSettled).toBe(true);
            expect(preloadedPageRoot.style.cssText).toBe(activeRoot.style.cssText);
            const again = new SettledProbe(coordinator.waitForPreloadedPageSlotAsync(1));
            await settleAsync();
            expect(again.isSettled).toBe(true);
        });

        it('is the only one to take them: a neighbour is another section, with styles of its own', async () => {
            await openAtAsync(4, 4);
            const [activeRoot, nextRoot] = [FoliateSlotRoleEnum.Active, FoliateSlotRoleEnum.Next]
                .map((role) => findSlotView(role)!.renderer!.getContents()[0].doc.documentElement);
            activeRoot.style.setProperty('padding-block-start', '0.6em', 'important');

            await coordinator.waitForPreloadedPageSlotAsync(1);

            expect(nextRoot.style.cssText).not.toContain('0.6em');
        });

        it.each([FoliateSlotRoleEnum.Active, FoliateSlotRoleEnum.PreloadedPage])('takes no styles while the %s view has no document', async (role) => {
            await openAtAsync(4, 2);
            await coordinator.waitForPreloadedPageSlotAsync(1);
            jest.spyOn(findSlotView(role)!.renderer!, 'getContents').mockReturnValue([]);

            await expect(coordinator.waitForPreloadedPageSlotAsync(1)).resolves.toBeUndefined();
        });

        it('can be put away after another section has come into viewport', async () => {
            await openAtAsync(4, 2);
            await raiseAsync(1);
            const goTo = jest.spyOn(findSlotView(FoliateSlotRoleEnum.PreloadedPage)!.renderer!, 'goTo');
            goTo.mockClear();
            coordinator.notifyActiveSectionChanged(5);

            await expect(coordinator.hidePreloadedPageAsync()).resolves.toBeUndefined();

            expect(goTo).not.toHaveBeenCalled();
            expect(coordinator.raisedView).toBeNull();
        });

        it('stays while its section is in viewport, and goes once another one is', async () => {
            await openAtAsync(4, 2);
            await coordinator.waitForPreloadedPageSlotAsync(1);
            const preloadedPage = findSlotView(FoliateSlotRoleEnum.PreloadedPage)!;

            coordinator.notifyActiveSectionChanged(4);
            expect(preloadedPage.isConnected).toBe(true);

            coordinator.notifyActiveSectionChanged(5);
            expect(preloadedPage.isConnected).toBe(false);
            expect(preloadedPage.close).toHaveBeenCalledTimes(1);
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
            expect(findSlotView(FoliateSlotRoleEnum.PreloadedPage)).toBeNull();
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

            expect(warn).toHaveBeenCalledWith('[Preload] preloaded page spawn failed', loggerFailure);
            warn.mockRestore();
        });

        it('dropped while it loads, for another section, ends the wait', async () => {
            await openAtAsync(4, 2);
            const opening = new HeldPromise();
            coordinator.setBookOpener(async () => {
                await opening.promise;
                return new FoliateBookFake(layout);
            });
            const waiting = new SettledProbe(coordinator.waitForPreloadedPageSlotAsync(1));

            coordinator.notifyActiveSectionChanged(5);
            opening.release();
            await settleAsync();

            expect(waiting.isSettled).toBe(true);
            expect(findSlotView(FoliateSlotRoleEnum.PreloadedPage)).toBeNull();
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
            coordinator = new FoliatePreloadDataSource(container, staleColumnize, fixedLayout, new FoliateBookEntryDataSource());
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
            await coordinator.hidePreloadedPageAsync();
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
