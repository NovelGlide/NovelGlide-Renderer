import { FoliateBookEntryDataSource } from '@src/core/foliate/data/data_sources/FoliateBookEntryDataSource';
import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';
import { FoliateFixedLayoutShapeEnum } from '@src/core/foliate/domain/entities/FoliateFixedLayoutShapeEnum';
// `FoliatePreloadDataSource` over a fixed-layout (pre-paginated) book: the
// slots hold whole spreads, keyed by the smallest section index of the spread,
// and every document of a spread is replayed, read and kept as the document of
// a section of its own.

import { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';
import { FoliateStaleColumnizeDataSource } from '@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';
import { FoliateSlotRoleEnum } from '@src/core/foliate/domain/entities/FoliateSlotRoleEnum';
import { FoliateSlotStateEnum } from '@src/core/foliate/domain/entities/FoliateSlotStateEnum';
import {
    buildFixedLayoutBook,
    createFakeFixedLayoutView,
    PageDirectionEnum,
    PageSpreadPlacementEnum,
    SpreadGroupingEnum,
    SpreadSideEnum,
    type FakeFixedLayoutView,
} from '../../../../support/FakeFixedLayoutView';
import { readNextSlotState, readPrevSlotState } from '../../../../support/SlotStates';

/**
 * Seven plain pages in pairs, left to right: the cover alone, then 1+2, 3+4
 * and 5+6, whose keys are 0, 1, 3 and 5.
 */
const PAIRED_PAGE_COUNT = 7;

/** Five items whose second and third both say `page-spread-center`: each is a spread of its own, the keys are 0, 1, 2 and 3. */
const CENTER_PLACEMENTS = [null, PageSpreadPlacementEnum.Center, PageSpreadPlacementEnum.Center, null, null];

/** The slot roles a coordinator keeps; the voice is not among them on a fixed-layout book. */
const SLOT_ROLES = ['active', 'next', 'prev'];

let createdViews: FakeFixedLayoutView[] = [];

const originalCreateElement = document.createElement.bind(document);
jest.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    if (tag !== 'foliate-view') {
        return originalCreateElement(tag);
    }
    const view = createFakeFixedLayoutView(originalCreateElement);
    createdViews.push(view);
    return view;
});

function findAnchor(): number {
    return 0;
}

describe('FoliatePreloadDataSource over a fixed-layout book', () => {
    let container: HTMLElement;
    let coordinator: FoliatePreloadDataSource;
    let fixedLayout: FoliateFixedLayoutDataSource;
    let warn: jest.SpyInstance;

    /** The view in the slot [role]. */
    function findSlotView(role: FoliateSlotRoleEnum): FakeFixedLayoutView {
        return container.querySelector(`[data-slot="${role}"]`) as FakeFixedLayoutView;
    }

    /** The `data-slot` of every view the container holds, sorted. */
    function listSlotRoles(): string[] {
        return Array.from(container.querySelectorAll('[data-slot]'), (view) => view.getAttribute('data-slot')!).sort();
    }

    /** The sections whose documents [view] shows. */
    function listShownSections(view: FakeFixedLayoutView): number[] {
        return view.findLayout().getContents().map((content) => content.index);
    }

    /**
     * The active view opens the book and goes to [section], as the bridge
     * does; both neighbours are then preloaded from where it stands.
     */
    async function openAtAsync(
        section: number,
        count = PAIRED_PAGE_COUNT,
        placements: Array<PageSpreadPlacementEnum | null> = [],
    ): Promise<void> {
        const build = (): ReturnType<typeof buildFixedLayoutBook> => buildFixedLayoutBook(
            count, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both, placements,
        );
        coordinator.setBookOpener(async () => build() as never);
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        await active.open(build());
        fixedLayout.buildSpreadTable(active.book as never, FoliateFixedLayoutShapeEnum.Paired);
        const layout = active.findLayout();
        const place = layout.getSpreadOf(layout.book!.sections[section])!;
        // Arrival is on the spread's first page, so the section on screen is the spread's key.
        await layout.goToSpread(place.index, SpreadSideEnum.Left);
        const key = layout.index;
        coordinator.notifyActiveSectionChanged(key);
        await coordinator.startPreloadPrevAsync(key);
        await coordinator.startPreloadNextAsync(key);
    }

    beforeEach(() => {
        createdViews = [];
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        container = document.createElement('div');
        document.body.appendChild(container);
        fixedLayout = new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource());
        coordinator = new FoliatePreloadDataSource(container, new FoliateStaleColumnizeDataSource(), fixedLayout, new FoliateBookEntryDataSource());
    });

    afterEach(() => {
        container.remove();
        warn.mockRestore();
    });

    describe('what the slots hold', () => {
        it('[S8] the neighbours of a spread in the middle are the spreads either side, each on its first page', async () => {
            await openAtAsync(3);

            expect([
                readPrevSlotState(coordinator),
                readNextSlotState(coordinator),
                listShownSections(findSlotView(FoliateSlotRoleEnum.Prev)),
                listShownSections(findSlotView(FoliateSlotRoleEnum.Next)),
            ]).toEqual([FoliateSlotStateEnum.Ready, FoliateSlotStateEnum.Ready, [1, 2], [5, 6]]);
        });

        it('[S10] a section that is the right page of the spread in the next slot is read from that slot, and no view is opened', async () => {
            await openAtAsync(1);
            const viewsBefore = createdViews.length;
            const nextView = findSlotView(FoliateSlotRoleEnum.Next);
            const rightPage = nextView.findLayout().getContents().find((content) => content.index === 4)!;

            const doc = await coordinator.readLaidOutSectionAsync(4, (laidOut: Document) => laidOut);

            expect(doc).toBe(rightPage.doc);
            expect(createdViews).toHaveLength(viewsBefore);
        });

        it('[S10] the right page of the spread in view is read from the view in viewport', async () => {
            await openAtAsync(1);
            const second = findSlotView(FoliateSlotRoleEnum.Active).findLayout().getContents().find((content) => content.index === 2)!;
            const viewsBefore = createdViews.length;

            const doc = await coordinator.readLaidOutSectionAsync(2, (laidOut: Document) => laidOut);

            expect(doc).toBe(second.doc);
            expect(createdViews).toHaveLength(viewsBefore);
        });

        it('[S2] the document of either page of the spread in view is the active document of its section, and a section on no shown page has none', async () => {
            await openAtAsync(1);
            const [first, second] = findSlotView(FoliateSlotRoleEnum.Active).findLayout().getContents();

            expect([
                coordinator.findActiveDocument(1) === first.doc,
                coordinator.findActiveDocument(2) === second.doc,
                coordinator.findActiveDocument(3),
            ]).toEqual([true, true, null]);
        });

        it('[B1] a book of one spread preloads nothing, either way', async () => {
            await openAtAsync(0, 1);

            expect([readPrevSlotState(coordinator), readNextSlotState(coordinator)])
                .toEqual([FoliateSlotStateEnum.Idle, FoliateSlotStateEnum.Idle]);
        });

        it('[B2] the last spread has no next slot and the first has no previous one', async () => {
            await openAtAsync(6);
            const atEnd = [readPrevSlotState(coordinator), readNextSlotState(coordinator)];

            await openAtAsync(0);
            const atStart = [readPrevSlotState(coordinator), readNextSlotState(coordinator)];

            expect([atEnd, atStart]).toEqual([
                [FoliateSlotStateEnum.Ready, FoliateSlotStateEnum.Idle],
                [FoliateSlotStateEnum.Idle, FoliateSlotStateEnum.Ready],
            ]);
        });

        it('[B9] of two centered pages in a row, the second has the first as its previous spread', async () => {
            await openAtAsync(2, 5, CENTER_PLACEMENTS);

            expect([
                readPrevSlotState(coordinator),
                readNextSlotState(coordinator),
                listShownSections(findSlotView(FoliateSlotRoleEnum.Prev)),
                listShownSections(findSlotView(FoliateSlotRoleEnum.Next)),
            ]).toEqual([FoliateSlotStateEnum.Ready, FoliateSlotStateEnum.Ready, [1], [3, 4]]);
        });

        it('[B9] from the spread before two centered pages, the next slot holds the first of them', async () => {
            await openAtAsync(0, 5, CENTER_PLACEMENTS);

            expect(listShownSections(findSlotView(FoliateSlotRoleEnum.Next))).toEqual([1]);
        });
    });

    describe('taking a slot over', () => {
        it('[S8] the next spread comes into view as it stands, and the spread left is the previous slot at once', async () => {
            await openAtAsync(3);
            const before = findSlotView(FoliateSlotRoleEnum.Active);
            const next = findSlotView(FoliateSlotRoleEnum.Next);
            const nextOpens = next.open.mock.calls.length;

            await expect(coordinator.swapToSectionAsync(5, findAnchor)).resolves.toBe(true);

            expect([
                findSlotView(FoliateSlotRoleEnum.Active),
                findSlotView(FoliateSlotRoleEnum.Prev),
                next.open.mock.calls.length,
            ]).toEqual([next, before, nextOpens]);
        });

        it('[S8] turning straight back brings in the view that was left, with no reload', async () => {
            await openAtAsync(3);
            const before = findSlotView(FoliateSlotRoleEnum.Active);
            const opens = before.open.mock.calls.length;
            await coordinator.swapToSectionAsync(5, findAnchor);
            coordinator.notifyActiveSectionChanged(5);

            await expect(coordinator.swapToSectionAsync(3, findAnchor)).resolves.toBe(true);

            expect(findSlotView(FoliateSlotRoleEnum.Active)).toBe(before);
            expect(before.open.mock.calls.length).toBe(opens);
        });

        it('[S14] standing on the second page of a spread, a turn forward and straight back bring in the same view, asked for by either page', async () => {
            await openAtAsync(1);
            const before = findSlotView(FoliateSlotRoleEnum.Active);
            const opens = before.open.mock.calls.length;
            before.findLayout().standOn(SpreadSideEnum.Right);
            coordinator.notifyActiveSectionChanged(2);
            await coordinator.swapToSectionAsync(3, findAnchor);
            coordinator.notifyActiveSectionChanged(3);

            await expect(coordinator.swapToSectionAsync(2, findAnchor)).resolves.toBe(true);

            expect(findSlotView(FoliateSlotRoleEnum.Active)).toBe(before);
            expect(before.open.mock.calls.length).toBe(opens);
        });

        it('[S9] every document of the spread brought in loads again for the listeners of the view, both pages', async () => {
            await openAtAsync(1);
            const next = findSlotView(FoliateSlotRoleEnum.Next);
            const loaded: number[] = [];
            next.addEventListener('load', (event: Event) => {
                loaded.push((event as CustomEvent).detail.index);
            });

            await coordinator.swapToSectionAsync(3, findAnchor);

            expect(loaded.sort()).toEqual([3, 4]);
        });

        it('[F4] a spread has no render to force, and the position it stands at is reported once, as a relocate', async () => {
            await openAtAsync(1);
            const next = findSlotView(FoliateSlotRoleEnum.Next);
            const relocated: number[] = [];
            next.addEventListener('relocate', (event: Event) => {
                relocated.push((event as CustomEvent).detail.index);
            });

            await expect(coordinator.swapToSectionAsync(3, findAnchor)).resolves.toBe(true);

            expect(relocated).toEqual([3]);
        });

        it('a section no slot holds changes nothing', async () => {
            await openAtAsync(3);
            const active = findSlotView(FoliateSlotRoleEnum.Active);

            await expect(coordinator.swapToSectionAsync(0, findAnchor)).resolves.toBe(false);

            expect(findSlotView(FoliateSlotRoleEnum.Active)).toBe(active);
        });
    });

    describe('a spread that fails to preload', () => {
        it('[F2] its slot is given up with one warning, and nothing is taken over from it', async () => {
            coordinator.setBookOpener(async () => buildFixedLayoutBook(
                PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both,
            ) as never);
            const active = findSlotView(FoliateSlotRoleEnum.Active);
            await active.open(buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both));
            fixedLayout.buildSpreadTable(active.book as never, FoliateFixedLayoutShapeEnum.Paired);
            await active.findLayout().goToSpread(2, SpreadSideEnum.Left);
            coordinator.notifyActiveSectionChanged(3);
            findSlotView(FoliateSlotRoleEnum.Next).open.mockRejectedValueOnce(new Error('refused'));

            await coordinator.startPreloadNextAsync(3);

            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
            await expect(coordinator.swapToSectionAsync(5, findAnchor)).resolves.toBe(false);
            expect(warn).toHaveBeenCalledTimes(1);
        });
    });

    describe('a spread opened afresh', () => {
        it('lets the neighbours go first, so the spread is laid out in a new view rather than taken from a slot', async () => {
            await openAtAsync(3);
            const oldViews = [FoliateSlotRoleEnum.Active, FoliateSlotRoleEnum.Prev, FoliateSlotRoleEnum.Next]
                .map((role) => findSlotView(role));

            await expect(coordinator.reopenAtAsync(1, findAnchor, true)).resolves.toBe(true);

            const active = findSlotView(FoliateSlotRoleEnum.Active);
            expect([oldViews.includes(active), listShownSections(active)]).toEqual([false, [1, 2]]);
        });

        it('lands nowhere and lets no neighbour go when no book opener is set', async () => {
            await openAtAsync(3);
            const active = findSlotView(FoliateSlotRoleEnum.Active);
            // A reader that never set one, as before `main`.
            coordinator.setBookOpener(undefined as never);

            await expect(coordinator.reopenAtAsync(1, findAnchor, true)).resolves.toBe(false);

            expect([findSlotView(FoliateSlotRoleEnum.Active), readPrevSlotState(coordinator), readNextSlotState(coordinator)])
                .toEqual([active, FoliateSlotStateEnum.Ready, FoliateSlotStateEnum.Ready]);
        });
    });

    describe('no voice slot', () => {
        it('[B5] a voice following spread after spread, started and ended again and again, leaves only the three slots', async () => {
            await openAtAsync(1);

            for (const section of [3, 4, 5, 6, 3]) {
                coordinator.followVoiceSection(section);
                coordinator.releaseVoiceSections();
            }
            coordinator.followVoiceSection(5);

            expect(listSlotRoles()).toEqual(SLOT_ROLES);
        });
    });
});
