import { FoliateBookEntryDataSource } from '@src/core/foliate/data/data_sources/FoliateBookEntryDataSource';
import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';
// `FoliatePreloadDataSource.swapToSectionAsync`: a READY preload slot holding the
// section asked for becomes the view in viewport and lands on the anchor;
// anything else leaves every slot as it was.

import { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';
import { FoliateStaleColumnizeDataSource } from '@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';
import { FoliateSlotRoleEnum } from '@src/core/foliate/domain/entities/FoliateSlotRoleEnum';
import { FoliateSlotStateEnum } from '@src/core/foliate/domain/entities/FoliateSlotStateEnum';
import {
    createFoliateViewFake,
    FoliateBookFake,
    FoliateBookLayout,
    FoliateSectionLayout,
    FoliateViewFake,
    holdFirstLoad,
    holdOpen,
    buildUniformLayout,
} from '../../../../support/FoliateViewFake';
import { RoleViews } from '../../../../support/RoleViews';
import { ReaderPlace } from '../../../../support/ReaderPlace';
import { UncaughtErrors } from '../../../../support/UncaughtErrors';
import { HeldViewLoad } from '../../../../support/HeldViewLoad';
import { readNextSlotState, readPrevSlotState } from '../../../../support/SlotStates';

const originalCreateElement = document.createElement.bind(document);
jest.spyOn(document, 'createElement').mockImplementation((tag: string) => (
    tag === 'foliate-view' ? createFoliateViewFake() : originalCreateElement(tag)
));

/** The `data-slot` of a view kept off-screen for the voice. */
const VOICE_SLOT_ROLE = 'voice';

/** Lets every queued microtask and timer callback run. */
async function settleAsync(): Promise<void> {
    for (let i = 0; i < 10; i++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

/** The anchor of paragraph `p<page>`, the one on page [page] of a section at the base layout. */
function buildParagraphOn(page: number): (doc: Document) => Element {
    return (doc: Document) => doc.getElementById(`p${page}`)!;
}

/** The anchor of the first character of paragraph `p<page>`. */
function buildRangeOn(page: number): (doc: Document) => Range {
    return (doc: Document) => {
        const range = doc.createRange();
        range.setStart(doc.getElementById(`p${page}`)!.firstChild!, 0);
        return range;
    };
}

describe('FoliatePreloadDataSource.swapToSectionAsync', () => {
    let container: HTMLElement;
    let coordinator: FoliatePreloadDataSource;
    let layout: FoliateBookLayout;

    /** The view in the slot [role]. */
    function findSlotView(role: FoliateSlotRoleEnum): FoliateViewFake {
        return container.querySelector(`[data-slot="${role}"]`) as FoliateViewFake;
    }

    /** Where a view stands: the section laid out and the page in view. */
    function findPlaceOf(view: FoliateViewFake): ReaderPlace {
        return new ReaderPlace(view.renderer!.index, view.renderer!.page);
    }

    /**
     * The active slot opens the book at [page] of [section], as the bridge
     * does, and both neighbours are preloaded to READY.
     */
    async function openAtAsync(section: number, page: number): Promise<void> {
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        await active.open(new FoliateBookFake(layout));
        await active.renderer!.goTo({ index: section, anchor: buildParagraphOn(page) });
        coordinator.notifyActiveSectionChanged(section);
        await coordinator.startPreloadPrevAsync(section);
        await coordinator.startPreloadNextAsync(section);
    }

    beforeEach(() => {
        layout = buildUniformLayout(10, 4);
        container = document.createElement('div');
        document.body.appendChild(container);
        coordinator = new FoliatePreloadDataSource(container, new FoliateStaleColumnizeDataSource(), new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource()), new FoliateBookEntryDataSource());
        coordinator.setBookOpener(async () => new FoliateBookFake(layout));
    });

    afterEach(() => {
        container.remove();
    });

    it('takes over the next slot holding the section and lands on the anchor\'s page, '
        + 'without laying the section out again', async () => {
        await openAtAsync(4, 4);
        const oldActive = findSlotView(FoliateSlotRoleEnum.Active);
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const nextDoc = next.renderer!.getContents()[0].doc;

        await expect(coordinator.swapToSectionAsync(5, buildRangeOn(1))).resolves.toBe(true);

        expect(coordinator.activeView).toBe(next);
        expect(findPlaceOf(next)).toEqual({ section: 5, page: 1 });
        expect(next.renderer!.getContents()[0].doc).toBe(nextDoc);
        expect(next.renderer!.loads).toEqual([5]);
        expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(oldActive);
        expect(findPlaceOf(oldActive)).toEqual({ section: 4, page: 4 });
    });

    it('lands on the page of an anchor inside the section, not where the slot stood', async () => {
        await openAtAsync(4, 4);
        const next = findSlotView(FoliateSlotRoleEnum.Next);

        await expect(coordinator.swapToSectionAsync(5, buildParagraphOn(3))).resolves.toBe(true);

        expect(coordinator.activeView).toBe(next);
        expect(findPlaceOf(next)).toEqual({ section: 5, page: 3 });
        expect(next.renderer!.loads).toEqual([5]);
    });

    it('takes over the prev slot holding the section and lands on the anchor\'s page, '
        + 'not the last page the slot was preloaded at', async () => {
        await openAtAsync(4, 1);
        const oldActive = findSlotView(FoliateSlotRoleEnum.Active);
        const prev = findSlotView(FoliateSlotRoleEnum.Prev);
        expect(findPlaceOf(prev)).toEqual({ section: 3, page: 4 });

        await expect(coordinator.swapToSectionAsync(3, buildParagraphOn(2))).resolves.toBe(true);

        expect(coordinator.activeView).toBe(prev);
        expect(findPlaceOf(prev)).toEqual({ section: 3, page: 2 });
        expect(prev.renderer!.loads).toEqual([3]);
        expect(findSlotView(FoliateSlotRoleEnum.Next)).toBe(oldActive);
        expect(findPlaceOf(oldActive)).toEqual({ section: 4, page: 1 });
    });

    it('the section in view is no slot\'s: nothing is swapped', async () => {
        await openAtAsync(4, 2);
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        const prev = findSlotView(FoliateSlotRoleEnum.Prev);
        const next = findSlotView(FoliateSlotRoleEnum.Next);

        await expect(coordinator.swapToSectionAsync(4, buildParagraphOn(3))).resolves.toBe(false);

        expect(coordinator.activeView).toBe(active);
        expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(prev);
        expect(findSlotView(FoliateSlotRoleEnum.Next)).toBe(next);
        expect(findPlaceOf(active)).toEqual({ section: 4, page: 2 });
    });

    it('a slot left mid-section by an earlier takeover lands on the anchor, '
        + 'not on the page it was left at', async () => {
        await openAtAsync(4, 4);
        const view5 = findSlotView(FoliateSlotRoleEnum.Next);
        await coordinator.swapToSectionAsync(5, buildParagraphOn(3));
        await coordinator.swapToSectionAsync(4, buildParagraphOn(4));
        expect(findSlotView(FoliateSlotRoleEnum.Next)).toBe(view5);
        expect(findPlaceOf(view5)).toEqual({ section: 5, page: 3 });

        function readStart(): number {
            return 0;
        }

        await expect(coordinator.swapToSectionAsync(5, readStart)).resolves.toBe(true);

        expect(coordinator.activeView).toBe(view5);
        expect(findPlaceOf(view5)).toEqual({ section: 5, page: 1 });
        expect(view5.renderer!.loads).toEqual([5]);
        expect(view5.renderer!.goTo).toHaveBeenLastCalledWith({ index: 5, anchor: readStart });
        const [{ anchor }] = view5.renderer!.goTo.mock.calls[view5.renderer!.goTo.mock.calls.length - 1];
        expect(anchor()).toBe(0);
    });

    it('no section to take over — past the book\'s last section — swaps nothing and turns no view',
        async () => {
            await openAtAsync(4, 4);
            const views = [findSlotView(FoliateSlotRoleEnum.Active), findSlotView(FoliateSlotRoleEnum.Prev), findSlotView(FoliateSlotRoleEnum.Next)];
            for (const view of views) {
                view.renderer!.goTo.mockClear();
            }
            const flips = views.map((view) => jest.spyOn(view, 'setAttribute'));

            await expect(coordinator.swapToSectionAsync(null, () => 0)).resolves.toBe(false);

            expect(coordinator.activeView).toBe(views[0]);
            expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(views[1]);
            expect(findSlotView(FoliateSlotRoleEnum.Next)).toBe(views[2]);
            for (const view of views) {
                expect(view.renderer!.goTo).not.toHaveBeenCalled();
            }
            for (const flip of flips) {
                expect(flip).not.toHaveBeenCalled();
            }
        });

    it('going back, a slot left mid-section lands on the last page when the anchor '
        + 'is the end of the section', async () => {
        await openAtAsync(4, 1);
        const view3 = findSlotView(FoliateSlotRoleEnum.Prev);
        await coordinator.swapToSectionAsync(3, buildParagraphOn(2));
        await coordinator.swapToSectionAsync(4, buildParagraphOn(1));
        expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(view3);
        expect(findPlaceOf(view3)).toEqual({ section: 3, page: 2 });

        await expect(coordinator.swapToSectionAsync(3, () => 1)).resolves.toBe(true);

        expect(coordinator.activeView).toBe(view3);
        expect(findPlaceOf(view3)).toEqual({ section: 3, page: 4 });
    });

    it('a section neither slot holds swaps nothing, and every slot stays where it was', async () => {
        await openAtAsync(4, 4);
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        const prev = findSlotView(FoliateSlotRoleEnum.Prev);
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const flips = [active, prev, next].map((view) => jest.spyOn(view, 'setAttribute'));

        await expect(coordinator.swapToSectionAsync(6, buildParagraphOn(2))).resolves.toBe(false);

        expect(coordinator.activeView).toBe(active);
        expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(prev);
        expect(findSlotView(FoliateSlotRoleEnum.Next)).toBe(next);
        expect(findPlaceOf(active)).toEqual({ section: 4, page: 4 });
        expect(findPlaceOf(prev)).toEqual({ section: 3, page: 4 });
        expect(findPlaceOf(next)).toEqual({ section: 5, page: 1 });
        expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        for (const flip of flips) {
            expect(flip).not.toHaveBeenCalled();
        }
    });

    it('a next slot never preloaded swaps nothing', async () => {
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        await active.open(new FoliateBookFake(layout));
        await active.renderer!.goTo({ index: 4, anchor: buildParagraphOn(4) });
        coordinator.notifyActiveSectionChanged(4);

        await expect(coordinator.swapToSectionAsync(5, buildParagraphOn(1))).resolves.toBe(false);

        expect(coordinator.activeView).toBe(active);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
        expect(findPlaceOf(active)).toEqual({ section: 4, page: 4 });
    });

    it('a next slot still loading the section swaps nothing and keeps loading', async () => {
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        await active.open(new FoliateBookFake(layout));
        await active.renderer!.goTo({ index: 4, anchor: buildParagraphOn(4) });
        coordinator.notifyActiveSectionChanged(4);
        coordinator.setBookOpener(() => new Promise<FoliateBookFake>(() => undefined));
        // Its book never opens: the slot stays LOADING for the rest of the test.
        coordinator.startPreloadNextAsync(4).catch(() => undefined);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);

        await expect(coordinator.swapToSectionAsync(5, buildParagraphOn(1))).resolves.toBe(false);

        expect(coordinator.activeView).toBe(active);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);
        expect(findPlaceOf(active)).toEqual({ section: 4, page: 4 });
    });

    it('a slot discarded since it was preloaded swaps nothing', async () => {
        await openAtAsync(4, 4);
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        await active.renderer!.goTo({ index: 8, anchor: buildParagraphOn(1) });
        coordinator.notifyActiveSectionChanged(8);
        await active.renderer!.goTo({ index: 4, anchor: buildParagraphOn(4) });
        coordinator.notifyActiveSectionChanged(4);

        await expect(coordinator.swapToSectionAsync(5, buildParagraphOn(1))).resolves.toBe(false);

        expect(coordinator.activeView).toBe(active);
        expect(next.close).toHaveBeenCalledTimes(1);
        expect(next.isConnected).toBe(false);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
    });

    it('past a section out of the reading order, the next slot holds the next linear '
        + 'section and is taken over for it, not for the skipped one', async () => {
        layout = new FoliateBookLayout([new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4),
                new FoliateSectionLayout(4, 'no'), new FoliateSectionLayout(4), new FoliateSectionLayout(4)], false);
        await openAtAsync(4, 4);
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        expect(findPlaceOf(next)).toEqual({ section: 6, page: 1 });

        await expect(coordinator.swapToSectionAsync(5, () => 0)).resolves.toBe(false);
        expect(findSlotView(FoliateSlotRoleEnum.Next)).toBe(next);

        await expect(coordinator.swapToSectionAsync(6, () => 0)).resolves.toBe(true);
        expect(coordinator.activeView).toBe(next);
        expect(findPlaceOf(next)).toEqual({ section: 6, page: 1 });
    });

    it('after a takeover the old section stays READY in the slot behind, the slot past it '
        + 'is discarded, and the section after the new one is preloaded', async () => {
        await openAtAsync(4, 4);
        const oldActive = findSlotView(FoliateSlotRoleEnum.Active);
        const oldPrev = findSlotView(FoliateSlotRoleEnum.Prev);
        const oldActiveDoc = oldActive.renderer!.getContents()[0].doc;

        await coordinator.swapToSectionAsync(5, buildParagraphOn(2));
        await settleAsync();

        expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(oldActive);
        expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        expect(oldActive.renderer!.getContents()[0].doc).toBe(oldActiveDoc);
        expect(oldPrev.close).toHaveBeenCalledTimes(1);
        expect(oldPrev.isConnected).toBe(false);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        expect(findPlaceOf(findSlotView(FoliateSlotRoleEnum.Next))).toEqual({ section: 6, page: 1 });
        expect(coordinator.getAllLoadedContents().map(({ index }) => index)).toEqual([5, 4, 6]);
    });

    it('after a takeover going back the old section stays READY in the slot ahead, the slot '
        + 'past it is discarded, and the section before the new one is preloaded', async () => {
        await openAtAsync(4, 1);
        const oldActive = findSlotView(FoliateSlotRoleEnum.Active);
        const oldPrev = findSlotView(FoliateSlotRoleEnum.Prev);
        const oldNext = findSlotView(FoliateSlotRoleEnum.Next);
        const oldActiveDoc = oldActive.renderer!.getContents()[0].doc;

        await coordinator.swapToSectionAsync(3, buildParagraphOn(2));

        // The section before the new one starts preloading at once, into a fresh prev slot.
        const freshPrev = findSlotView(FoliateSlotRoleEnum.Prev);
        expect(freshPrev).not.toBe(oldPrev);
        expect(freshPrev).not.toBe(oldActive);
        expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);

        await settleAsync();

        expect(coordinator.activeView).toBe(oldPrev);
        expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(freshPrev);
        expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        expect(findPlaceOf(freshPrev)).toEqual({ section: 2, page: 4 });
        expect(freshPrev.renderer!.loads).toEqual([2]);
        expect(findSlotView(FoliateSlotRoleEnum.Next)).toBe(oldActive);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        expect(findPlaceOf(oldActive)).toEqual({ section: 4, page: 1 });
        expect(oldActive.renderer!.loads).toEqual([4]);
        expect(oldActive.renderer!.getContents()[0].doc).toBe(oldActiveDoc);
        expect(oldActive.open).toHaveBeenCalledTimes(1);
        expect(oldNext.close).toHaveBeenCalledTimes(1);
        expect(oldNext.isConnected).toBe(false);
        expect(coordinator.getAllLoadedContents().map(({ index }) => index)).toEqual([3, 2, 4]);
    });

    it('the view that was active is closed, then removed, once later takeovers discard it', async () => {
        await openAtAsync(4, 4);
        const firstActive = findSlotView(FoliateSlotRoleEnum.Active);
        const order: string[] = [];
        const realClose = firstActive.close.getMockImplementation();
        firstActive.close.mockImplementation((...args: Array<unknown>) => {
            order.push('close');
            return realClose?.(...args);
        });
        const realRemove = firstActive.remove.bind(firstActive);
        jest.spyOn(firstActive, 'remove').mockImplementation(() => {
            order.push('remove');
            realRemove();
        });

        await coordinator.swapToSectionAsync(5, buildParagraphOn(1));
        await settleAsync();
        expect(findSlotView(FoliateSlotRoleEnum.Prev)).toBe(firstActive);
        expect(order).toEqual([]);
        await coordinator.swapToSectionAsync(6, buildParagraphOn(1));
        await settleAsync();

        expect(firstActive.close).toHaveBeenCalledTimes(1);
        expect(firstActive.isConnected).toBe(false);
        expect(order).toEqual(['close', 'remove']);
    });

    // ── A slot discarded while its section is still loading ──
    //
    // foliate's `View.close()` throws on a view opened whose first section
    // has not been laid out (`Paginator.destroy`). Such a slot leaves its
    // role at once and is closed only once that load has ended.

    /** The views the coordinator holds in each role. */
    function listRoleViews(): RoleViews {
        const slots = coordinator as any;
        return new RoleViews(slots._activeSlot.view, slots._prevSlot.view, slots._nextSlot.view);
    }

    /** Every `unhandledrejection` reason and every error a listener throws on a target whose document has a window (an element in `document`, `document`, `window`), from now on. */
    function collectUncaught(): UncaughtErrors {
        return new UncaughtErrors();
    }

    /**
     * The active slot opens the book at [page] of [section] with both
     * neighbours preloading; the first load of the [held] neighbour stays on
     * its way, and the other one finishes. Returns the held view and its release.
     */
    async function openWithLoadingAsync(
        section: number,
        page: number,
        held: FoliateSlotRoleEnum,
    ): Promise<HeldViewLoad> {
        const view = findSlotView(held);
        const release = holdFirstLoad(view);
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        await active.open(new FoliateBookFake(layout));
        await active.renderer!.goTo({ index: section, anchor: buildParagraphOn(page) });
        coordinator.notifyActiveSectionChanged(section);
        coordinator.startPreloadPrevAsync(section).catch(() => undefined);
        coordinator.startPreloadNextAsync(section).catch(() => undefined);
        await settleAsync();
        expect(view.renderer!.goTo).toHaveBeenCalledTimes(1);
        expect(view.renderer!.loads).toEqual([]);
        return new HeldViewLoad(view, release);
    }

    it('a slot discarded while its section loads is closed only once the load has ended, '
        + 'and its side preloads again', async () => {
        const { view: loading, release } = await openWithLoadingAsync(4, 4, FoliateSlotRoleEnum.Next);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);
        const uncaught = collectUncaught();
        const active = findSlotView(FoliateSlotRoleEnum.Active);

        await active.renderer!.goTo({ index: 8, anchor: buildParagraphOn(1) });
        expect(() => coordinator.notifyActiveSectionChanged(8)).not.toThrow();

        const roles = listRoleViews();
        expect(roles.next).not.toBe(loading);
        expect(roles.prev).not.toBe(loading);
        expect(roles.active).toBe(active);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
        expect(loading.getAttribute('data-slot')).not.toBe('active');
        expect(loading.isConnected).toBe(true);
        expect(loading.close).not.toHaveBeenCalled();

        release();
        await settleAsync();

        expect(loading.close).toHaveBeenCalledTimes(1);
        expect(loading.isConnected).toBe(false);
        await coordinator.startPreloadNextAsync(8);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        expect(findPlaceOf(listRoleViews().next)).toEqual({ section: 9, page: 1 });
        uncaught.stop();
        expect(uncaught.errors).toEqual([]);
    });

    it('a slot discarded while its section loads, whose load then fails, is removed without '
        + 'being closed and leaves no unhandled rejection', async () => {
        const { view: loading, release } = await openWithLoadingAsync(4, 4, FoliateSlotRoleEnum.Next);
        const uncaught = collectUncaught();
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        await active.renderer!.goTo({ index: 8, anchor: buildParagraphOn(1) });
        expect(() => coordinator.notifyActiveSectionChanged(8)).not.toThrow();
        expect(loading.isConnected).toBe(true);

        release(new Error('section refused'));
        await settleAsync();

        expect(loading.close).not.toHaveBeenCalled();
        expect(loading.renderer!.destroy).not.toHaveBeenCalled();
        expect(loading.isConnected).toBe(false);
        expect(listRoleViews().next).not.toBe(loading);
        await coordinator.startPreloadNextAsync(8);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        uncaught.stop();
        expect(uncaught.errors).toEqual([]);
    });

    it('a takeover discarding the slot on the far side while its section loads returns true, '
        + 'rotates every role, and closes that slot only once its load has ended', async () => {
        const { view: loading, release } = await openWithLoadingAsync(4, 4, FoliateSlotRoleEnum.Prev);
        expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        const uncaught = collectUncaught();
        const oldActive = findSlotView(FoliateSlotRoleEnum.Active);
        const oldNext = listRoleViews().next;

        await expect(coordinator.swapToSectionAsync(5, buildParagraphOn(2))).resolves.toBe(true);

        const roles = listRoleViews();
        expect(roles.active).toBe(oldNext);
        expect(roles.prev).toBe(oldActive);
        expect(roles.next).not.toBe(loading);
        expect(coordinator.activeView).toBe(oldNext);
        expect(roles.active.getAttribute('data-slot')).toBe('active');
        expect(roles.prev.getAttribute('data-slot')).toBe('prev');
        expect(roles.next.getAttribute('data-slot')).toBe('next');
        expect(findPlaceOf(oldNext)).toEqual({ section: 5, page: 2 });
        expect(loading.getAttribute('data-slot')).not.toBe('active');
        expect(loading.isConnected).toBe(true);
        expect(loading.close).not.toHaveBeenCalled();

        release();
        await settleAsync();

        expect(loading.close).toHaveBeenCalledTimes(1);
        expect(loading.isConnected).toBe(false);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        expect(findPlaceOf(listRoleViews().next)).toEqual({ section: 6, page: 1 });
        expect(coordinator.getAllLoadedContents().map(({ index }) => index)).toEqual([5, 4, 6]);
        uncaught.stop();
        expect(uncaught.errors).toEqual([]);
    });

    it.each([
        [FoliateSlotRoleEnum.Next, 4, { section: 5, page: 1 }],
        [FoliateSlotRoleEnum.Prev, 1, { section: 3, page: 4 }],
    ] as const)('a %s preload whose section fails to load leaves its side to a fresh off-screen slot '
        + 'ready to preload again, removes the failed view without closing it, and rejects nothing', async (
        role,
        page,
        preloaded,
    ) => {
        const failed = findSlotView(role);
        const release = holdFirstLoad(failed);
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        await active.open(new FoliateBookFake(layout));
        await active.renderer!.goTo({ index: 4, anchor: buildParagraphOn(page) });
        coordinator.notifyActiveSectionChanged(4);
        const uncaught = collectUncaught();
        function findStateOf(): string {
            return role === FoliateSlotRoleEnum.Next
                ? readNextSlotState(coordinator)
                : readPrevSlotState(coordinator);
        }
        function preloadAsync(): Promise<void> {
            return role === FoliateSlotRoleEnum.Next
                ? coordinator.startPreloadNextAsync(4)
                : coordinator.startPreloadPrevAsync(4);
        }
        const preload = preloadAsync();
        await settleAsync();
        expect(findStateOf()).toBe(FoliateSlotStateEnum.Loading);

        release(new Error('section refused'));

        await expect(preload).resolves.toBeUndefined();
        await settleAsync();
        expect(failed.close).not.toHaveBeenCalled();
        expect(failed.renderer!.destroy).not.toHaveBeenCalled();
        expect(failed.isConnected).toBe(false);
        const fresh = listRoleViews()[role];
        expect(fresh).not.toBe(failed);
        expect(fresh.getAttribute('data-slot')).toBe(role);
        expect(fresh.isConnected).toBe(true);
        expect(listRoleViews().active).toBe(active);
        expect(findStateOf()).toBe(FoliateSlotStateEnum.Idle);
        await preloadAsync();
        expect(findStateOf()).toBe(FoliateSlotStateEnum.Ready);
        expect(listRoleViews()[role]).toBe(fresh);
        expect(findPlaceOf(fresh)).toEqual(preloaded);
        uncaught.stop();
        expect(uncaught.errors).toEqual([]);
    });

    it.each([
        [FoliateSlotRoleEnum.Next, 4, { section: 9, page: 1 }],
        [FoliateSlotRoleEnum.Prev, 1, { section: 7, page: 4 }],
    ] as const)('a %s load that fails after its slot was discarded and replaced leaves the slot '
        + 'now on that side as it was, and only removes the failed view', async (role, page, preloaded) => {
        const { view: failed, release } = await openWithLoadingAsync(4, page, role);
        const uncaught = collectUncaught();
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        await active.renderer!.goTo({ index: 8, anchor: buildParagraphOn(page) });
        coordinator.notifyActiveSectionChanged(8);
        if (role === FoliateSlotRoleEnum.Next) {
            await coordinator.startPreloadNextAsync(8);
        } else {
            await coordinator.startPreloadPrevAsync(8);
        }
        const replacement = listRoleViews()[role];
        function findStateOf(): string {
            return role === FoliateSlotRoleEnum.Next
                ? readNextSlotState(coordinator)
                : readPrevSlotState(coordinator);
        }
        expect(replacement).not.toBe(failed);
        expect(findStateOf()).toBe(FoliateSlotStateEnum.Ready);
        expect(findPlaceOf(replacement)).toEqual(preloaded);

        release(new Error('section refused'));
        await settleAsync();

        expect(listRoleViews()[role]).toBe(replacement);
        expect(findStateOf()).toBe(FoliateSlotStateEnum.Ready);
        expect(findPlaceOf(replacement)).toEqual(preloaded);
        expect(replacement.renderer!.loads).toEqual([preloaded.section]);
        expect(replacement.getAttribute('data-slot')).toBe(role);
        expect(replacement.isConnected).toBe(true);
        expect(replacement.close).not.toHaveBeenCalled();
        expect(failed.isConnected).toBe(false);
        expect(failed.close).not.toHaveBeenCalled();
        expect(failed.renderer!.destroy).not.toHaveBeenCalled();
        uncaught.stop();
        expect(uncaught.errors).toEqual([]);
    });

    it('a slot discarded while its view is still opening the book is never turned or made READY, '
        + 'is removed without being closed, and its side preloads again', async () => {
        const opening = findSlotView(FoliateSlotRoleEnum.Next);
        const release = holdOpen(opening);
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        await active.open(new FoliateBookFake(layout));
        await active.renderer!.goTo({ index: 4, anchor: buildParagraphOn(4) });
        coordinator.notifyActiveSectionChanged(4);
        const uncaught = collectUncaught();
        const preload = coordinator.startPreloadNextAsync(4);
        await settleAsync();
        const discardedSlot = (coordinator as any)._nextSlot;
        expect(discardedSlot.view).toBe(opening);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);
        expect(opening.open).toHaveBeenCalledTimes(1);
        expect(opening.renderer).toBeNull();

        await active.renderer!.goTo({ index: 8, anchor: buildParagraphOn(1) });
        expect(() => coordinator.notifyActiveSectionChanged(8)).not.toThrow();
        expect(listRoleViews().next).not.toBe(opening);

        release();
        await expect(preload).resolves.toBeUndefined();
        await settleAsync();

        expect(opening.renderer!.goTo).not.toHaveBeenCalled();
        expect(opening.renderer!.loads).toEqual([]);
        expect(discardedSlot.state).not.toBe(FoliateSlotStateEnum.Ready);
        expect(opening.close).not.toHaveBeenCalled();
        expect(opening.isConnected).toBe(false);
        await coordinator.startPreloadNextAsync(8);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        expect(findPlaceOf(listRoleViews().next)).toEqual({ section: 9, page: 1 });
        uncaught.stop();
        expect(uncaught.errors).toEqual([]);
    });

    // ── Settings broadcast before a slot preloads ──

    /**
     * The active slot opens at [page] of section 4, and the [role] slot
     * preloads its neighbour; returns that slot's renderer.
     */
    async function preloadAfterBroadcastAsync(role: FoliateSlotRoleEnum, page: number) {
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        await active.open(new FoliateBookFake(layout));
        await active.renderer!.goTo({ index: 4, anchor: buildParagraphOn(page) });
        coordinator.notifyActiveSectionChanged(4);
        if (role === FoliateSlotRoleEnum.Next) {
            await coordinator.startPreloadNextAsync(4);
        } else {
            await coordinator.startPreloadPrevAsync(4);
        }
        return findSlotView(role).renderer!;
    }

    /** The order of [mock]'s first call among every mock call of the test. */
    function findFirstCallOrder(mock: jest.Mock): number {
        return mock.mock.invocationCallOrder[0];
    }

    it.each([
        [FoliateSlotRoleEnum.Next, 4, { section: 5, page: 1 }],
        [FoliateSlotRoleEnum.Prev, 1, { section: 3, page: 3 }],
    ] as const)('a %s slot preloading after the reader\'s settings were broadcast lays its section out '
        + 'with those settings: styles, inline size and column count are set before it is turned to', async (
        role,
        page,
        landing,
    ) => {
        const css = 'body { font-size: 24px !important; }';
        coordinator.broadcastStyles(css);
        coordinator.broadcastMaxInlineSize('720px');
        coordinator.broadcastColumnCount(2);

        const renderer = await preloadAfterBroadcastAsync(role, page);

        expect(renderer.setStyles.mock.calls).toEqual([[css]]);
        expect(renderer.setAttribute.mock.calls).toEqual([
            ['max-inline-size', '720px'],
            ['max-column-count', '2'],
        ]);
        const turnedAt = findFirstCallOrder(renderer.goTo);
        expect(findFirstCallOrder(renderer.setStyles)).toBeLessThan(turnedAt);
        expect(findFirstCallOrder(renderer.setAttribute)).toBeLessThan(turnedAt);
        // 4 pages at 16 px in one column are 3 at 24 px in two.
        expect(renderer.textPages).toBe(3);
        expect({ section: renderer.index, page: renderer.page }).toEqual(landing);
        expect(renderer.loads).toEqual([landing.section]);
    });

    it.each([
        ['styles', (coordinator: FoliatePreloadDataSource) => coordinator.broadcastStyles('body { font-size: 24px !important; }'),
            [['body { font-size: 24px !important; }']], []],
        ['the inline size', (coordinator: FoliatePreloadDataSource) => coordinator.broadcastMaxInlineSize('720px'),
            [], [['max-inline-size', '720px']]],
        ['the column count', (coordinator: FoliatePreloadDataSource) => coordinator.broadcastColumnCount(2),
            [], [['max-column-count', '2']]],
    ] as const)('a next slot preloading after only %s was broadcast is set that one alone', async (
        _label,
        broadcast,
        styles,
        attributes,
    ) => {
        broadcast(coordinator);

        const renderer = await preloadAfterBroadcastAsync(FoliateSlotRoleEnum.Next, 4);

        expect(renderer.setStyles.mock.calls).toEqual(styles);
        expect(renderer.setAttribute.mock.calls).toEqual(attributes);
        expect(renderer.loads).toEqual([5]);
    });

    it.each([
        [FoliateSlotRoleEnum.Next, 4, { section: 5, page: 1 }],
        [FoliateSlotRoleEnum.Prev, 1, { section: 3, page: 4 }],
    ] as const)('a %s slot preloading with no settings broadcast is set nothing and keeps the base layout', async (
        role,
        page,
        landing,
    ) => {
        const renderer = await preloadAfterBroadcastAsync(role, page);

        expect(renderer.setStyles).not.toHaveBeenCalled();
        expect(renderer.setAttribute).not.toHaveBeenCalled();
        expect(renderer.textPages).toBe(4);
        expect({ section: renderer.index, page: renderer.page }).toEqual(landing);
    });

    // ── Bringing the reader back to the section a read-aloud voice reads ──
    //
    // N is the section the voice reads; N+1 the one after it. A view kept
    // off-screen for the voice is brought into view as it stands, never laid
    // out again in the view in viewport.

    describe('a takeover of a view kept for the voice', () => {
        /** The views kept off-screen for the voice now. */
        function findVoiceViews(): Array<FoliateViewFake> {
            return Array.from(container.querySelectorAll<FoliateViewFake>(`[data-slot="${VOICE_SLOT_ROLE}"]`));
        }

        /** The reader turns into [section], held by the prev or the next slot, and its neighbour preloads. */
        async function swapToAsync(section: number): Promise<void> {
            await expect(coordinator.swapToSectionAsync(section, () => 0)).resolves.toBe(true);
            await settleAsync();
        }

        /** Every `load` [view] fires from now on, as the bridge's listeners take it. */
        function collectLoads(view: FoliateViewFake): Array<unknown> {
            const loads: Array<unknown> = [];
            view.addEventListener('load', (e: Event) => {
                loads.push((e as CustomEvent).detail);
            });
            return loads;
        }

        it('the voice\'s section kept off-screen is brought into view as it stands, the one after it '
            + 'becomes next, and the slots around the reader are let go', async () => {
            await openAtAsync(4, 2);
            coordinator.followVoiceSection(4);
            const view4 = findSlotView(FoliateSlotRoleEnum.Active);
            const view5 = findSlotView(FoliateSlotRoleEnum.Next);
            await swapToAsync(5);
            await swapToAsync(6);
            await swapToAsync(7);
            const { active: view7, prev: view6, next: view8 } = listRoleViews();
            expect(findVoiceViews()).toHaveLength(2);
            const doc4 = view4.renderer!.getContents()[0].doc;
            const loads = collectLoads(view4);
            const rendersBefore = view4.renderer!.render.mock.calls.length;

            await expect(coordinator.swapToSectionAsync(4, buildParagraphOn(3))).resolves.toBe(true);
            await settleAsync();

            expect(coordinator.activeView).toBe(view4);
            expect(view4.getAttribute('data-slot')).toBe('active');
            expect(findPlaceOf(view4)).toEqual({ section: 4, page: 3 });
            expect(view4.renderer!.loads).toEqual([4]);
            expect(view4.renderer!.getContents()[0].doc).toBe(doc4);
            expect(view7.renderer!.goTo).not.toHaveBeenCalledWith(expect.objectContaining({ index: 4 }));
            expect(view7.renderer!.loads).toEqual([7]);
            expect(loads).toEqual([{ doc: doc4, index: 4 }]);
            expect(view4.renderer!.render.mock.calls.length).toBe(rendersBefore + 1);
            const roles = listRoleViews();
            expect(roles.next).toBe(view5);
            expect(view5.getAttribute('data-slot')).toBe('next');
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
            expect([view6, view7, view8]).not.toContain(roles.prev);
            for (const view of [view6, view7, view8]) {
                expect(view.close).toHaveBeenCalledTimes(1);
                expect(view.isConnected).toBe(false);
            }
            expect(findVoiceViews()).toEqual([]);
            expect(container.querySelectorAll('[data-slot="temporary"]')).toHaveLength(0);
        });

        it('a view the reader stood beside that is adjacent to the voice\'s section stays beside it on '
            + 'the matching side', async () => {
            await openAtAsync(4, 2);
            coordinator.followVoiceSection(4);
            const view4 = findSlotView(FoliateSlotRoleEnum.Active);
            const view5 = findSlotView(FoliateSlotRoleEnum.Next);
            await swapToAsync(5);
            await swapToAsync(6);
            const { active: view6, prev, next: view7 } = listRoleViews();
            expect(prev).toBe(view5);
            expect(findVoiceViews()).toEqual([view4]);

            await expect(coordinator.swapToSectionAsync(4, buildParagraphOn(1))).resolves.toBe(true);
            await settleAsync();

            expect(coordinator.activeView).toBe(view4);
            expect(findPlaceOf(view4)).toEqual({ section: 4, page: 1 });
            expect(view4.renderer!.loads).toEqual([4]);
            expect(listRoleViews().next).toBe(view5);
            expect(view5.getAttribute('data-slot')).toBe('next');
            expect(view5.renderer!.loads).toEqual([5]);
            for (const view of [view6, view7]) {
                expect(view.close).toHaveBeenCalledTimes(1);
                expect(view.isConnected).toBe(false);
            }
            expect(findVoiceViews()).toEqual([]);
        });

        it('a turn into the voice\'s section takes the view kept for the voice of the section after it as '
            + 'next, laying that section out no second time', async () => {
            await openAtAsync(6, 1);
            coordinator.followVoiceSection(6);
            const view7 = findSlotView(FoliateSlotRoleEnum.Next);
            // Turning back to 5 leaves 7 behind, kept for the voice.
            await swapToAsync(5);
            expect(findVoiceViews()).toEqual([view7]);
            const view6 = listRoleViews().next;

            await swapToAsync(6);

            expect(coordinator.activeView).toBe(view6);
            expect(listRoleViews().next).toBe(view7);
            expect(view7.getAttribute('data-slot')).toBe('next');
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
            expect(view7.renderer!.loads).toEqual([7]);
            expect(view7.close).not.toHaveBeenCalled();
            const viewsHolding7 = (Array.from(container.children) as Array<FoliateViewFake>)
                .filter((view) => view.renderer?.loads.includes(7) ?? false);
            expect(viewsHolding7).toEqual([view7]);
            expect(findVoiceViews()).toEqual([]);
        });

        /**
         * The reader stands at [section] with no neighbour preloaded, the
         * voice reads [voice], and a read has laid [voice] out in a view kept
         * for it.
         */
        async function openWithVoiceViewAsync(section: number, voice: number): Promise<FoliateViewFake> {
            const active = findSlotView(FoliateSlotRoleEnum.Active);
            await active.open(new FoliateBookFake(layout));
            await active.renderer!.goTo({ index: section, anchor: buildParagraphOn(1) });
            coordinator.notifyActiveSectionChanged(section);
            coordinator.followVoiceSection(voice);
            await coordinator.readLaidOutSectionAsync(voice, () => undefined);
            const [kept] = findVoiceViews();
            return kept;
        }

        describe('a pull back preloads only an empty next slot at once', () => {
            it('a pull back to an earlier section preloads the one after it at once into the empty next '
                + 'slot, and leaves the prev slot to the page trigger', async () => {
                const view4 = await openWithVoiceViewAsync(7, 4);

                await expect(coordinator.swapToSectionAsync(4, buildParagraphOn(1))).resolves.toBe(true);

                expect(coordinator.activeView).toBe(view4);
                expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);
                await settleAsync();
                expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
                expect(findPlaceOf(listRoleViews().next)).toEqual({ section: 5, page: 1 });
                expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
                const prev = listRoleViews().prev;
                expect(prev.open).not.toHaveBeenCalled();

                await coordinator.startPreloadPrevAsync(4);

                expect(listRoleViews().prev).toBe(prev);
                expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
                expect(findPlaceOf(prev)).toEqual({ section: 3, page: 4 });
            });

            it('a pull back whose next side is held already starts no preload at once: the prev slot '
                + 'waits for the page trigger', async () => {
                await openAtAsync(4, 2);
                coordinator.followVoiceSection(4);
                const view4 = findSlotView(FoliateSlotRoleEnum.Active);
                const view5 = findSlotView(FoliateSlotRoleEnum.Next);
                await swapToAsync(5);
                await swapToAsync(6);

                await expect(coordinator.swapToSectionAsync(4, buildParagraphOn(1))).resolves.toBe(true);
                await settleAsync();

                expect(coordinator.activeView).toBe(view4);
                expect(listRoleViews().next).toBe(view5);
                expect(view5.renderer!.loads).toEqual([5]);
                expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
                const prev = listRoleViews().prev;
                expect(prev.open).not.toHaveBeenCalled();

                await coordinator.startPreloadPrevAsync(4);

                expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
                expect(findPlaceOf(prev)).toEqual({ section: 3, page: 4 });
            });
        });

        it('a pull forward to a later section preloads the one after it at once, and leaves the prev '
            + 'slot to the page trigger', async () => {
            const view4 = await openWithVoiceViewAsync(2, 4);

            await expect(coordinator.swapToSectionAsync(4, buildParagraphOn(1))).resolves.toBe(true);

            expect(coordinator.activeView).toBe(view4);
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);
            await settleAsync();
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
            expect(findPlaceOf(listRoleViews().next)).toEqual({ section: 5, page: 1 });
            expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
            expect(listRoleViews().prev.open).not.toHaveBeenCalled();
        });

        /** The sections of every loaded document, in the order the coordinator lists them. */
        function findLoadedSections(): Array<number> {
            return coordinator.getAllLoadedContents().map(({ index }) => index);
        }

        it('after a pull back each section is held by one view, and the relocate that lands the pull '
            + 'closes none of them', async () => {
            await openAtAsync(4, 2);
            coordinator.followVoiceSection(4);
            const view4 = findSlotView(FoliateSlotRoleEnum.Active);
            const view5 = findSlotView(FoliateSlotRoleEnum.Next);
            await swapToAsync(5);
            await swapToAsync(6);
            await swapToAsync(7);
            expect(findVoiceViews()).toEqual(expect.arrayContaining([view4, view5]));

            await expect(coordinator.swapToSectionAsync(4, buildParagraphOn(3))).resolves.toBe(true);
            await settleAsync();
            coordinator.notifyActiveSectionChanged(4);
            await settleAsync();
            await coordinator.startPreloadPrevAsync(4);

            expect(findLoadedSections()).toEqual([4, 3, 5]);
            expect(coordinator.activeView).toBe(view4);
            expect(listRoleViews().next).toBe(view5);
            for (const view of [view4, view5]) {
                expect(view.close).not.toHaveBeenCalled();
                expect(view.isConnected).toBe(true);
            }
        });

        it('a turn back into the section after the voice\'s takes the view kept for the voice\'s section '
            + 'as prev, laying it out no second time', async () => {
            await openAtAsync(6, 1);
            coordinator.followVoiceSection(4);
            await coordinator.readLaidOutSectionAsync(4, () => undefined);
            const [view4] = findVoiceViews();
            const view5 = findSlotView(FoliateSlotRoleEnum.Prev);

            await swapToAsync(5);
            coordinator.notifyActiveSectionChanged(5);
            await settleAsync();

            expect(coordinator.activeView).toBe(view5);
            expect(listRoleViews().prev).toBe(view4);
            expect(view4.getAttribute('data-slot')).toBe('prev');
            expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
            expect(view4.renderer!.loads).toEqual([4]);
            expect(view4.close).not.toHaveBeenCalled();
            expect(findVoiceViews()).toEqual([]);
            expect(findLoadedSections()).toEqual([5, 4, 6]);
        });

        it('a pull forward keeps the next slot the reader stood beside, holding the section before the '
            + 'voice\'s, beside it as prev', async () => {
            await openAtAsync(2, 1);
            const view1 = findSlotView(FoliateSlotRoleEnum.Prev);
            const view2 = findSlotView(FoliateSlotRoleEnum.Active);
            const view3 = findSlotView(FoliateSlotRoleEnum.Next);
            coordinator.followVoiceSection(4);
            await coordinator.readLaidOutSectionAsync(4, () => undefined);
            const [view4] = findVoiceViews();

            await expect(coordinator.swapToSectionAsync(4, buildParagraphOn(1))).resolves.toBe(true);
            await settleAsync();

            expect(coordinator.activeView).toBe(view4);
            expect(listRoleViews().prev).toBe(view3);
            expect(view3.getAttribute('data-slot')).toBe('prev');
            expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
            expect(view3.renderer!.loads).toEqual([3]);
            expect(view3.close).not.toHaveBeenCalled();
            for (const view of [view1, view2]) {
                expect(view.close).toHaveBeenCalledTimes(1);
                expect(view.isConnected).toBe(false);
            }
        });

        it('a pull forward does not take a next slot still loading the section before the voice\'s: '
            + 'prev is left to the page trigger, and that view goes once its load ends', async () => {
            const loading = findSlotView(FoliateSlotRoleEnum.Next);
            const release = holdFirstLoad(loading);
            const view4 = await openWithVoiceViewAsync(2, 4);
            coordinator.startPreloadNextAsync(2).catch(() => undefined);
            await settleAsync();
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);

            await expect(coordinator.swapToSectionAsync(4, buildParagraphOn(1))).resolves.toBe(true);

            expect(coordinator.activeView).toBe(view4);
            expect(listRoleViews().prev).not.toBe(loading);
            expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);

            release();
            await settleAsync();

            expect(listRoleViews().prev).not.toBe(loading);
            expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
            expect(loading.close).toHaveBeenCalledTimes(1);
            expect(loading.isConnected).toBe(false);
        });

        it('in a book whose section 2 is out of the reading order, a pull back to it from section 3 keeps '
            + 'the prev slot holding section 1 beside it, laying section 1 out no second time', async () => {
            layout = new FoliateBookLayout([new FoliateSectionLayout(4), new FoliateSectionLayout(4), new FoliateSectionLayout(4, 'no'), new FoliateSectionLayout(4), new FoliateSectionLayout(4)], false);
            await openAtAsync(2, 1);
            coordinator.followVoiceSection(2);
            const view2 = findSlotView(FoliateSlotRoleEnum.Active);
            const view3 = findSlotView(FoliateSlotRoleEnum.Next);
            await swapToAsync(3);
            // The relocate finds section 1, not 2, before 3: 2 leaves prev and is kept for the voice.
            coordinator.notifyActiveSectionChanged(3);
            expect(findVoiceViews()).toEqual([view2]);
            await coordinator.startPreloadPrevAsync(3);
            const view1 = listRoleViews().prev;
            expect(findPlaceOf(view1)).toEqual({ section: 1, page: 4 });

            await expect(coordinator.swapToSectionAsync(2, buildParagraphOn(1))).resolves.toBe(true);
            await settleAsync();
            coordinator.notifyActiveSectionChanged(2);
            await settleAsync();

            expect(coordinator.activeView).toBe(view2);
            const roles = listRoleViews();
            expect(roles.prev).toBe(view1);
            expect(roles.next).toBe(view3);
            expect(view1.getAttribute('data-slot')).toBe('prev');
            expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
            expect(view1.close).not.toHaveBeenCalled();
            for (const view of Object.values(roles)) {
                expect(view.isConnected).toBe(true);
            }
            expect(view1.renderer!.loads).toEqual([1]);
            const viewsHolding1 = (Array.from(container.children) as Array<FoliateViewFake>)
                .filter((view) => view.renderer?.loads.includes(1) ?? false);
            expect(viewsHolding1).toEqual([view1]);
            expect(findVoiceViews()).toEqual([]);
        });

        it('with no voice, a section swaps left behind is not taken over: the caller lays it out '
            + 'again', async () => {
            await openAtAsync(4, 2);
            await swapToAsync(5);
            await swapToAsync(6);
            const active = findSlotView(FoliateSlotRoleEnum.Active);

            await expect(coordinator.swapToSectionAsync(4, buildParagraphOn(1))).resolves.toBe(false);

            expect(coordinator.activeView).toBe(active);
            expect(findVoiceViews()).toEqual([]);
        });
    });
});
