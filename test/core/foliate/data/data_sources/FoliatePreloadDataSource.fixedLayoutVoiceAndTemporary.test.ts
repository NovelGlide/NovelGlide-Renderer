import { FoliateBookEntryDataSource } from '@src/core/foliate/data/data_sources/FoliateBookEntryDataSource';
import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';
// `FoliatePreloadDataSource` over a fixed-layout book, where read-aloud is
// read from the spreads' documents: it keeps no voice slot, and a section no
// slot holds is read in a temporary view that opens the book the way the
// reader set it (gotcha #41, #43).

import { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';
import { FoliateStaleColumnizeDataSource } from '@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';
import { FoliateSlotRoleEnum } from '@src/core/foliate/domain/entities/FoliateSlotRoleEnum';
import {
    buildFixedLayoutBook,
    createFakeFixedLayoutView,
    PageDirectionEnum,
    SpreadGroupingEnum,
    SpreadSideEnum,
    type FakeFixedLayoutView,
} from '../../../../support/FakeFixedLayoutView';

/** Seven plain pages in pairs, left to right: the keys of the spreads are 0, 1, 3 and 5. */
const PAIRED_PAGE_COUNT = 7;

const originalCreateElement = document.createElement.bind(document);
jest.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    return tag === 'foliate-view'
        ? createFakeFixedLayoutView(originalCreateElement)
        : originalCreateElement(tag);
});

/** Lets every queued microtask and timer callback run. */
async function settleAsync(): Promise<void> {
    for (let i = 0; i < 10; i++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

describe('FoliatePreloadDataSource, read-aloud and a section no slot holds', () => {
    let container: HTMLElement;
    let coordinator: FoliatePreloadDataSource;

    /** The view in the slot [role]. */
    function findSlotView(role: FoliateSlotRoleEnum): FakeFixedLayoutView {
        return container.querySelector(`[data-slot="${role}"]`) as FakeFixedLayoutView;
    }

    /** The `data-slot` of every view the container holds, sorted. */
    function listSlotRoles(): string[] {
        return Array.from(container.querySelectorAll('[data-slot]'), (view) => view.getAttribute('data-slot')!).sort();
    }

    function buildPairedBook(): ReturnType<typeof buildFixedLayoutBook> {
        return buildFixedLayoutBook(PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.Both);
    }

    /** The active view shows the spread of section 1, both neighbours preloaded. */
    async function openFixedLayoutAsync(): Promise<void> {
        coordinator.setBookOpener(async () => buildPairedBook() as never);
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        await active.open(buildPairedBook());
        const layout = active.findLayout();
        const place = layout.getSpreadOf(layout.book!.sections[1])!;
        await layout.goToSpread(place.index, SpreadSideEnum.Left);
        coordinator.notifyActiveSectionChanged(layout.index);
        await coordinator.startPreloadPrevAsync(layout.index);
        await coordinator.startPreloadNextAsync(layout.index);
    }

    /** Reads section [index] and answers the slot roles the page held while it was read. */
    async function listRolesWhileReadingAsync(index: number): Promise<string[]> {
        let roles: string[] = [];
        await coordinator.readLaidOutSectionAsync(index, () => {
            roles = listSlotRoles();
        });
        return roles;
    }

    beforeEach(() => {
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        container = document.createElement('div');
        document.body.appendChild(container);
        coordinator = new FoliatePreloadDataSource(container, new FoliateStaleColumnizeDataSource(), new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource()), new FoliateBookEntryDataSource());
    });

    afterEach(() => {
        container.remove();
        jest.restoreAllMocks();
        jest.spyOn(document, 'createElement').mockImplementation((tag: string) => {
            return tag === 'foliate-view'
                ? createFakeFixedLayoutView(originalCreateElement)
                : originalCreateElement(tag);
        });
    });

    describe('the voice', () => {
        it('[S13] on a fixed-layout book a section the voice reads is read in a temporary view, and no voice slot is kept', async () => {
            await openFixedLayoutAsync();
            coordinator.followVoiceSection(5);

            const roles = await listRolesWhileReadingAsync(5);
            await settleAsync();

            expect([roles, listSlotRoles()]).toEqual([
                ['active', 'next', 'prev', 'temporary'],
                ['active', 'next', 'prev'],
            ]);
        });

        it('[S13] on a fixed-layout book the section after the voice\'s is not kept either, and the slots stay three', async () => {
            await openFixedLayoutAsync();
            coordinator.followVoiceSection(3);
            coordinator.followVoiceSection(5);
            await settleAsync();

            const roles = await listRolesWhileReadingAsync(5);

            expect([listSlotRoles(), roles.includes('voice')]).toEqual([['active', 'next', 'prev'], false]);
        });
    });

    describe('the temporary view', () => {
        it('[S13] opens the book the reader set for it, a page at a time, and not the active view\'s pairs', async () => {
            await openFixedLayoutAsync();
            coordinator.setTemporaryBookOpener(async () => buildFixedLayoutBook(
                PAIRED_PAGE_COUNT, PageDirectionEnum.Ltr, SpreadGroupingEnum.None,
            ) as never);
            let shown: number[] = [];

            await coordinator.readLaidOutSectionAsync(5, () => {
                const temporary = container.querySelector('[data-slot="temporary"]') as FakeFixedLayoutView;
                shown = temporary.findLayout().getContents().map((content) => content.index);
            });

            expect(shown).toEqual([5]);
        });

        it('[S13] opens the book the active view opens until the reader sets one', async () => {
            await openFixedLayoutAsync();
            let shown: number[] = [];

            await coordinator.readLaidOutSectionAsync(5, () => {
                const temporary = container.querySelector('[data-slot="temporary"]') as FakeFixedLayoutView;
                shown = temporary.findLayout().getContents().map((content) => content.index);
            });

            expect(shown).toEqual([5, 6]);
        });
    });
});
