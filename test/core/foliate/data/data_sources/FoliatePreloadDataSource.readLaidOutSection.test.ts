import { FoliateBookEntryDataSource } from '@src/core/foliate/data/data_sources/FoliateBookEntryDataSource';
import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';
// `FoliatePreloadDataSource.readLaidOutSectionAsync`: a read of a section's
// laid-out document, from the view in viewport, a preload slot, or a
// temporary off-screen view laid out for the read and let go after it.

import * as fs from 'fs';
import * as path from 'path';
import { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';
import { FoliateStaleColumnizeDataSource } from '@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';
import { FoliateSlotRoleEnum } from '@src/core/foliate/domain/entities/FoliateSlotRoleEnum';
import { FoliateSlotStateEnum } from '@src/core/foliate/domain/entities/FoliateSlotStateEnum';
import {
    createFoliateViewFake,
    FoliateBookFake,
    FoliateBookLayout,
    FoliateViewFake,
    holdFirstLoad,
    buildUniformLayout,
} from '../../../../support/FoliateViewFake';
import { HeldPromise } from '../../../../support/HeldPromise';
import { RoleViews } from '../../../../support/RoleViews';
import { ReaderPlace } from '../../../../support/ReaderPlace';
import type { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { readNextSlotState, readPrevSlotState } from '../../../../support/SlotStates';
import type { FoliateSlotLoadEntity } from '@src/core/foliate/domain/entities/FoliateSlotLoadEntity';

// ── The API this file assumes ──

/**
 * Reads section [index] laid out: `read` is handed the section's laid-out
 * `Document`, and what it returns (or resolves to) is the result.
 */
function readLaidOutSectionAsync<T>(
    coordinator: FoliatePreloadDataSource,
    index: number,
    read: (doc: Document) => T | Promise<T>,
): Promise<T> {
    return (coordinator as any).readLaidOutSectionAsync(index, read);
}

/** A temporary view a read was handed, and whether the read's document is its own and whether a slot holds it. */
class ReadView {
    constructor(
        readonly view: FoliateViewFake,
        readonly isItsDoc: boolean,
        readonly isSlot: boolean,
    ) {}
}

/** The temporary view as a read saw it: in the page or not, its `data-slot` and how often it was closed. */
class TemporaryViewSighting {
    constructor(
        readonly connected: boolean,
        readonly role: string | null,
        readonly closed: number,
    ) {}
}

/** What a slot holds for its current load: `null` when it has none. */
type SlotLoadView = FoliateSlotLoadEntity | null;

/** The load the slot in [role] holds now. */
function findSlotLoadOf(coordinator: FoliatePreloadDataSource, role: FoliateSlotRoleEnum): SlotLoadView {
    const slots = coordinator as any;
    return (role === FoliateSlotRoleEnum.Prev ? slots._prevSlot : slots._nextSlot).load;
}

/** The `data-slot` of a view kept off-screen for the voice. */
const VOICE_SLOT_ROLE = 'voice';

/** The `data-slot` of a view laid out for one read and let go after it. */
const TEMPORARY_SLOT_ROLE = 'temporary';

const SLOT_ROLES = ['active', 'prev', 'next'];

/**
 * A temporary view carries a `data-slot` role of its own, one of none of
 * the three slots; which name it takes is left to the code.
 */
function isTemporaryView(view: FoliateViewFake): boolean {
    const role = view.getAttribute('data-slot');
    return role !== null && !SLOT_ROLES.includes(role);
}

// ──

/** Every `<foliate-view>` created, in order. */
let createdViews: Array<FoliateViewFake> = [];
/** Called with every `<foliate-view>` created while set. */
let onFoliateViewCreated: ((view: FoliateViewFake) => void) | null = null;

const originalCreateElement = document.createElement.bind(document);
jest.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    if (tag !== 'foliate-view') {
        return originalCreateElement(tag);
    }
    const view = createFoliateViewFake();
    createdViews.push(view);
    onFoliateViewCreated?.(view);
    return view;
});

/** Lets every queued microtask and timer callback run. */
async function settleAsync(): Promise<void> {
    for (let i = 0; i < 10; i++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

/** The text of the first paragraph of [doc]: `Section <index>, page 1.`. */
function readFirstLineOf(doc: Document): string | null {
    return doc.getElementById('p1')?.textContent ?? null;
}

/** A promise and the function that resolves it. */
function buildHeldPromise(): HeldPromise {
    return new HeldPromise();
}

/**
 * Every section [view] loads gets an image whose decode stays on its way
 * until the returned function is called.
 */
function holdImageDecode(view: FoliateViewFake): () => void {
    const decoding = buildHeldPromise();
    view.addEventListener('load', (e: Event) => {
        const { doc } = (e as CustomEvent).detail as FakeLoadedContent;
        const image = doc.createElement('img');
        Object.assign(image, { decode: () => decoding.promise });
        doc.body.appendChild(image);
    });
    return () => decoding.release();
}

describe('FoliatePreloadDataSource.readLaidOutSectionAsync', () => {
    let container: HTMLElement;
    let coordinator: FoliatePreloadDataSource;
    let layout: FoliateBookLayout;
    let consoleSpies: Array<jest.SpyInstance>;

    /** The view in the slot [role]. */
    function findSlotView(role: FoliateSlotRoleEnum): FoliateViewFake {
        return container.querySelector(`[data-slot="${role}"]`) as FoliateViewFake;
    }

    /** The views the coordinator holds in each role. */
    function listRoleViews(): RoleViews {
        const slots = coordinator as any;
        return new RoleViews(slots._activeSlot.view, slots._prevSlot.view, slots._nextSlot.view);
    }

    /** The section [view] has laid out, its document. */
    function findDocOf(view: FoliateViewFake): Document {
        return view.renderer!.getContents()[0].doc;
    }

    /** The temporary views created so far. */
    function listTemporaryViews(): Array<FoliateViewFake> {
        return createdViews.filter(isTemporaryView);
    }

    /** The active slot opens the book at [section]; no neighbour is preloaded. */
    async function openWithoutPreloadAsync(section: number): Promise<void> {
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        await active.open(new FoliateBookFake(layout));
        await active.renderer!.goTo({ index: section, anchor: () => 0 });
        coordinator.notifyActiveSectionChanged(section);
    }

    /** The active slot opens the book at [section], and both neighbours are preloaded to READY. */
    async function openAtAsync(section: number): Promise<void> {
        await openWithoutPreloadAsync(section);
        await coordinator.startPreloadPrevAsync(section);
        await coordinator.startPreloadNextAsync(section);
    }

    class SlotsSnapshot {
        constructor(
            readonly views: Array<FoliateViewFake>,
            readonly places: Array<ReaderPlace>,
            readonly states: Array<string>,
            readonly loaded: Array<number>,
        ) {}
    }

    /** Where every slot stands: its view, state and the section and page it shows. */
    function takeSlotsSnapshot(): SlotsSnapshot {
        const roles = listRoleViews();
        const views = [roles.active, roles.prev, roles.next];
        return new SlotsSnapshot(
            views,
            views.map((view) => new ReaderPlace(view.renderer?.index ?? null, view.renderer?.page ?? null)),
            [readPrevSlotState(coordinator), readNextSlotState(coordinator)],
            coordinator.getAllLoadedContents().map(({ index }) => index),
        );
    }

    /** Every slot holds the same view, in the same state, at the same place as in [before]. */
    function expectSlotsAsBefore(before: SlotsSnapshot): void {
        const now = takeSlotsSnapshot();
        now.views.forEach((view, i) => {
            expect(view).toBe(before.views[i]);
        });
        expect(now.places).toEqual(before.places);
        expect(now.states).toEqual(before.states);
        expect(now.loaded).toEqual(before.loaded);
    }

    beforeEach(() => {
        createdViews = [];
        consoleSpies = (['log', 'warn'] as const)
            .map((level) => jest.spyOn(console, level).mockImplementation(() => undefined));
        layout = buildUniformLayout(12, 4);
        container = document.createElement('div');
        document.body.appendChild(container);
        coordinator = new FoliatePreloadDataSource(container, new FoliateStaleColumnizeDataSource(), new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource()), new FoliateBookEntryDataSource());
        coordinator.setBookOpener(async () => new FoliateBookFake(layout));
    });

    afterEach(() => {
        onFoliateViewCreated = null;
        container.remove();
        for (const spy of consoleSpies) {
            spy.mockRestore();
        }
    });

    // ── Where the document comes from ──

    it('reads the section in view from the view in viewport, laying nothing out', async () => {
        await openAtAsync(4);
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        const before = takeSlotsSnapshot();
        const created = createdViews.length;

        const read = jest.fn((doc: Document) => readFirstLineOf(doc));
        await expect(readLaidOutSectionAsync(coordinator, 4, read)).resolves.toBe('Section 4, page 1.');

        expect(read).toHaveBeenCalledTimes(1);
        expect(read.mock.calls[0][0]).toBe(findDocOf(active));
        expect(active.renderer!.loads).toEqual([4]);
        expect(createdViews).toHaveLength(created);
        expectSlotsAsBefore(before);
    });

    it('reads the next section from the READY next slot, laying it out no second time', async () => {
        await openAtAsync(4);
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const before = takeSlotsSnapshot();
        const created = createdViews.length;

        const read = jest.fn((doc: Document) => readFirstLineOf(doc));
        await expect(readLaidOutSectionAsync(coordinator, 5, read)).resolves.toBe('Section 5, page 1.');

        expect(read.mock.calls[0][0]).toBe(findDocOf(next));
        expect(next.renderer!.loads).toEqual([5]);
        expect(createdViews).toHaveLength(created);
        expectSlotsAsBefore(before);
    });

    it('reads the previous section from the READY prev slot', async () => {
        await openAtAsync(4);
        const prev = findSlotView(FoliateSlotRoleEnum.Prev);

        const read = jest.fn((doc: Document) => readFirstLineOf(doc));
        await expect(readLaidOutSectionAsync(coordinator, 3, read)).resolves.toBe('Section 3, page 1.');

        expect(read.mock.calls[0][0]).toBe(findDocOf(prev));
        expect(prev.renderer!.loads).toEqual([3]);
        expect(listTemporaryViews()).toEqual([]);
    });

    it('reads the section a swap moved out of the viewport from the slot it now stands in', async () => {
        await openAtAsync(4);
        const oldActive = findSlotView(FoliateSlotRoleEnum.Active);
        await coordinator.swapToSectionAsync(5, () => 0);
        await settleAsync();
        expect(listRoleViews().prev).toBe(oldActive);

        const read = jest.fn((doc: Document) => readFirstLineOf(doc));
        await expect(readLaidOutSectionAsync(coordinator, 4, read)).resolves.toBe('Section 4, page 1.');

        expect(read.mock.calls[0][0]).toBe(findDocOf(oldActive));
        expect(oldActive.renderer!.loads).toEqual([4]);
        expect(listTemporaryViews()).toEqual([]);
    });

    it('waits for the next slot still loading the section, then reads that slot\'s document', async () => {
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const release = holdFirstLoad(next);
        await openWithoutPreloadAsync(4);
        coordinator.startPreloadNextAsync(4).catch(() => undefined);
        await settleAsync();
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);

        const read = jest.fn((doc: Document) => readFirstLineOf(doc));
        const result = readLaidOutSectionAsync(coordinator, 5, read);
        await settleAsync();
        expect(read).not.toHaveBeenCalled();

        release();
        await expect(result).resolves.toBe('Section 5, page 1.');

        expect(read.mock.calls[0][0]).toBe(findDocOf(next));
        expect(next.renderer!.loads).toEqual([5]);
        expect(listRoleViews().next).toBe(next);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        expect(listTemporaryViews()).toEqual([]);
    });

    it('a read never gets the document a slot reports for the section while still loading it', async () => {
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const release = holdFirstLoad(next);
        await openWithoutPreloadAsync(4);
        await coordinator.startPreloadPrevAsync(4);
        coordinator.startPreloadNextAsync(4).catch(() => undefined);
        await settleAsync();
        const [loading] = next.renderer!.getContents();
        expect(loading.index).toBe(5);

        const read = jest.fn((doc: Document) => readFirstLineOf(doc));
        const result = readLaidOutSectionAsync(coordinator, 5, read);
        await settleAsync();
        expect(read).not.toHaveBeenCalled();

        release();
        await expect(result).resolves.toBe('Section 5, page 1.');
        expect(read.mock.calls[0][0]).not.toBe(loading.doc);
    });

    it('starts preloading the next section when it has not started, then reads the slot it laid out',
        async () => {
            await openWithoutPreloadAsync(4);
            const next = findSlotView(FoliateSlotRoleEnum.Next);
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);

            const read = jest.fn((doc: Document) => readFirstLineOf(doc));
            await expect(readLaidOutSectionAsync(coordinator, 5, read)).resolves.toBe('Section 5, page 1.');

            expect(listRoleViews().next).toBe(next);
            expect(read.mock.calls[0][0]).toBe(findDocOf(next));
            expect(next.renderer!.loads).toEqual([5]);
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
            expect(listTemporaryViews()).toEqual([]);
        });

    // ── A temporary view ──

    it('reads a section no view holds from a temporary view, leaving every slot '
        + 'as it was', async () => {
        await openAtAsync(4);
        const before = takeSlotsSnapshot();
        const views: ReadView[] = [];

        const read = jest.fn((doc: Document) => {
            for (const view of listTemporaryViews()) {
                views.push(new ReadView(
                    view,
                    doc === findDocOf(view),
                    Object.values(listRoleViews()).includes(view),
                ));
            }
            return readFirstLineOf(doc);
        });
        await expect(readLaidOutSectionAsync(coordinator, 8, read)).resolves.toBe('Section 8, page 1.');

        expect(views.map(({ isItsDoc, isSlot }) => ({ isItsDoc, isSlot })))
            .toEqual([{ isItsDoc: true, isSlot: false }]);
        const [{ view: temporary }] = views;
        expect(temporary.renderer!.loads).toEqual([8]);
        expect(Object.values(listRoleViews())).not.toContain(temporary);
        expectSlotsAsBefore(before);
    });

    it('the temporary view is in the page off-screen while read, and closed and removed after',
        async () => {
            await openAtAsync(4);
            const seen: TemporaryViewSighting[] = [];

            await readLaidOutSectionAsync(coordinator, 8, () => {
                const [temporary] = listTemporaryViews();
                seen.push(new TemporaryViewSighting(
                    temporary.isConnected,
                    temporary.getAttribute('data-slot'),
                    temporary.close.mock.calls.length,
                ));
            });

            expect(seen).toEqual([{ connected: true, role: expect.any(String), closed: 0 }]);
            const [temporary] = listTemporaryViews();
            expect(temporary.close).toHaveBeenCalledTimes(1);
            expect(temporary.isConnected).toBe(false);
            const sass = fs.readFileSync(path.join(__dirname, '../../../../../src/sass/main.sass'), 'utf8');
            expect(sass).toContain(`foliate-view[data-slot="${seen[0].role}"]`);
        });

    it('the temporary view is laid out in the reader\'s font size and column count', async () => {
        await openAtAsync(4);
        coordinator.broadcastStyles('html { font-size: 32px; }');
        coordinator.broadcastColumnCount(1);

        const textPages = await readLaidOutSectionAsync(
            coordinator,
            8,
            () => listTemporaryViews()[0].renderer!.textPages,
        );

        // Twice the base font lays the section's 4 pages out on 8.
        expect(textPages).toBe(8);
    });

    it('an asynchronous read keeps the temporary view until it settles', async () => {
        await openAtAsync(4);
        const reading = buildHeldPromise();

        const result = readLaidOutSectionAsync(coordinator, 8, async (doc: Document) => {
            await reading.promise;
            return readFirstLineOf(doc);
        });
        await settleAsync();
        const [temporary] = listTemporaryViews();
        expect(temporary.isConnected).toBe(true);
        expect(temporary.close).not.toHaveBeenCalled();

        reading.release();
        await expect(result).resolves.toBe('Section 8, page 1.');
        expect(temporary.close).toHaveBeenCalledTimes(1);
        expect(temporary.isConnected).toBe(false);
    });

    it('a read that throws still lets the temporary view go, and the error reaches the caller',
        async () => {
            await openAtAsync(4);
            const before = takeSlotsSnapshot();
            const failure = new Error('read failed');

            await expect(readLaidOutSectionAsync(coordinator, 8, () => {
                throw failure;
            })).rejects.toBe(failure);

            const [temporary] = listTemporaryViews();
            expect(temporary.close).toHaveBeenCalledTimes(1);
            expect(temporary.isConnected).toBe(false);
            expectSlotsAsBefore(before);
        });

    // ── Queueing ──

    it('two sections that both need a temporary view are laid out one after the other, never two '
        + 'at once', async () => {
        await openAtAsync(4);
        const first = buildHeldPromise();
        const readSecond = jest.fn((doc: Document) => readFirstLineOf(doc));

        const results = [
            readLaidOutSectionAsync(coordinator, 7, async (doc: Document) => {
                await first.promise;
                return readFirstLineOf(doc);
            }),
            readLaidOutSectionAsync(coordinator, 8, readSecond),
        ];
        await settleAsync();

        expect(listTemporaryViews()).toHaveLength(1);
        expect(listTemporaryViews()[0].renderer!.loads).toEqual([7]);
        expect(readSecond).not.toHaveBeenCalled();

        first.release();
        await expect(Promise.all(results)).resolves.toEqual(['Section 7, page 1.', 'Section 8, page 1.']);

        const [view7, view8] = listTemporaryViews();
        expect(view7.isConnected).toBe(false);
        expect(view8.renderer!.loads).toEqual([8]);
        expect(view8.isConnected).toBe(false);
    });

    it('two requests for the same section share one layout', async () => {
        await openAtAsync(4);
        function read(doc: Document): string | null {
            return readFirstLineOf(doc);
        }

        await expect(Promise.all([
            readLaidOutSectionAsync(coordinator, 8, read),
            readLaidOutSectionAsync(coordinator, 8, read),
        ])).resolves.toEqual(['Section 8, page 1.', 'Section 8, page 1.']);

        expect(listTemporaryViews()).toHaveLength(1);
        const loadsOf8 = createdViews.flatMap((view) => view.renderer?.loads ?? []).filter((i) => i === 8);
        expect(loadsOf8).toEqual([8]);
    });

    it('a shared temporary view stays until the last of its reads settles', async () => {
        await openAtAsync(4);
        const reading = buildHeldPromise();

        const quick = readLaidOutSectionAsync(coordinator, 8, (doc: Document) => readFirstLineOf(doc));
        const slow = readLaidOutSectionAsync(coordinator, 8, async (doc: Document) => {
            await reading.promise;
            return readFirstLineOf(doc);
        });
        await expect(quick).resolves.toBe('Section 8, page 1.');
        await settleAsync();

        const [temporary] = listTemporaryViews();
        expect(temporary.isConnected).toBe(true);
        expect(temporary.close).not.toHaveBeenCalled();

        reading.release();
        await expect(slow).resolves.toBe('Section 8, page 1.');
        expect(temporary.close).toHaveBeenCalledTimes(1);
        expect(temporary.isConnected).toBe(false);
    });

    it('a read of a section whose temporary view has been let go lays it out in a new one', async () => {
        await openAtAsync(4);
        /** Whether the view holding the document handed to the read is in the page. */
        function isDocOfLiveView(doc: Document): boolean {
            return listTemporaryViews().find((view) => findDocOf(view) === doc)?.isConnected ?? false;
        }

        await expect(readLaidOutSectionAsync(coordinator, 8, isDocOfLiveView)).resolves.toBe(true);
        await expect(readLaidOutSectionAsync(coordinator, 8, isDocOfLiveView)).resolves.toBe(true);

        expect(listTemporaryViews()).toHaveLength(2);
        expect(listTemporaryViews().every((view) => !view.isConnected)).toBe(true);
    });

    it('a temporary view that fails to lay out is let go, the read gets the failure, and the next read '
        + 'still gets a view', async () => {
        await openAtAsync(4);
        const before = takeSlotsSnapshot();
        const failure = new Error('section refused');
        onFoliateViewCreated = (view) => {
            view.open.mockRejectedValueOnce(failure);
        };

        await expect(readLaidOutSectionAsync(coordinator, 8, (doc: Document) => readFirstLineOf(doc)))
            .rejects.toBe(failure);

        const [failed] = listTemporaryViews();
        expect(failed.isConnected).toBe(false);
        expectSlotsAsBefore(before);

        onFoliateViewCreated = null;
        await expect(readLaidOutSectionAsync(coordinator, 9, (doc: Document) => readFirstLineOf(doc)))
            .resolves.toBe('Section 9, page 1.');
    });

    it('a read of a section no slot holds does not wait for a slot loading another section', async () => {
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const release = holdFirstLoad(next);
        await openWithoutPreloadAsync(4);
        coordinator.startPreloadNextAsync(4).catch(() => undefined);
        await settleAsync();
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);

        let result: string | null | undefined;
        async function readSection8Async(): Promise<void> {
            try {
                result = await readLaidOutSectionAsync(coordinator, 8, (doc: Document) => readFirstLineOf(doc));
            } catch {
                // A failed read leaves [result] unset.
            }
        }
        void readSection8Async();
        await settleAsync();

        expect(result).toBe('Section 8, page 1.');
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);
        release();
        await settleAsync();
    });

    it('a read of a section past the next one leaves an idle next slot unloaded', async () => {
        await openWithoutPreloadAsync(4);
        const next = findSlotView(FoliateSlotRoleEnum.Next);

        await expect(readLaidOutSectionAsync(coordinator, 8, (doc: Document) => readFirstLineOf(doc)))
            .resolves.toBe('Section 8, page 1.');
        await settleAsync();

        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
        expect(next.open).not.toHaveBeenCalled();
        expect(next.renderer).toBeNull();
    });

    it('a next-slot preload started by a read that fails past its own error handling is logged as such',
        async () => {
            await openWithoutPreloadAsync(4);
            const next = findSlotView(FoliateSlotRoleEnum.Next);
            next.open.mockRejectedValueOnce(new Error('book refused'));
            // The preload's own failure log fails: the case the read's safety net is for.
            const loggerFailure = new Error('logger failed');
            const warn = consoleSpies[1];
            warn.mockImplementation((message: unknown) => {
                if (message === '[Preload] failed') throw loggerFailure;
            });

            await expect(readLaidOutSectionAsync(coordinator, 5, (doc: Document) => readFirstLineOf(doc)))
                .resolves.toBe('Section 5, page 1.');
            await settleAsync();

            expect(warn).toHaveBeenCalledWith('[Preload] read-triggered next spawn failed', loggerFailure);
        });

    it('several sections in a row are each laid out once, in order, each temporary view let go '
        + 'before the next is made', async () => {
        await openAtAsync(2);
        const before = takeSlotsSnapshot();
        const order: Array<string> = [];
        onFoliateViewCreated = (view) => {
            order.push('create');
            view.addEventListener('load', (e: Event) => {
                order.push(`load ${(e as CustomEvent).detail.index}`);
            });
            const close = view.close.getMockImplementation()!;
            view.close.mockImplementation(() => {
                order.push('close');
                close();
            });
        };
        function read(doc: Document): string | null {
            return readFirstLineOf(doc);
        }

        await expect(Promise.all([7, 8, 9, 10, 11].map((index) => (
            readLaidOutSectionAsync(coordinator, index, read)
        )))).resolves.toEqual([7, 8, 9, 10, 11].map((index) => `Section ${index}, page 1.`));

        expect(order).toEqual([7, 8, 9, 10, 11].flatMap((index) => ['create', `load ${index}`, 'close']));
        expect(listTemporaryViews().every((view) => !view.isConnected)).toBe(true);
        expectSlotsAsBefore(before);
    });

    // ── SlotLoad ──

    it('a slot\'s load settles `done` once the section is laid out, and the slot still holds it', async () => {
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const release = holdFirstLoad(next);
        await openWithoutPreloadAsync(4);
        coordinator.startPreloadNextAsync(4).catch(() => undefined);
        await settleAsync();
        const load = findSlotLoadOf(coordinator, FoliateSlotRoleEnum.Next);
        expect(load).toEqual({ done: expect.any(Promise), ended: expect.any(Promise) });
        expect((coordinator as any)._nextSlot).not.toHaveProperty('loadToken');

        release();
        await expect(load!.done).resolves.toBeUndefined();

        expect(findSlotLoadOf(coordinator, FoliateSlotRoleEnum.Next)).toBe(load);
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
    });

    it('a slot\'s load that fails settles `done` without rejecting, and the slot no longer holds it',
        async () => {
            const next = findSlotView(FoliateSlotRoleEnum.Next);
            const release = holdFirstLoad(next);
            await openWithoutPreloadAsync(4);
            coordinator.startPreloadNextAsync(4).catch(() => undefined);
            await settleAsync();
            const load = findSlotLoadOf(coordinator, FoliateSlotRoleEnum.Next);

            release(new Error('section refused'));
            await expect(load!.done).resolves.toBeUndefined();

            expect(findSlotLoadOf(coordinator, FoliateSlotRoleEnum.Next)).not.toBe(load);
        });

    it('a slot\'s load overtaken by a jump settles `done` without rejecting, and the slot no '
        + 'longer holds it', async () => {
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const release = holdFirstLoad(next);
        await openWithoutPreloadAsync(4);
        coordinator.startPreloadNextAsync(4).catch(() => undefined);
        await settleAsync();
        const load = findSlotLoadOf(coordinator, FoliateSlotRoleEnum.Next);

        await findSlotView(FoliateSlotRoleEnum.Active).renderer!.goTo({ index: 8, anchor: () => 0 });
        coordinator.notifyActiveSectionChanged(8);
        release();
        await expect(load!.done).resolves.toBeUndefined();

        expect(findSlotLoadOf(coordinator, FoliateSlotRoleEnum.Next)).not.toBe(load);
    });

    it('a read waiting on a slot taken over mid-load reads the section from a temporary view '
        + 'instead', async () => {
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const release = holdFirstLoad(next);
        await openWithoutPreloadAsync(4);
        coordinator.startPreloadNextAsync(4).catch(() => undefined);
        await settleAsync();

        const read = jest.fn((doc: Document) => readFirstLineOf(doc));
        const result = readLaidOutSectionAsync(coordinator, 5, read);
        await settleAsync();
        await findSlotView(FoliateSlotRoleEnum.Active).renderer!.goTo({ index: 8, anchor: () => 0 });
        coordinator.notifyActiveSectionChanged(8);
        release();

        await expect(result).resolves.toBe('Section 5, page 1.');

        expect(read).toHaveBeenCalledTimes(1);
        const [temporary] = listTemporaryViews();
        expect(temporary.renderer!.loads).toEqual([5]);
        expect(read.mock.calls[0][0]).not.toBe(next.renderer!.getContents()[0]?.doc);
        expect(temporary.isConnected).toBe(false);
        expect(next.isConnected).toBe(false);
    });

    it('a read waiting on a next slot that loses its load to the view in viewport moving onto the section '
        + 'reads it from the view in viewport, with no temporary view', async () => {
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const release = holdFirstLoad(next);
        await openWithoutPreloadAsync(4);
        coordinator.startPreloadNextAsync(4).catch(() => undefined);
        await settleAsync();
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);
        const active = findSlotView(FoliateSlotRoleEnum.Active);

        const read = jest.fn((doc: Document) => readFirstLineOf(doc));
        const result = readLaidOutSectionAsync(coordinator, 5, read);
        await settleAsync();
        expect(read).not.toHaveBeenCalled();
        // foliate navigates the view in viewport onto section 5 in place.
        await active.renderer!.goTo({ index: 5, anchor: () => 0 });
        coordinator.notifyActiveSectionChanged(5);
        release();

        await expect(result).resolves.toBe('Section 5, page 1.');

        expect(read).toHaveBeenCalledTimes(1);
        expect(read.mock.calls[0][0]).toBe(findDocOf(active));
        expect(listTemporaryViews()).toEqual([]);
        await settleAsync();
        expect(next.isConnected).toBe(false);
    });

    it('a document replaced in place while it is read is read again from a temporary view, whose '
        + 'result alone is answered', async () => {
        await openAtAsync(4);
        const active = findSlotView(FoliateSlotRoleEnum.Active);
        const replaced = findDocOf(active);
        const reading = buildHeldPromise();
        const docsRead: Array<Document> = [];

        const result = readLaidOutSectionAsync(coordinator, 4, async (doc: Document) => {
            docsRead.push(doc);
            const line = readFirstLineOf(doc);
            if (doc === replaced) {
                await reading.promise;
                return 'measured on the replaced document';
            }
            return line;
        });
        await settleAsync();
        // foliate navigates the view in viewport to another section in place.
        await active.renderer!.goTo({ index: 9, anchor: () => 0 });
        reading.release();

        await expect(result).resolves.toBe('Section 4, page 1.');
        expect(docsRead).toHaveLength(2);
        expect(docsRead[0]).toBe(replaced);
        const [temporary] = listTemporaryViews();
        expect(temporary.renderer!.loads).toEqual([4]);
        expect(docsRead[1]).toBe(findDocOf(temporary));
        expect(temporary.isConnected).toBe(false);
    });

    it('a slot taken over mid-layout lets its view go once the layout ends, without waiting for '
        + 'its images to decode', async () => {
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const release = holdFirstLoad(next);
        holdImageDecode(next);
        await openWithoutPreloadAsync(4);
        coordinator.startPreloadNextAsync(4).catch(() => undefined);
        await settleAsync();

        await findSlotView(FoliateSlotRoleEnum.Active).renderer!.goTo({ index: 8, anchor: () => 0 });
        coordinator.notifyActiveSectionChanged(8);
        release();
        await settleAsync();

        expect(next.renderer!.loads).toEqual([5]);
        expect(next.close).toHaveBeenCalledTimes(1);
        expect(next.isConnected).toBe(false);
    });

    it('a slot taken over while its images decode never turns READY, and lets its view go once '
        + 'they finish', async () => {
        const next = findSlotView(FoliateSlotRoleEnum.Next);
        const decoded = holdImageDecode(next);
        await openWithoutPreloadAsync(4);
        coordinator.startPreloadNextAsync(4).catch(() => undefined);
        await settleAsync();
        expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);
        expect(next.renderer!.loads).toEqual([5]);

        await findSlotView(FoliateSlotRoleEnum.Active).renderer!.goTo({ index: 8, anchor: () => 0 });
        coordinator.notifyActiveSectionChanged(8);
        expect(next.isConnected).toBe(true);
        decoded();
        await settleAsync();

        expect(next.close).toHaveBeenCalledTimes(1);
        expect(next.isConnected).toBe(false);
        expect(listRoleViews().next).not.toBe(next);
        expect(consoleSpies[0]).not.toHaveBeenCalledWith('[Preload] READY', expect.anything());
    });

    // ── The sections a read-aloud voice reads ──
    //
    // N is the section the voice reads; N+1 the one after it in the reading
    // order. Either one is kept laid out off-screen while read-aloud lasts.

    describe('the sections the voice reads are kept', () => {
        /** The views kept off-screen for the voice now. */
        function findVoiceViews(): Array<FoliateViewFake> {
            return Array.from(container.querySelectorAll<FoliateViewFake>(`[data-slot="${VOICE_SLOT_ROLE}"]`));
        }

        /** The sections the views kept for the voice hold, in ascending order. */
        function findVoiceSections(): Array<number> {
            return findVoiceViews().flatMap((view) => view.renderer?.loads ?? []).sort((a, b) => a - b);
        }

        /** Every temporary view ever created, let go or not. */
        function findTemporaryViewsEverCreated(): Array<FoliateViewFake> {
            return createdViews.filter((view) => view.getAttribute('data-slot') === TEMPORARY_SLOT_ROLE);
        }

        /** How many times section [index] has been laid out, in any view. */
        function countLayoutsOf(index: number): number {
            return createdViews.flatMap((view) => view.renderer?.loads ?? []).filter((i) => i === index).length;
        }

        /** The sections every loaded document belongs to, in ascending order. */
        function findLoadedSections(): Array<number> {
            return coordinator.getAllLoadedContents().map(({ index }) => index).sort((a, b) => a - b);
        }

        /** The view in viewport navigates to [section] in place, as a jump from the table of contents does. */
        async function jumpInPlaceAsync(section: number): Promise<void> {
            await findSlotView(FoliateSlotRoleEnum.Active).renderer!.goTo({ index: section, anchor: () => 0 });
            coordinator.notifyActiveSectionChanged(section);
        }

        /** The reader turns into [section], held by the prev or the next slot, and its neighbour preloads. */
        async function swapToAsync(section: number): Promise<void> {
            await expect(coordinator.swapToSectionAsync(section, () => 0)).resolves.toBe(true);
            await settleAsync();
        }

        /**
         * The voice reads section 4, and the reader has jumped to section 11:
         * no view holds 4 or 5 any more.
         */
        async function openFarFromVoiceAsync(): Promise<void> {
            await openWithoutPreloadAsync(4);
            coordinator.followVoiceSection(4);
            await jumpInPlaceAsync(11);
            await settleAsync();
        }

        /** Reads the first line of section [index]. */
        function readFirstLineAsync(index: number): Promise<string | null> {
            return readLaidOutSectionAsync(coordinator, index, (doc: Document) => readFirstLineOf(doc));
        }

        // ── kept when a slot lets it go ──

        it('but not one that cannot be reached: the read fails rather than read a blank page', async () => {
            await openFarFromVoiceAsync();
            const unreachable = jest.spyOn(FoliateBookEntryDataSource.prototype, 'hasUnreachableSection').mockReturnValue(true);
            const read = jest.fn();

            await expect(readLaidOutSectionAsync(coordinator, 4, read)).rejects.toMatchObject({ name: 'FoliateSectionUnreachableError' });

            expect(read).not.toHaveBeenCalled();
            expect(findVoiceViews()).toEqual([]);
            unreachable.mockRestore();
        });

        it('the voice\'s section is kept off-screen once swaps leave it behind, and is read from there',
            async () => {
                await openAtAsync(4);
                coordinator.followVoiceSection(4);
                const view4 = findSlotView(FoliateSlotRoleEnum.Active);

                await swapToAsync(5);
                await swapToAsync(6);

                expect(Object.values(listRoleViews())).not.toContain(view4);
                expect(view4.isConnected).toBe(true);
                expect(view4.close).not.toHaveBeenCalled();
                expect(view4.getAttribute('data-slot')).toBe(VOICE_SLOT_ROLE);
                const read = jest.fn((doc: Document) => readFirstLineOf(doc));
                await expect(readLaidOutSectionAsync(coordinator, 4, read)).resolves.toBe('Section 4, page 1.');
                expect(read.mock.calls[0][0]).toBe(findDocOf(view4));
                expect(countLayoutsOf(4)).toBe(1);
                expect(findTemporaryViewsEverCreated()).toEqual([]);
            });

        it('a section neither the voice\'s nor the one after it is let go as before', async () => {
            await openAtAsync(4);
            coordinator.followVoiceSection(4);
            const view3 = findSlotView(FoliateSlotRoleEnum.Prev);

            await swapToAsync(5);

            expect(view3.close).toHaveBeenCalledTimes(1);
            expect(view3.isConnected).toBe(false);
            expect(findVoiceViews()).toEqual([]);
        });

        it('the section after the voice\'s is kept too once swaps leave it behind; one past it is let go',
            async () => {
                await openAtAsync(4);
                coordinator.followVoiceSection(4);
                const view4 = findSlotView(FoliateSlotRoleEnum.Active);
                const view5 = findSlotView(FoliateSlotRoleEnum.Next);

                await swapToAsync(5);
                await swapToAsync(6);
                await swapToAsync(7);
                const view6 = listRoleViews().prev;
                await swapToAsync(8);

                expect(findVoiceViews()).toHaveLength(2);
                expect(findVoiceViews()).toEqual(expect.arrayContaining([view4, view5]));
                expect(view5.close).not.toHaveBeenCalled();
                expect(view6.close).toHaveBeenCalledTimes(1);
                expect(view6.isConnected).toBe(false);
                expect(countLayoutsOf(5)).toBe(1);
            });

        it('the READY next slot holding the section after the voice\'s is kept when a jump leaves it '
            + 'not adjacent', async () => {
            await openAtAsync(4);
            coordinator.followVoiceSection(4);
            const view3 = findSlotView(FoliateSlotRoleEnum.Prev);
            const view5 = findSlotView(FoliateSlotRoleEnum.Next);

            await jumpInPlaceAsync(9);
            await settleAsync();

            expect(findVoiceViews()).toEqual([view5]);
            expect(view5.close).not.toHaveBeenCalled();
            expect(view3.isConnected).toBe(false);
            const read = jest.fn((doc: Document) => readFirstLineOf(doc));
            await expect(readLaidOutSectionAsync(coordinator, 5, read)).resolves.toBe('Section 5, page 1.');
            expect(read.mock.calls[0][0]).toBe(findDocOf(view5));
            expect(findTemporaryViewsEverCreated()).toEqual([]);
        });

        it('a slot still loading the section after the voice\'s is not kept: it is let go once its load '
            + 'ends, as before', async () => {
            const next = findSlotView(FoliateSlotRoleEnum.Next);
            const release = holdFirstLoad(next);
            await openWithoutPreloadAsync(4);
            coordinator.followVoiceSection(4);
            coordinator.startPreloadNextAsync(4).catch(() => undefined);
            await settleAsync();
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);

            await jumpInPlaceAsync(9);
            release();
            await settleAsync();

            expect(next.close).toHaveBeenCalledTimes(1);
            expect(next.isConnected).toBe(false);
            expect(findVoiceViews()).toEqual([]);
        });

        /** The declarations of the sass rule [selector], one per indented line under it. */
        function findSassDeclarations(sass: string, selector: string): Array<string> {
            const lines = sass.split('\n');
            const start = lines.indexOf(selector);
            expect(start).toBeGreaterThanOrEqual(0);
            const declarations: Array<string> = [];
            for (const line of lines.slice(start + 1)) {
                if (!/^\s+\S/.test(line)) break;
                declarations.push(line.trim());
            }
            return declarations;
        }

        it('a view kept for the voice is in the page off-screen, laid out as the next slot is', () => {
            const sass = fs.readFileSync(path.join(__dirname, '../../../../../src/sass/main.sass'), 'utf8');

            const voice = findSassDeclarations(sass, `foliate-view[data-slot="${VOICE_SLOT_ROLE}"]`);

            // Hidden text is not read: the reads judge what is shown by its computed style.
            expect(voice).toEqual(findSassDeclarations(sass, 'foliate-view[data-slot="next"]'));
            expect(voice).toEqual(['transform: translateX(-100%)']);
            expect(voice.filter((declaration) => /^(display|visibility)\s*:/.test(declaration))).toEqual([]);
        });

        it('no view out of viewport stands to the right, where the browser could scroll to it (gotcha #56)', () => {
            const sass = fs.readFileSync(path.join(__dirname, '../../../../../src/sass/main.sass'), 'utf8');

            for (const role of Object.values(FoliateSlotRoleEnum)) {
                if (role !== FoliateSlotRoleEnum.Active) {
                    expect(findSassDeclarations(sass, `foliate-view[data-slot="${role}"]`))
                        .toEqual(['transform: translateX(-100%)']);
                }
            }
        });

        it('a view kept for the voice is inert', async () => {
            await openFarFromVoiceAsync();
            await readFirstLineAsync(4);

            const [kept] = findVoiceViews();

            expect(kept.hasAttribute('inert')).toBe(true);
        });

        // ── the view in viewport comes to hold the voice's section ──

        it('a view kept for the voice is let go once the view in viewport moves in place onto its '
            + 'section, and a later read of it reads the view in viewport, laying nothing out', async () => {
            await openFarFromVoiceAsync();
            await readFirstLineAsync(4);
            const [kept] = findVoiceViews();
            expect(kept.renderer!.loads).toEqual([4]);

            await jumpInPlaceAsync(4);
            await settleAsync();

            expect([listRoleViews().prev, listRoleViews().next].flatMap((view) => view.renderer?.loads ?? []))
                .not.toContain(4);
            expect(kept.close).toHaveBeenCalledTimes(1);
            expect(kept.isConnected).toBe(false);
            expect(findVoiceViews()).toEqual([]);
            const layouts = countLayoutsOf(4);
            const read = jest.fn((doc: Document) => readFirstLineOf(doc));
            await expect(readLaidOutSectionAsync(coordinator, 4, read)).resolves.toBe('Section 4, page 1.');
            expect(read.mock.calls[0][0]).toBe(findDocOf(findSlotView(FoliateSlotRoleEnum.Active)));
            expect(countLayoutsOf(4)).toBe(layouts);
            expect(findTemporaryViewsEverCreated()).toEqual([]);
        });

        // ── no second copy ──

        it.each([
            ['in view', 4],
            ['in the prev slot', 3],
        ])('the voice\'s section %s and the one after it are laid out no second time', async (_, voice) => {
            await openAtAsync(4);
            const created = createdViews.length;

            coordinator.followVoiceSection(voice);
            await expect(readFirstLineAsync(voice)).resolves.toBe(`Section ${voice}, page 1.`);
            await expect(readFirstLineAsync(voice + 1)).resolves.toBe(`Section ${voice + 1}, page 1.`);
            await settleAsync();

            expect(createdViews).toHaveLength(created);
            expect(findVoiceViews()).toEqual([]);
            expect(countLayoutsOf(voice)).toBe(1);
            expect(countLayoutsOf(voice + 1)).toBe(1);
        });

        // ── laid out when asked for, then kept ──

        it('nothing is laid out for the voice before a read asks for it', async () => {
            await openFarFromVoiceAsync();

            expect(findVoiceViews()).toEqual([]);
            expect(countLayoutsOf(5)).toBe(0);
        });

        it.each([
            ['the voice\'s section', 4],
            ['the section after the voice\'s', 5],
        ])('a read of %s no view holds lays it out once in a view kept for the voice, with no temporary '
            + 'view, and a second read reuses it', async (_, section) => {
            await openFarFromVoiceAsync();
            const before = takeSlotsSnapshot();

            const firstRead = jest.fn((doc: Document) => readFirstLineOf(doc));
            await expect(readLaidOutSectionAsync(coordinator, section, firstRead))
                .resolves.toBe(`Section ${section}, page 1.`);
            await settleAsync();

            const [kept] = findVoiceViews();
            expect(findVoiceSections()).toEqual([section]);
            expect(firstRead.mock.calls[0][0]).toBe(findDocOf(kept));
            expect(kept.isConnected).toBe(true);
            expect(kept.close).not.toHaveBeenCalled();
            expect(findTemporaryViewsEverCreated()).toEqual([]);

            const secondRead = jest.fn((doc: Document) => readFirstLineOf(doc));
            await expect(readLaidOutSectionAsync(coordinator, section, secondRead))
                .resolves.toBe(`Section ${section}, page 1.`);
            expect(secondRead.mock.calls[0][0]).toBe(findDocOf(kept));
            expect(kept.renderer!.loads).toEqual([section]);
            expect(findVoiceViews()).toEqual([kept]);
            const now = takeSlotsSnapshot();
            expect(now.views).toEqual(before.views);
            expect(now.places).toEqual(before.places);
            expect(now.states).toEqual(before.states);
        });

        it('a read of a section neither the voice\'s nor the one after it still uses a temporary view',
            async () => {
                await openFarFromVoiceAsync();

                await expect(readFirstLineAsync(9)).resolves.toBe('Section 9, page 1.');

                const [temporary] = findTemporaryViewsEverCreated();
                expect(temporary.renderer!.loads).toEqual([9]);
                expect(temporary.isConnected).toBe(false);
                expect(findVoiceViews()).toEqual([]);
            });

        it('two reads of the voice\'s section at once share one layout', async () => {
            await openFarFromVoiceAsync();
            const reading = buildHeldPromise();

            const results = [
                readLaidOutSectionAsync(coordinator, 4, async (doc: Document) => {
                    await reading.promise;
                    return readFirstLineOf(doc);
                }),
                readFirstLineAsync(4),
            ];
            await settleAsync();
            reading.release();

            await expect(Promise.all(results)).resolves.toEqual(['Section 4, page 1.', 'Section 4, page 1.']);
            expect(findVoiceSections()).toEqual([4]);
            expect(countLayoutsOf(4)).toBe(2);
            expect(findTemporaryViewsEverCreated()).toEqual([]);
        });

        it('a read waiting on the voice\'s section loading in a view kept for the voice, whose copy is '
            + 'let go once the prev slot is READY with it, reads the prev slot\'s document, with no temporary view',
        async () => {
            await openWithoutPreloadAsync(5);
            coordinator.followVoiceSection(4);
            let releaseVoiceLoad: (failure?: Error) => void = () => undefined;
            onFoliateViewCreated = (view) => {
                releaseVoiceLoad = holdFirstLoad(view);
            };
            const read = jest.fn((doc: Document) => readFirstLineOf(doc));
            const result = readLaidOutSectionAsync(coordinator, 4, read);
            onFoliateViewCreated = null;
            await settleAsync();
            const [voiceView] = findVoiceViews();
            expect(read).not.toHaveBeenCalled();

            await coordinator.startPreloadPrevAsync(5);
            expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
            releaseVoiceLoad();

            await expect(result).resolves.toBe('Section 4, page 1.');

            const prev = listRoleViews().prev;
            expect(read).toHaveBeenCalledTimes(1);
            expect(read.mock.calls[0][0]).toBe(findDocOf(prev));
            expect(prev.renderer!.loads).toEqual([4]);
            expect(findTemporaryViewsEverCreated()).toEqual([]);
            await settleAsync();
            expect(voiceView.isConnected).toBe(false);
            expect(findVoiceViews()).toEqual([]);
        });

        it('a view kept for the voice stays while the next slot is still loading its section, and a read '
            + 'of it reads that view without waiting; it is let go once the next slot is READY with it', async () => {
            await openFarFromVoiceAsync();
            await readFirstLineAsync(4);
            const [kept] = findVoiceViews();
            await jumpInPlaceAsync(3);
            const release = holdFirstLoad(findSlotView(FoliateSlotRoleEnum.Next));
            coordinator.startPreloadNextAsync(3).catch(() => undefined);
            await settleAsync();
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Loading);

            coordinator.followVoiceSection(4);

            expect(kept.close).not.toHaveBeenCalled();
            expect(kept.isConnected).toBe(true);
            const read = jest.fn((doc: Document) => readFirstLineOf(doc));
            await expect(readLaidOutSectionAsync(coordinator, 4, read)).resolves.toBe('Section 4, page 1.');
            expect(read.mock.calls[0][0]).toBe(findDocOf(kept));

            release();
            await settleAsync();

            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
            expect(kept.close).toHaveBeenCalledTimes(1);
            expect(kept.isConnected).toBe(false);
            expect(findVoiceViews()).toEqual([]);
        });

        // ── the voice moves on ──

        it('when the voice moves on to the next section, the copy of that section stays, the old one is '
            + 'let go, and the section after the new one is laid out once asked for', async () => {
            await openFarFromVoiceAsync();
            await readFirstLineAsync(4);
            await readFirstLineAsync(5);
            const [view4] = findVoiceViews().filter((view) => view.renderer!.loads[0] === 4);
            const [view5] = findVoiceViews().filter((view) => view.renderer!.loads[0] === 5);

            coordinator.followVoiceSection(5);
            await settleAsync();

            expect(view4.close).toHaveBeenCalledTimes(1);
            expect(view4.isConnected).toBe(false);
            expect(view5.isConnected).toBe(true);
            expect(view5.close).not.toHaveBeenCalled();
            const read = jest.fn((doc: Document) => readFirstLineOf(doc));
            await expect(readLaidOutSectionAsync(coordinator, 5, read)).resolves.toBe('Section 5, page 1.');
            expect(read.mock.calls[0][0]).toBe(findDocOf(view5));

            await expect(readFirstLineAsync(6)).resolves.toBe('Section 6, page 1.');
            expect(findVoiceSections()).toEqual([5, 6]);
            expect(countLayoutsOf(5)).toBe(1);
            expect(findTemporaryViewsEverCreated()).toEqual([]);
        });

        it('a section the voice leaves that one of the three slots holds stays in that slot', async () => {
            await openAtAsync(5);
            const prev = findSlotView(FoliateSlotRoleEnum.Prev);
            coordinator.followVoiceSection(4);

            coordinator.followVoiceSection(5);
            await settleAsync();

            expect(listRoleViews().prev).toBe(prev);
            expect(prev.close).not.toHaveBeenCalled();
            expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        });

        // ── settings reach the views kept for the voice ──

        it('styles, column count and inline size broadcast reach a view kept for the voice, and its '
            + 'document is among every loaded one', async () => {
            await openFarFromVoiceAsync();
            await readFirstLineAsync(4);
            const [kept] = findVoiceViews();
            const renderer = kept.renderer!;
            const css = 'body { color: red; }';

            coordinator.broadcastStyles(css);
            coordinator.broadcastColumnCount(2);
            coordinator.broadcastMaxInlineSize('720px');
            coordinator.broadcastRootClass('reader-justified', true);

            expect(renderer.setStyles).toHaveBeenLastCalledWith(css);
            expect(renderer.setAttribute).toHaveBeenCalledWith('max-column-count', '2');
            expect(renderer.setAttribute).toHaveBeenCalledWith('max-inline-size', '720px');
            expect(renderer.render).toHaveBeenCalledTimes(2);
            expect(findDocOf(kept).documentElement.classList.contains('reader-justified')).toBe(true);
            expect(findLoadedSections()).toEqual([4, 11]);
        });

        it('a view kept for the voice laid out after the settings were broadcast lays its section out '
            + 'in them, set before it is turned to', async () => {
            coordinator.broadcastStyles('html { font-size: 32px; }');
            coordinator.broadcastColumnCount(1);
            await openFarFromVoiceAsync();

            await readFirstLineAsync(4);

            const [kept] = findVoiceViews();
            const renderer = kept.renderer!;
            const turnedAt = renderer.goTo.mock.invocationCallOrder[0];
            expect(renderer.setStyles.mock.invocationCallOrder[0]).toBeLessThan(turnedAt);
            expect(renderer.setAttribute.mock.invocationCallOrder[0]).toBeLessThan(turnedAt);
            // Twice the base font lays the section's 4 pages out on 8.
            expect(renderer.textPages).toBe(8);
        });

        it('a view kept for the voice is laid out again in a new font size', async () => {
            await openFarFromVoiceAsync();
            await readFirstLineAsync(4);
            const [kept] = findVoiceViews();
            expect(kept.renderer!.textPages).toBe(4);

            coordinator.broadcastStyles('html { font-size: 32px; }');

            expect(kept.renderer!.textPages).toBe(8);
            expect(kept.renderer!.loads).toEqual([4]);
        });

        // ── released when read-aloud ends ──

        it('releasing closes and removes every view kept for the voice and leaves the three slots as '
            + 'they were', async () => {
            await openFarFromVoiceAsync();
            const before = takeSlotsSnapshot();
            await readFirstLineAsync(4);
            await readFirstLineAsync(5);
            const kept = findVoiceViews();
            expect(kept).toHaveLength(2);

            coordinator.releaseVoiceSections();
            await settleAsync();

            for (const view of kept) {
                expect(view.close).toHaveBeenCalledTimes(1);
                expect(view.isConnected).toBe(false);
            }
            expect(findVoiceViews()).toEqual([]);
            expectSlotsAsBefore(before);
        });

        it('once released, a read of the section the voice read uses a temporary view again',
            async () => {
                await openFarFromVoiceAsync();
                await readFirstLineAsync(4);

                coordinator.releaseVoiceSections();
                await expect(readFirstLineAsync(4)).resolves.toBe('Section 4, page 1.');
                await settleAsync();

                const [temporary] = findTemporaryViewsEverCreated();
                expect(temporary.renderer!.loads).toEqual([4]);
                expect(temporary.isConnected).toBe(false);
                expect(findVoiceViews()).toEqual([]);
            });

        // ── a layout that fails ──

        /** Makes the next view created fail its first open with [failure]. */
        function failOpen(view: FoliateViewFake, failure: Error): void {
            view.open.mockRejectedValueOnce(failure);
        }

        /** Makes the next view created open, then fail laying out its first section with [failure]. */
        function failLayout(view: FoliateViewFake, failure: Error): void {
            const open = view.open.getMockImplementation()!;
            view.open.mockImplementationOnce(async (book: FoliateBookFake) => {
                await open(book);
                view.renderer!.goTo.mockRejectedValueOnce(failure);
            });
        }

        it.each([
            ['the book is refused', failOpen],
            ['the section fails to lay out', failLayout],
        ])('when %s, a read of the voice\'s section fails as a temporary view\'s does, keeps nothing, '
            + 'and the next read lays it out again', async (_, fail) => {
            await openFarFromVoiceAsync();
            const before = takeSlotsSnapshot();
            const failure = new Error('section refused');
            onFoliateViewCreated = (view) => fail(view, failure);

            await expect(readFirstLineAsync(4)).rejects.toBe(failure);
            await settleAsync();

            expect(findVoiceViews()).toEqual([]);
            expect(createdViews.filter((view) => view.isConnected && !Object.values(listRoleViews()).includes(view)))
                .toEqual([]);
            expectSlotsAsBefore(before);

            onFoliateViewCreated = null;
            await expect(readFirstLineAsync(4)).resolves.toBe('Section 4, page 1.');
            expect(findVoiceSections()).toEqual([4]);
        });

        it('when the section after the voice\'s fails to lay out, the view kept for the voice\'s section '
            + 'stays and is read from, laid out no second time', async () => {
            await openFarFromVoiceAsync();
            await readFirstLineAsync(4);
            const [kept] = findVoiceViews();
            const layoutCount = countLayoutsOf(4);
            const failure = new Error('section refused');
            onFoliateViewCreated = (view) => failOpen(view, failure);

            await expect(readFirstLineAsync(5)).rejects.toBe(failure);
            onFoliateViewCreated = null;
            await settleAsync();

            const read = jest.fn((doc: Document) => readFirstLineOf(doc));
            await expect(readLaidOutSectionAsync(coordinator, 4, read)).resolves.toBe('Section 4, page 1.');
            expect(read.mock.calls[0][0]).toBe(findDocOf(kept));
            expect(countLayoutsOf(4)).toBe(layoutCount);
            expect(findVoiceViews()).toEqual([kept]);
        });

        // ── A preload whose own failure handling fails ──

        /** The preload's own failure log throws [loggerFailure], so the failure leaves the preload. */
        function throwFromPreloadFailureLog(loggerFailure: Error): jest.SpyInstance {
            const warn = consoleSpies[1];
            warn.mockImplementation((message: unknown) => {
                if (message === '[Preload] failed') throw loggerFailure;
            });
            return warn;
        }

        /**
         * The reader stands at [section] with no neighbour preloaded, and the
         * voice's section 4 is pulled into view while every new view's book
         * fails to open and the preload's own failure log throws.
         */
        async function expectPullToLogPreloadFailureAsync(section: number, logged: string): Promise<void> {
            await openWithoutPreloadAsync(section);
            coordinator.followVoiceSection(4);
            await readFirstLineAsync(4);
            const [view4] = findVoiceViews();
            onFoliateViewCreated = (view) => failOpen(view, new Error('book refused'));
            const loggerFailure = new Error('logger failed');
            const warn = throwFromPreloadFailureLog(loggerFailure);

            await expect(coordinator.swapToSectionAsync(4, () => 0)).resolves.toBe(true);
            await settleAsync();

            expect(warn).toHaveBeenCalledWith(logged, loggerFailure);
            expect(coordinator.activeView).toBe(view4);
            expect(view4.renderer!.loads).toEqual([4]);
        }

        it('a pull forward whose preload beside it fails past its own error handling is logged as such, '
            + 'and the pull still lands', async () => {
            await expectPullToLogPreloadFailureAsync(2, '[Preload] post-swap next spawn failed');
        });

        describe('a pull back preloads only an empty next slot at once', () => {
            it('a pull back whose preload of the empty next slot fails past its own error handling is logged '
                + 'as such, and the pull still lands', async () => {
                await expectPullToLogPreloadFailureAsync(7, '[Preload] post-swap next spawn failed');
            });
        });

        it('a turn back whose preload of the new prev side fails past its own error handling is logged '
            + 'as such, and the turn still lands', async () => {
            await openAtAsync(5);
            const view4 = findSlotView(FoliateSlotRoleEnum.Prev);
            onFoliateViewCreated = (view) => failOpen(view, new Error('book refused'));
            const loggerFailure = new Error('logger failed');
            const warn = throwFromPreloadFailureLog(loggerFailure);

            await expect(coordinator.swapToSectionAsync(4, () => 0)).resolves.toBe(true);
            await settleAsync();

            expect(warn).toHaveBeenCalledWith('[Preload] post-swap prev spawn failed', loggerFailure);
            expect(coordinator.activeView).toBe(view4);
            expect(findSlotView(FoliateSlotRoleEnum.Active)).toBe(view4);
            onFoliateViewCreated = null;
            await expect(readFirstLineAsync(4)).resolves.toBe('Section 4, page 1.');
        });

        it('a layout for the voice that fails past its own error handling is logged as such, and the read '
            + 'still gets the section', async () => {
            await openFarFromVoiceAsync();
            onFoliateViewCreated = (view) => {
                failOpen(view, new Error('book refused'));
                onFoliateViewCreated = null;
            };
            const loggerFailure = new Error('logger failed');
            const warn = throwFromPreloadFailureLog(loggerFailure);

            await expect(readFirstLineAsync(4)).resolves.toBe('Section 4, page 1.');
            await settleAsync();

            expect(warn).toHaveBeenCalledWith('[Preload] read-triggered voice spawn failed', loggerFailure);
        });

        // ── no voice, nothing kept ──

        it('with no voice, a section swaps leave behind is let go and a read of it uses a temporary view',
            async () => {
                await openAtAsync(4);
                const view4 = findSlotView(FoliateSlotRoleEnum.Active);

                await swapToAsync(5);
                await swapToAsync(6);

                expect(view4.close).toHaveBeenCalledTimes(1);
                expect(view4.isConnected).toBe(false);
                expect(findVoiceViews()).toEqual([]);
                await expect(readFirstLineAsync(4)).resolves.toBe('Section 4, page 1.');
                expect(findTemporaryViewsEverCreated()).toHaveLength(1);
                expect(findVoiceViews()).toEqual([]);
            });

        it('releasing with no voice changes nothing', async () => {
            await openAtAsync(4);
            const before = takeSlotsSnapshot();

            coordinator.releaseVoiceSections();
            await settleAsync();

            expectSlotsAsBefore(before);
            expect(createdViews.every((view) => view.close.mock.calls.length === 0)).toBe(true);
        });
    });
});
