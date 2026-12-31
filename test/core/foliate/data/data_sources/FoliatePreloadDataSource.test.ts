import { FoliateBookEntryDataSource } from '@src/core/foliate/data/data_sources/FoliateBookEntryDataSource';
import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';
// chapter preload — `FoliatePreloadDataSource` test coverage.
//
// **What this file pins.** The coordinator owns 3 `<foliate-view>` slots
// (active / prev / next), routes broadcasts to all slots that have a
// renderer, performs cross-chapter swap by flipping `data-slot`
// attributes (atomic CSS commit), invalidates stale prev/next slots
// when active relocates to a non-adjacent section, and disposes a
// slot's view via `view.close()` + `view.remove()` to avoid the
// detached-ResizeObserver crash.
//
// **Test design technique.** Each test is one of:
// - **State-transition** (slot lifecycle: IDLE → LOADING → READY →
//   ACTIVE → discarded), pinned at every transition the coordinator
//   exposes.
// - **Decision-table** (broadcast iteration: 3 slots × {has renderer,
//   no renderer} → broadcast hits the slots that have a renderer).
// - **Boundary-value** (whether a slot can be swapped in, per state
//   value; `findAdjacentLinearIndex` past the end of
//   `book.sections`).
// - **Mutation pin** (swap sequencing: `setAttribute('data-slot',
//   ...)` for new active happens BEFORE old active so a regression
//   that swapped the order would be caught; `disposeSlotView` calls
//   `view.close()` BEFORE `view.remove()`).
//
// What these tests pin: the host's setState is delivered on a swap (a
// synthetic `load` plus a forced `render()` whose own relocate follows the
// synthetic load); a slot's disposal releases its listeners; `view.close()` runs
// before `view.remove()`; and a backward preload lands on the last page of
// the previous chapter, because `view.goTo(index)` defaults its anchor to
// fraction 0 and the direction-aware anchor must be passed explicitly.

import { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';
import { FoliateStaleColumnizeDataSource } from '@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';
import { FoliateSlotStateEnum } from '@src/core/foliate/domain/entities/FoliateSlotStateEnum';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { readNextSlotState, readPrevSlotState } from '../../../../support/SlotStates';
import type { FoliateGoToTargetEntity } from '@src/core/foliate/domain/entities/FoliateGoToTargetEntity';

/** A section of the book; a \`linear\` of \`'no'\` keeps it out of the reading order. */
class MockSection {
    constructor(readonly linear?: string) {}
}

/** The book a view holds, as far as the coordinator reads it: its sections. */
class MockBook {
    constructor(readonly sections: MockSection[]) {}
}

/** A foliate paginator, with a spy for each thing the coordinator asks of it. */
class MockRenderer {
    setStyles = jest.fn();
    setAttribute = jest.fn();

    toggleAttribute = jest.fn();
    render = jest.fn();
    getContents = jest.fn().mockReturnValue([]);
    // Production calls `slot.view.renderer.goTo({ index, anchor })`
    // for preload navigation — the `anchor` parameter is what
    // distinguishes prev preload (anchor 1, last page of target)
    // from next preload (anchor 0, first page). Routing this through
    // `view.goTo(index)` would erase the asymmetry and silently land
    // backward swaps on the first page of the previous chapter — the
    // bug pinned by the backward-swap test.
    goTo = jest.fn().mockResolvedValue(undefined);

    readonly shadowRoot = document.createElement('div').attachShadow({ mode: 'open' });
}

/** A `<foliate-view>` the coordinator creates, with a spy for each thing it asks of it. */
class MockView extends HTMLElement {
    open = jest.fn().mockResolvedValue(undefined);
    close = jest.fn();
    book: MockBook | null = null;
    lastLocation: unknown = null;
    // null until view.open(); broadcast must skip
    renderer: MockRenderer | null = null;
}

customElements.define('mock-foliate-view', MockView);

// Track every `<foliate-view>` mock the coordinator creates so each
// test can assert per-slot behaviour. Reset in `beforeEach`.
let createdViews: MockView[] = [];

/**
 * A stand-in for a book the entry loader built — a new object per call, as
 * each `openBookAsync()` builds a new foliate `EPUB`.
 */
function preloadBook(): MockBook {
    return new MockBook(Array.from({ length: 10 }, () => new MockSection()));
}

function buildMockRenderer(): MockRenderer {
    return new MockRenderer();
}

const originalCreateElement = document.createElement.bind(document);
jest.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    if (tag === 'foliate-view') {
        const el = originalCreateElement('mock-foliate-view') as MockView;
        el.setAttribute('data-testid', 'foliate-view');
        createdViews.push(el);
        return el;
    }
    return originalCreateElement(tag);
});

describe('FoliatePreloadDataSource', () => {
    let container: HTMLElement;
    let coordinator: FoliatePreloadDataSource;

    beforeEach(() => {
        createdViews = [];
        container = document.createElement('div');
        document.body.appendChild(container);
        coordinator = new FoliatePreloadDataSource(container, new FoliateStaleColumnizeDataSource(), new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource()), new FoliateBookEntryDataSource());
    });

    afterEach(() => {
        // The container is what we own to remove from document; it takes
        // the slot views with it.
        if (container.parentNode) {
            container.parentNode.removeChild(container);
        }
    });

    // ── Slot lifecycle: construction ────────────────────────────────────

    describe('construction creates 3 sibling foliate-view slots', () => {
        it('creates exactly 3 `<foliate-view>` elements (active, '
            + 'prev, next) inside the container', () => {
            expect(createdViews).toHaveLength(3);
            const slots = createdViews.map(v => v.getAttribute('data-slot'));
            expect(slots).toEqual(['active', 'prev', 'next']);
            // Every slot must be a child of the container.
            for (const v of createdViews) {
                expect(v.parentNode).toBe(container);
            }
        });

        it('only the active slot is reachable via `activeView`; '
            + 'the other two are off-screen prev/next slots', () => {
            const active = coordinator.activeView as MockView;
            expect(active).toBe(createdViews[0]);
            expect(active.getAttribute('data-slot')).toBe('active');
        });

        it('prev and next slots start in IDLE state', () => {
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
            expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
        });
    });

    // ── Broadcast distribution ──────────────────────────────────────────

    describe('broadcasts route to every slot that has a renderer', () => {
        it('`broadcastStyles` calls `setStyles(css)` on every '
            + 'slot whose view has a non-null renderer; slots without a '
            + 'renderer (still IDLE) are silently skipped', () => {
            // Give all 3 views a renderer (simulating each having
            // opened a book).
            const renderers = createdViews.map(() => buildMockRenderer());
            createdViews.forEach((v, i) => {
                v.renderer = renderers[i];
            });

            coordinator.broadcastStyles('body { color: red; }');

            for (const r of renderers) {
                expect(r.setStyles).toHaveBeenCalledTimes(1);
                expect(r.setStyles).toHaveBeenCalledWith(
                    'body { color: red; }'
                );
            }
        });

        it('when a slot has no renderer (IDLE — book never '
            + 'opened), broadcastStyles silently skips it. Decision-table '
            + 'cell: 1 of 3 slots has a renderer → 1 setStyles call', () => {
            const renderer = buildMockRenderer();
            // Active has a renderer; prev/next don't (still IDLE).
            createdViews[0].renderer = renderer;
            createdViews[1].renderer = null;
            createdViews[2].renderer = null;

            coordinator.broadcastStyles('body { color: red; }');

            expect(renderer.setStyles).toHaveBeenCalledTimes(1);
            // No exception thrown; the null-renderer slots are
            // tolerated. The mutation pin is implicit: removing the
            // `if (slot.view.renderer)` guard would crash on
            // `null.setStyles(...)`.
        });

        it('`broadcastColumnCount` sets `max-column-count` and '
            + 'forces re-layout via `render()` on every slot with a '
            + 'renderer (mirrors `broadcastStyles` distribution rule)', () => {
            const renderers = createdViews.map(() => buildMockRenderer());
            createdViews.forEach((v, i) => {
                v.renderer = renderers[i];
            });

            coordinator.broadcastColumnCount(2);

            for (const r of renderers) {
                expect(r.setAttribute).toHaveBeenCalledWith(
                    'max-column-count',
                    '2'
                );
                expect(r.render).toHaveBeenCalledTimes(1);
            }
        });

        it('`broadcastMaxInlineSize` sets `max-inline-size` and '
            + 'forces re-layout on every slot with a renderer', () => {
            const renderers = createdViews.map(() => buildMockRenderer());
            createdViews.forEach((v, i) => {
                v.renderer = renderers[i];
            });

            coordinator.broadcastMaxInlineSize('720px');

            for (const r of renderers) {
                expect(r.setAttribute).toHaveBeenCalledWith(
                    'max-inline-size',
                    '720px'
                );
                expect(r.render).toHaveBeenCalledTimes(1);
            }
        });

        it.each([
            [false, true],
            [true, false],
        ])('`broadcastSwipeEnabled(%s)` sets `no-swipe` to %s on every slot with a paginator, laying nothing out', (isEnabled, isOff) => {
            const renderers = createdViews.map(() => buildMockRenderer());
            createdViews.forEach((v, i) => {
                v.renderer = renderers[i];
            });
            createdViews[2].isFixedLayout = true;

            coordinator.broadcastSwipeEnabled(isEnabled);

            expect(renderers.map((r) => r.toggleAttribute.mock.calls)).toEqual([[['no-swipe', isOff]], [['no-swipe', isOff]], []]);
            expect(renderers.map((r) => r.render.mock.calls.length)).toEqual([0, 0, 0]);
        });

        it.each([
            ['the swipe turned off', false, true],
            ['the swipe turned off and on again', true, false],
            ['no word on the swipe', null, false],
        ])('a slot that opens after %s follows it', (_name, isEnabled, isOff) => {
            if (isEnabled !== null) {
                coordinator.broadcastSwipeEnabled(false);
                coordinator.broadcastSwipeEnabled(isEnabled);
            }
            const activeRenderer = buildMockRenderer();
            createdViews[0].renderer = activeRenderer;

            coordinator.applyCachedSettingsToActiveView();

            expect(activeRenderer.toggleAttribute.mock.calls).toContainEqual(['no-swipe', isOff]);
        });

        it('[#46] a slot that opens never turns the page under a selection', () => {
            const activeRenderer = buildMockRenderer();
            createdViews[0].renderer = activeRenderer;

            coordinator.applyCachedSettingsToActiveView();

            expect(activeRenderer.toggleAttribute.mock.calls).toContainEqual(['no-selection-turn', true]);
        });

        it('[#8] a slot that opens keeps vertical text in one column, whatever count is asked for', () => {
            coordinator.broadcastColumnCount(2);
            const activeRenderer = buildMockRenderer();
            createdViews[0].renderer = activeRenderer;

            coordinator.applyCachedSettingsToActiveView();

            expect(activeRenderer.shadowRoot.querySelector('style')?.textContent)
                .toBe('#top.vertical { --_max-column-count: 1 !important; }');
        });

        it('`applyCachedSettingsToActiveView` applies the cached '
            + 'column count to the ACTIVE slot after its open, WITHOUT '
            + 'render() — so the book\'s first layout uses the cached spread '
            + 'mode, not a paginator default (the reflow-races-page-turn '
            + 'bug). Mirrors the preload slots\' pre-`goTo` cached-settings '
            + 'application; the active slot had the same duty and lacked it.',
            () => {
            // A pre-`main` `setSpreadMode` caches the column count while the
            // active slot is still IDLE (renderer null) — broadcast only
            // caches, applying to no slot.
            coordinator.broadcastColumnCount(2);

            // The active slot opens: `view.open()` sets its renderer.
            const activeRenderer = buildMockRenderer();
            createdViews[0].renderer = activeRenderer;

            coordinator.applyCachedSettingsToActiveView();

            // Cached column count applied to the freshly-opened active slot…
            expect(activeRenderer.setAttribute).toHaveBeenCalledWith(
                'max-column-count',
                '2'
            );
            // …without forcing a re-layout — the opening `goTo` lays out with
            // the attribute already in place. Mutation pin: a `render()` here
            // reintroduces the reflow this fix removes.
            expect(activeRenderer.render).not.toHaveBeenCalled();
        });
    });

    // ── `addSlotCreatedListener` registration ────────────────────────────────────

    describe('`addSlotCreatedListener` invokes the handler for existing and future '
        + 'slots', () => {
        it('registering a handler invokes it once per existing '
            + 'slot at registration time (3 slots already exist)', () => {
            const handler = jest.fn();

            coordinator.addSlotCreatedListener(handler);

            expect(handler).toHaveBeenCalledTimes(3);
            // Each call argument is one of the existing views, in
            // creation order.
            for (let i = 0; i < 3; i++) {
                expect(handler.mock.calls[i][0]).toBe(createdViews[i]);
            }
        });

        it('handler is invoked again for the slot a takeover '
            + 'creates — `swapToSectionAsync` lands on the anchor and leaves a '
            + 'fresh `next` slot behind', async () => {
            const handler = jest.fn();
            // The view in viewport reports where it stands, as its `relocate`
            // does, before it has a book to find neighbours in.
            coordinator.notifyActiveSectionChanged(0);
            // Two sections, so the section taken over has no next one to preload.
            createdViews[0].book = new MockBook([new MockSection(), new MockSection()]);
            createdViews[0].renderer = buildMockRenderer();
            createdViews[0].renderer!.getContents
                .mockReturnValue([new FakeLoadedContent(document, 0)]);
            const nextRenderer = buildMockRenderer();
            nextRenderer.getContents.mockReturnValue([
                new FakeLoadedContent(document, 1),
            ]);
            createdViews[2].renderer = nextRenderer;
            coordinator.setBookOpener(async () => preloadBook());
            await coordinator.startPreloadNextAsync(0);
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
            // foliate's `open()` gives the view its book.
            createdViews[2].book = createdViews[0].book;
            const beforeSwapCount = createdViews.length;
            coordinator.addSlotCreatedListener(handler);
            expect(handler).toHaveBeenCalledTimes(beforeSwapCount);
            function findAnchor(): number {
                return 0;
            }

            await expect(coordinator.swapToSectionAsync(1, findAnchor)).resolves.toBe(true);

            expect(nextRenderer.goTo).toHaveBeenLastCalledWith({ index: 1, anchor: findAnchor });
            expect(createdViews.length).toBe(beforeSwapCount + 1);
            expect(handler).toHaveBeenCalledTimes(beforeSwapCount + 1);
            expect(handler.mock.calls[beforeSwapCount][0])
                .toBe(createdViews[beforeSwapCount]);
        });
    });

    // ── Slot disposal — close before remove ─────────────────────────────

    describe('a preloaded section that could not be reached', () => {
        class PreloadedSection {
            constructor(readonly id: string) {}
        }

        /** Preloads section 1 after section 0, the entry loader saying that only [unreachableName] was unreachable. */
        async function preloadNextAsync(unreachableName: string): Promise<{ next: MockView; book: MockBook }> {
            const sections = [new PreloadedSection('c0.xhtml'), new PreloadedSection('c1.xhtml'), new PreloadedSection('c2.xhtml')];
            const book = new MockBook(sections as unknown as MockSection[]);
            const bookEntryLoader = new FoliateBookEntryDataSource();
            jest.spyOn(bookEntryLoader, 'hasUnreachableSection')
                .mockImplementation((asked, name) => asked === book as never && name === unreachableName);
            createdViews = [];
            coordinator = new FoliatePreloadDataSource(container, new FoliateStaleColumnizeDataSource(), new FoliateFixedLayoutDataSource(new FoliateSectionHrefDataSource()), bookEntryLoader);
            createdViews[0].book = book;
            const next = createdViews[2];
            next.renderer = buildMockRenderer();
            // A fixed-layout spread holds two sections.
            next.renderer.getContents.mockReturnValue([new FakeLoadedContent(document, 1), new FakeLoadedContent(document, 2)]);
            coordinator.setBookOpener(async () => book as never);
            await coordinator.startPreloadNextAsync(0);
            return { next, book };
        }

        beforeEach(() => {
            jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        });

        afterEach(() => {
            jest.mocked(console.warn).mockRestore();
        });

        it.each(['c1.xhtml', 'c2.xhtml'])('is not kept as a blank page: %s', async (name) => {
            const { next } = await preloadNextAsync(name);

            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
            expect(next.close).toHaveBeenCalledTimes(1);
            expect(next.isConnected).toBe(false);
            expect(console.warn).toHaveBeenCalledWith('[Preload] failed', expect.objectContaining({
                name: 'FoliateSectionUnreachableError',
                message: 'The section could not be reached',
            }));
        });

        it('leaves a slot alone when another section is the one that could not be reached', async () => {
            const { next } = await preloadNextAsync('c0.xhtml');

            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
            expect(next.isConnected).toBe(true);
        });
    });

    describe('slot disposal closes a laid-out view BEFORE removing it from DOM', () => {
        it('a slot invalidated by `notifyActiveSectionChanged` '
            + 'calls `view.close()` then `view.remove()` when it has laid out a '
            + 'section — close-before-remove is the contract that prevents the '
            + 'detached-ResizeObserver crash and '
            + 'keeps the paginator from firing `render()` → `columnize()` after the '
            + 'iframe is detached. A slot never opened is untouched (only the '
            + 'never-opened-but-discarded case, covered in the swapToSection '
            + 'suite, is removed without close)', async () => {
            createdViews[0].book = new MockBook([new MockSection(), new MockSection(), new MockSection(), new MockSection(), new MockSection()]);
            createdViews[0].renderer = buildMockRenderer();
            const nextRenderer = buildMockRenderer();
            nextRenderer.getContents.mockReturnValue([
                new FakeLoadedContent(document, 1),
            ]);
            createdViews[2].renderer = nextRenderer;
            coordinator.setBookOpener(async () => preloadBook());
            await coordinator.startPreloadNextAsync(0);
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
            expect(readPrevSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);

            const removeOrder: string[] = [];
            for (const v of createdViews) {
                v.close = jest.fn(() => {
                    removeOrder.push(`${v.getAttribute('data-slot')}-close`);
                });
                jest.spyOn(v, 'remove').mockImplementation(() => {
                    removeOrder.push(`${v.getAttribute('data-slot')}-remove`);
                });
            }

            // Section 3 is adjacent to neither cached target: next goes.
            coordinator.notifyActiveSectionChanged(3);

            // Mutation pin: swapping the order would put 'remove' first.
            expect(removeOrder).toEqual(['next-close', 'next-remove']);
        });
    });

    // ── Preload state machine ───────────────────────────────────────────

    describe('startPreloadNextAsync / startPreloadPrevAsync', () => {
        it('with no book opener set, startPreloadNextAsync is a '
            + 'no-op (slot stays IDLE; no view.open invocation)', async () => {
            // Active has a book with sections, but coordinator has no
            // book opener set yet.
            createdViews[0].book = new MockBook([new MockSection(), new MockSection(), new MockSection()]);

            await coordinator.startPreloadNextAsync(0);

            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
            expect(createdViews[2].open).not.toHaveBeenCalled();
            // No preload began, so none failed: a preload that fails
            // disposes its slot's view and creates a fresh one, which also
            // ends IDLE.
            expect(createdViews[2].close).not.toHaveBeenCalled();
            expect(createdViews).toHaveLength(3);
        });

        it('with no adjacent linear section past `current`, '
            + 'startPreloadNextAsync is a no-op (slot stays IDLE)', async () => {
            // Active has only one section; no `next` available.
            createdViews[0].book = new MockBook([new MockSection()]);
            const book = preloadBook();
            coordinator.setBookOpener(async () => book);

            await coordinator.startPreloadNextAsync(0);

            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
            expect(createdViews[2].open).not.toHaveBeenCalled();
        });

        it('startPreloadNextAsync drives the slot through IDLE '
            + '→ LOADING → READY (open + renderer.goTo + decode-await all '
            + 'complete while the slot is still the one that started them)', async () => {
            const sections: MockSection[] = [new MockSection(), new MockSection(), new MockSection()];
            createdViews[0].book = new MockBook(sections);
            const renderer = buildMockRenderer();
            renderer.getContents.mockReturnValue([
                new FakeLoadedContent(document, 1),
            ]);
            createdViews[2].renderer = renderer;
            const book = preloadBook();
            coordinator.setBookOpener(async () => book);

            await coordinator.startPreloadNextAsync(0);

            expect(createdViews[2].open).toHaveBeenCalledWith(book);
            // Navigation goes through `renderer.goTo({ index, anchor })`,
            // NOT `view.goTo(index)`. The anchor argument is what makes
            // prev / next preload land on the correct page
            // pins the direction-aware anchor contract).
            expect(renderer.goTo).toHaveBeenCalledWith({
                index: 1,
                anchor: expect.any(Function),
            });
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        });

        it('each preload slot opens a book of its own — one book '
            + 'opened into two views would gather a transformTarget listener '
            + 'per open', async () => {
            createdViews[0].book = new MockBook([new MockSection(), new MockSection(), new MockSection()]);
            createdViews[1].renderer = buildMockRenderer();
            createdViews[2].renderer = buildMockRenderer();
            const openBookAsync = jest.fn(async () => preloadBook());
            coordinator.setBookOpener(openBookAsync);

            await coordinator.startPreloadNextAsync(1);
            await coordinator.startPreloadPrevAsync(1);

            expect(openBookAsync).toHaveBeenCalledTimes(2);
            const nextBook = createdViews[2].open.mock.calls[0][0];
            const prevBook = createdViews[1].open.mock.calls[0][0];
            expect(nextBook).not.toBe(prevBook);
        });

        it('a book that fails to build leaves the slot IDLE for '
            + 'the next trigger, not stuck LOADING', async () => {
            createdViews[0].book = new MockBook([new MockSection(), new MockSection(), new MockSection()]);
            createdViews[2].renderer = buildMockRenderer();
            coordinator.setBookOpener(async () => {
                throw new Error('entries refused');
            });

            await coordinator.startPreloadNextAsync(0);

            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
        });

        it('anchor argument differs by direction — prev '
            + 'preload anchors at the END of the target section (fraction '
            + '1), next preload at the START (fraction 0). Mutation pin: '
            + 'removing the dir-based selection (or using a fixed anchor) '
            + 're-introduces the bug where backward cross-chapter swap '
            + 'landed on the FIRST page of the previous chapter instead '
            + 'of the LAST. Technique: mutation sensitivity — invokes '
            + 'the anchor function and asserts its return value differs '
            + 'across the two directions, so any production change that '
            + 'erases the asymmetry (constant anchor, swapped dirs, '
            + 'route through `view.goTo(index)` defaulting to fraction 0) '
            + 'flips this test red.', async () => {
            // 5 linear sections so both prev (from 2 → 1) and next
            // (from 2 → 3) have a target.
            const sections: MockSection[] = [
                new MockSection(),
                new MockSection(),
                new MockSection(),
                new MockSection(),
                new MockSection(),
            ];
            createdViews[0].book = new MockBook(sections);
            // Pre-stub renderers on prev (index 1) and next (index 2)
            // slots so production's `await slot.view.open(book)`
            // satisfies, then `slot.view.renderer.goTo(...)` fires
            // against the renderer the test owns.
            const prevRenderer = buildMockRenderer();
            prevRenderer.getContents.mockReturnValue([
                new FakeLoadedContent(document, 1),
            ]);
            createdViews[1].renderer = prevRenderer;
            const nextRenderer = buildMockRenderer();
            nextRenderer.getContents.mockReturnValue([
                new FakeLoadedContent(document, 3),
            ]);
            createdViews[2].renderer = nextRenderer;
            const book = preloadBook();
            coordinator.setBookOpener(async () => book);

            await coordinator.startPreloadPrevAsync(2);
            await coordinator.startPreloadNextAsync(2);

            // Both directions navigated through `renderer.goTo` —
            // assert the schema first.
            expect(prevRenderer.goTo).toHaveBeenCalledTimes(1);
            expect(nextRenderer.goTo).toHaveBeenCalledTimes(1);

            // Extract the captured anchor functions and assert
            // direction asymmetry by INVOKING them. The mutation pin
            // is the difference between the two return values — a
            // constant-anchor regression makes both equal; a swapped
            // pairing flips them.
            const prevCall = prevRenderer.goTo.mock.calls[0][0] as FoliateGoToTargetEntity;
            const nextCall = nextRenderer.goTo.mock.calls[0][0] as FoliateGoToTargetEntity;

            expect(prevCall.index).toBe(1);
            expect(nextCall.index).toBe(3);

            // The contract: prev = fraction 1 (LAST page of prev
            // chapter, matching foliate's `paginator.#turnPage(-1)`
            // semantics), next = fraction 0 (FIRST page of next
            // chapter, the natural default).
            expect(prevCall.anchor()).toBe(1);
            expect(nextCall.anchor()).toBe(0);
            // Stronger pin: the two values MUST differ — even a
            // future refactor that picks different fractions still
            // honours the direction asymmetry.
            expect(prevCall.anchor()).not.toBe(nextCall.anchor());
        });

        it('skips non-linear sections — `linear: "no"` is not '
            + 'preloaded; the next adjacent linear section is targeted '
            + 'instead', async () => {
            // Sections 1 is non-linear, 2 is linear. From current=0,
            // the target should be index 2.
            const sections: MockSection[] = [
                new MockSection(),
                new MockSection('no'),
                new MockSection(),
            ];
            createdViews[0].book = new MockBook(sections);
            const renderer = buildMockRenderer();
            renderer.getContents.mockReturnValue([
                new FakeLoadedContent(document, 2),
            ]);
            createdViews[2].renderer = renderer;
            const book = preloadBook();
            coordinator.setBookOpener(async () => book);

            await coordinator.startPreloadNextAsync(0);

            expect(renderer.goTo).toHaveBeenCalledWith({
                index: 2,
                anchor: expect.any(Function),
            });
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        });

        it('idempotent — calling startPreloadNextAsync twice '
            + 'with the slot already past IDLE is a no-op (the second '
            + 'call early-returns)', async () => {
            const sections: MockSection[] = [new MockSection(), new MockSection()];
            createdViews[0].book = new MockBook(sections);
            const renderer = buildMockRenderer();
            renderer.getContents.mockReturnValue([
                new FakeLoadedContent(document, 1),
            ]);
            createdViews[2].renderer = renderer;
            const book = preloadBook();
            coordinator.setBookOpener(async () => book);

            await coordinator.startPreloadNextAsync(0);
            const openCallsAfterFirst = createdViews[2].open.mock.calls.length;
            await coordinator.startPreloadNextAsync(0);

            // Slot is READY after the first; the second call must
            // early-return → no second `open`.
            expect(createdViews[2].open.mock.calls.length).toBe(
                openCallsAfterFirst
            );
        });
    });

    // ── Cross-section swap — atomicity & role rotation ──────────────────

    describe('cross-section swap: CSS-attribute flip, role '
        + 'rotation, fresh-slot spawn, synthetic events', () => {
        async function setupReadyNext(): Promise<void> {
            // The view in viewport reports where it stands, as its `relocate`
            // does, before it has a book to find neighbours in.
            coordinator.notifyActiveSectionChanged(0);
            // Two sections, so the section taken over has no next one to preload.
            const sections: MockSection[] = [new MockSection(), new MockSection()];
            createdViews[0].book = new MockBook(sections);
            createdViews[0].renderer = buildMockRenderer();
            createdViews[0].renderer!.getContents
                .mockReturnValue([new FakeLoadedContent(document, 0)]);
            createdViews[0].lastLocation = { fraction: 0 };
            const nextRenderer = buildMockRenderer();
            nextRenderer.getContents.mockReturnValue([
                new FakeLoadedContent(document, 1),
            ]);
            createdViews[2].renderer = nextRenderer;
            createdViews[2].lastLocation = { fraction: 0 };
            const book = preloadBook();
            coordinator.setBookOpener(async () => book);
            await coordinator.startPreloadNextAsync(0);
            // foliate's `open()` gives the view its book.
            createdViews[2].book = createdViews[0].book;
        }

        // The same swap reached through `swapToSectionAsync`: the next slot
        // `setupReadyNext` prepares holds section 1.

        it('swapToSectionAsync flips both `data-slot` attributes '
            + '— new active becomes "active", old active becomes "prev" — and '
            + 'only then turns the new active to the anchor', async () => {
            await setupReadyNext();
            const oldActive = createdViews[0];
            const oldNext = createdViews[2];
            const order: string[] = [];
            const setAttribute = HTMLElement.prototype.setAttribute;
            jest.spyOn(oldActive, 'setAttribute').mockImplementation(
                function record(this: HTMLElement, name: string, value: string) {
                    order.push(`old active ${name}=${value}`);
                    setAttribute.call(this, name, value);
                },
            );
            jest.spyOn(oldNext, 'setAttribute').mockImplementation(
                function record(this: HTMLElement, name: string, value: string) {
                    order.push(`old next ${name}=${value}`);
                    setAttribute.call(this, name, value);
                },
            );
            oldNext.renderer!.goTo.mockImplementation(async (target: FoliateGoToTargetEntity) => {
                order.push(`old next goTo ${target.index}`);
            });
            function findAnchor(): number {
                return 0;
            }

            await expect(coordinator.swapToSectionAsync(1, findAnchor)).resolves.toBe(true);

            expect(order).toEqual([
                'old next data-slot=active',
                'old active data-slot=prev',
                'old next goTo 1',
            ]);
            expect(oldNext.renderer!.goTo).toHaveBeenLastCalledWith({ index: 1, anchor: findAnchor });
            expect(oldNext.getAttribute('data-slot')).toBe('active');
            expect(oldActive.getAttribute('data-slot')).toBe('prev');
        });

        it('swapToSectionAsync spawns a fresh `next` slot after '
            + 'the takeover; slot count grows from 3 to 4 in the createdViews '
            + 'log', async () => {
            await setupReadyNext();
            const beforeSwap = createdViews.length;
            function findAnchor(): number {
                return 0;
            }

            await expect(coordinator.swapToSectionAsync(1, findAnchor)).resolves.toBe(true);

            expect(createdViews[2].renderer!.goTo).toHaveBeenLastCalledWith({ index: 1, anchor: findAnchor });
            expect(createdViews.length).toBe(beforeSwap + 1);
            const fresh = createdViews[createdViews.length - 1];
            expect(fresh.getAttribute('data-slot')).toBe('next');
        });

        it('swapToSectionAsync replays a synthetic `load` on the '
            + 'new active, carrying its document and section, so the '
            + 'bridge\'s listeners re-attach', async () => {
            await setupReadyNext();
            const oldNext = createdViews[2];
            const loads: FakeLoadedContent[] = [];
            oldNext.addEventListener('load', (e: Event) => {
                expect(e).toBeInstanceOf(CustomEvent);
                loads.push((e as CustomEvent).detail);
            });
            function findAnchor(): number {
                return 0;
            }

            await expect(coordinator.swapToSectionAsync(1, findAnchor)).resolves.toBe(true);

            expect(loads).toEqual([new FakeLoadedContent(document, 1)]);
            expect(oldNext.renderer!.goTo).toHaveBeenLastCalledWith({ index: 1, anchor: findAnchor });
        });

        it('swapToSectionAsync forces `render()` on the new '
            + 'active (gotcha #23) and dispatches no synthetic `relocate`',
        async () => {
            await setupReadyNext();
            const oldNext = createdViews[2];
            const renderCallsBefore = oldNext.renderer!.render.mock.calls.length;
            const relocatesFired: Event[] = [];
            oldNext.addEventListener('relocate', (e: Event) => {
                relocatesFired.push(e);
            });
            function findAnchor(): number {
                return 0;
            }

            await expect(coordinator.swapToSectionAsync(1, findAnchor)).resolves.toBe(true);

            expect(oldNext.renderer!.render.mock.calls.length).toBe(renderCallsBefore + 1);
            expect(relocatesFired).toEqual([]);
            expect(oldNext.renderer!.goTo).toHaveBeenLastCalledWith({ index: 1, anchor: findAnchor });
        });

        it('swapToSectionAsync taking over the prev slot also '
            + 'forces `render()` on the new active and turns it to the anchor',
        async () => {
            // The view in viewport reports where it stands, as its `relocate`
            // does, before it has a book to find neighbours in.
            coordinator.notifyActiveSectionChanged(2);
            const sections: MockSection[] = [new MockSection(), new MockSection(), new MockSection()];
            createdViews[0].book = new MockBook(sections);
            createdViews[0].renderer = buildMockRenderer();
            createdViews[0].renderer!.getContents
                .mockReturnValue([new FakeLoadedContent(document, 2)]);
            const prevRenderer = buildMockRenderer();
            prevRenderer.getContents.mockReturnValue([
                new FakeLoadedContent(document, 1),
            ]);
            createdViews[1].renderer = prevRenderer;
            coordinator.setBookOpener(async () => preloadBook());
            await coordinator.startPreloadPrevAsync(2);
            // foliate's `open()` gives the view its book.
            createdViews[1].book = createdViews[0].book;
            const oldActive = createdViews[0];
            const oldPrev = createdViews[1];
            const renderCallsBefore = prevRenderer.render.mock.calls.length;
            function findAnchor(): number {
                return 1;
            }

            await expect(coordinator.swapToSectionAsync(1, findAnchor)).resolves.toBe(true);

            expect(coordinator.activeView).toBe(oldPrev);
            expect(oldActive.getAttribute('data-slot')).toBe('next');
            expect(prevRenderer.render.mock.calls.length).toBe(renderCallsBefore + 1);
            expect(prevRenderer.goTo).toHaveBeenLastCalledWith({ index: 1, anchor: findAnchor });
        });
    });

    // ── notifyActiveSectionChanged: invalidation discipline ─────────────

    describe('notifyActiveSectionChanged invalidates non-adjacent prev/next '
        + 'slots', () => {
        it('when the active relocates to a section whose '
            + 'expected adjacents differ from the cached prev/next slot '
            + 'targets, the affected slots are invalidated (READY view '
            + 'closed and removed + fresh IDLE slot created)', async () => {
            // Set up: active book has 5 sections. Preload next of '0'
            // → slot caches section 1. Then active jumps to 3 → the
            // cached prev/next slots no longer match (expected prev
            // for section 3 is 2; expected next is 4). Both slots
            // must invalidate.
            const sections: MockSection[] = [
                new MockSection(),
                new MockSection(),
                new MockSection(),
                new MockSection(),
                new MockSection(),
            ];
            createdViews[0].book = new MockBook(sections);
            const nextRenderer = buildMockRenderer();
            nextRenderer.getContents.mockReturnValue([
                new FakeLoadedContent(document, 1),
            ]);
            createdViews[2].renderer = nextRenderer;
            const book = preloadBook();
            coordinator.setBookOpener(async () => book);
            await coordinator.startPreloadNextAsync(0);
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);

            const oldNext = createdViews[2];
            const removeSpy = jest.spyOn(oldNext, 'remove');
            const closeSpy = oldNext.close;

            // Active jumps to section 3 — neither adjacent (2 nor 4)
            // matches the cached next slot's section (1).
            coordinator.notifyActiveSectionChanged(3);

            // Old next was disposed.
            expect(closeSpy).toHaveBeenCalled();
            expect(removeSpy).toHaveBeenCalled();
            // A fresh slot took its place — back to IDLE.
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Idle);
        });

        it('when the active relocates to a section whose '
            + 'expected next IS the cached slot target, the next slot is '
            + 'NOT invalidated (within-section relocate / coordinator-'
            + 'swap relocate are no-ops)', async () => {
            const sections: MockSection[] = [new MockSection(), new MockSection()];
            createdViews[0].book = new MockBook(sections);
            const nextRenderer = buildMockRenderer();
            nextRenderer.getContents.mockReturnValue([
                new FakeLoadedContent(document, 1),
            ]);
            createdViews[2].renderer = nextRenderer;
            const book = preloadBook();
            coordinator.setBookOpener(async () => book);
            await coordinator.startPreloadNextAsync(0);
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);

            const oldNext = createdViews[2];
            const closeSpy = oldNext.close;

            // notifyActiveSectionChanged(0) — active is still at 0,
            // so expected next is 1 (matching the cached target).
            // The cached slot's sectionIndex is 1, so no
            // invalidation fires.
            coordinator.notifyActiveSectionChanged(0);

            expect(closeSpy).not.toHaveBeenCalled();
            expect(readNextSlotState(coordinator)).toBe(FoliateSlotStateEnum.Ready);
        });
    });
});
