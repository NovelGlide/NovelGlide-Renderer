import type { EpubBook } from '@foliate/epub.js';
import { View } from '@foliate/view.js';
import { FoliatePreloadSlotEntity } from '@src/core/foliate/domain/entities/FoliatePreloadSlotEntity';
import { FoliateSlotLoadEntity } from '@src/core/foliate/domain/entities/FoliateSlotLoadEntity';
import { FoliateTemporaryLayoutEntity } from '@src/core/foliate/domain/entities/FoliateTemporaryLayoutEntity';
import type { FoliateLoadedContent } from '@src/core/foliate/types/FoliateLoadedContent';
import type { FoliateSection } from '@src/core/foliate/types/FoliateSection';
import { FoliateSectionUnreachableError } from '@src/core/foliate/domain/exceptions/FoliateSectionUnreachableError';
import { FoliateSlotRoleEnum } from '@src/core/foliate/domain/entities/FoliateSlotRoleEnum';
import { FoliateSlotStateEnum } from '@src/core/foliate/domain/entities/FoliateSlotStateEnum';
import type { FoliateBookEntryDataSource } from '@src/core/foliate/data/data_sources/FoliateBookEntryDataSource';
import type { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import type { FoliateStaleColumnizeDataSource } from '@src/core/foliate/data/data_sources/FoliateStaleColumnizeDataSource';
import { SharedSignalEntity } from '@src/core/shared/domain/entities/SharedSignalEntity';

/**
 * Lays vertical text out in one column whatever `max-column-count` asks for
 * (gotcha #8). The attribute is an inline style on `#top`, so only an
 * `!important` rule wins over it.
 */
const VERTICAL_COLUMN_RULE = '#top.vertical { --_max-column-count: 1 !important; }';

/**
 * Owns the sibling `<foliate-view>` instances under `#app`: `active` (in
 * viewport), `prev` and `next` (off-screen, preloading the sections before
 * and after it), up to two voice slots (off-screen, the section a
 * read-aloud voice reads and the one after it, while none of the other
 * three holds it), at most one temporary view laid out for a read and at most
 * one preloaded page slot (off-screen, a second layout of the section in viewport). It
 * exposes the active view as the single source of truth for `FoliateReaderRepositoryImpl`'s
 * bridge handlers, broadcasts the reader's settings to every slot but the
 * temporary view, and swaps a slot into viewport across a section's edge.
 *
 * Each slot shows one file the way the file is laid out: its view
 * opens a book readied for that file, so a book that mixes reflowed and
 * fixed-layout files has views of both kinds. For a fixed-layout file the
 * unit of a slot is a spread, and every `sectionIndex` the coordinator keeps
 * is the key of one: the smallest index of the sections the spread holds
 * (`FoliateFixedLayoutDataSource.findSpreadKey`). A section index that comes
 * from outside is turned into its key first; a reflowed file's key is its index.
 */
export class FoliatePreloadDataSource {
    private _activeSlot: FoliatePreloadSlotEntity;
    private _prevSlot: FoliatePreloadSlotEntity;
    private _nextSlot: FoliatePreloadSlotEntity;
    private _openBookAsync: ((index: number) => Promise<EpubBook>) | null = null;
    private _openTemporaryBookAsync: ((index: number) => Promise<EpubBook>) | null = null;
    private _slotCreatedListeners: Array<(view: View) => void> = [];

    /**
     * Views that have laid out a section, the only ones `_disposeSlotView`
     * may close. Keyed by view, not slot: a swap moves a view into a new slot.
     */
    private readonly _laidOutViews = new WeakSet<View>();

    /**
     * Temporary layouts still taking reads, by section: a read of a section
     * here joins its layout rather than queueing another.
     */
    private readonly _temporaryLayouts = new Map<number, FoliateTemporaryLayoutEntity>();

    /**
     * Settles once the temporary view queued last is let go. The next one is
     * created only then, so at most one exists: each holds a whole section
     * laid out.
     */
    private _temporaryTurn: Promise<void> = Promise.resolve();

    /**
     * The section the read-aloud voice reads, the one it was last told of;
     * `null` while no read-aloud runs. That section and the one after it are
     * the sections a voice slot holds.
     */
    private _voiceSectionIndex: number | null = null;

    /**
     * The voice slots: views kept laid out off-screen for the voice, one per section
     * the voice needs: its own and the one after it, each only while none of
     * the three slots holds it. Which of the two a view holds is its
     * `sectionIndex`, so they are not kept under a name each: when the voice
     * moves on to the next section, that view needs no move.
     */
    private _voiceSlots: FoliatePreloadSlotEntity[] = [];

    /**
     * A second layout of the section in viewport, kept off-screen so its other
     * pages can be raised to be photographed while the reader's own stays on
     * its page. Made by the first page asked for, let go once another section
     * is in viewport; null while there is none.
     */
    private _preloadedPageSlot: FoliatePreloadSlotEntity | null = null;

    /** The slot whose page is raised over the one in viewport; null while none is. */
    private _raisedSlot: FoliatePreloadSlotEntity | null = null;

    /**
     * Most recently broadcast book stylesheet / paginator attributes.
     * Cached so a slot that opens AFTER a broadcast (renderer was
     * undefined at broadcast time) picks them up on its first
     * `view.open()`. Without this cache the slot would lay out its
     * section without the stylesheet and with paginator defaults — and
     * on swap the spread mode and max-inline-size would visually revert
     * until the next broadcast.
     */
    private _latestStyles: string | null = null;
    private _latestColumnCount: number | null = null;
    private _latestMaxInlineSize: string | null = null;
    private _isSwipeEnabled: boolean = true;

    /** [container] is the page's `#app`, which the views are added to. */
    constructor(
        private readonly _container: HTMLElement,
        private readonly _foliateStaleColumnizeDataSource: FoliateStaleColumnizeDataSource,
        private readonly _foliateFixedLayoutDataSource: FoliateFixedLayoutDataSource,
        private readonly _foliateBookEntryDataSource: FoliateBookEntryDataSource,
    ) {
        // Registers the custom element if webpack tree-shook the define call
        // from view.js; it must be registered before the first view is built.
        if (!customElements.get('foliate-view')) {
            customElements.define('foliate-view', View);
        }
        this._activeSlot = this._createSlot(FoliateSlotRoleEnum.Active);
        this._prevSlot = this._createSlot(FoliateSlotRoleEnum.Prev);
        this._nextSlot = this._createSlot(FoliateSlotRoleEnum.Next);
    }

    /**
     * Stores how to build a new `EPUB` of the open book readied for a view
     * that shows section [index], so each preload slot opens its own on
     * demand: one `EPUB` opened into several views gathers a paginator
     * `transformTarget` listener per open, and a view's renderer is picked by
     * the layout of the file it opens on. FoliateReaderRepositoryImpl calls
     * this once, after opening the book on the active slot.
     */
    public setBookOpener(openBookAsync: (index: number) => Promise<EpubBook>): void {
        this._openBookAsync = openBookAsync;
    }

    /**
     * Stores how to build the `EPUB` a temporary view opens, which shows one
     * section on its own: a fixed-layout book is opened a page at a time, so
     * only the section read is loaded and the active view's pairs are not
     * kept up (gotcha #43). A temporary view opens with the book opener until
     * this is called.
     */
    public setTemporaryBookOpener(openBookAsync: (index: number) => Promise<EpubBook>): void {
        this._openTemporaryBookAsync = openBookAsync;
    }

    /**
     * The currently visible `<foliate-view>`. Bridge events fire from
     * this view; `FoliateReaderRepositoryImpl`'s `view` getter delegates to this so all
     * existing `this.view.*` call sites keep working.
     */
    public get activeView(): View {
        return this._activeSlot.view;
    }

    /**
     * Broadcasts the book stylesheet to every slot's paginator. Caches it
     * so slots that open after this call (their renderer didn't exist
     * yet) pick the styles up on their first `view.open()` via
     * `_applyCachedSettings`. `view.renderer` is set inside
     * `view.open()` (see view.js line 254/257), so any slot still IDLE
     * has no renderer to apply to right now.
     */
    public broadcastStyles(css: string): void {
        this._latestStyles = css;
        for (const slot of this._listAllSlots()) {
            if (this._hasPaginator(slot)) {
                slot.view.renderer.setStyles(css);
            }
        }
    }

    /**
     * Toggles a class on every currently-loaded doc's root across all
     * slots. Stateless — `TextStyleService` owns the state (e.g. its `_justified`
     * field) and re-applies it to each doc at load time via
     * `applyRootClass` from `ReaderDocumentLoadedService`. Unlike `broadcastStyles` there is
     * no cache here: the class is set at doc-load (where `TextStyleService` reads
     * its live field), not pushed at preload-open. IDLE / unloaded slots
     * are skipped and covered by that load-time re-apply, so the toggle
     * converges for any toggle/load interleaving. A page laid out as one is
     * shown as the book drew it and takes no class (gotcha #43).
     */
    public broadcastRootClass(className: string, isOn: boolean): void {
        for (const slot of this._listAllSlots()) {
            const contents = slot.view.renderer?.getContents();
            if (contents) {
                const textContents = contents
                    .filter(({ index }) => !this._isFixedLayoutSection(index));
                for (const { doc } of textContents) {
                    doc.documentElement.classList.toggle(className, isOn);
                }
            }
        }
    }

    /**
     * Every currently-loaded section across ALL slots (active, prev, next,
     * voice and preloaded page; not the temporary view), each with its overlayer. The
     * reading-aid clear must reach the off-screen slots too: clearing only
     * the active section leaves a toggled-off
     * overlay lingering on a preloaded chapter until it is navigated back to.
     */
    public getAllLoadedContents(): FoliateLoadedContent[] {
        const contents: FoliateLoadedContent[] = [];
        for (const slot of this._listAllSlots()) {
            const slotContents = slot.view.renderer?.getContents();
            if (slotContents) {
                contents.push(...slotContents);
            }
        }
        return contents;
    }

    /**
     * Toggles one class on one doc's root. Called by `TextStyleService.applyStyleOnLoad`
     * with the current state, so a doc that loads after a broadcast
     * (preload / future section) still gets the right class — without
     * the service reaching into the document itself. Separate from
     * `_applyCachedSettings` (which runs before the doc's `load`, when
     * documentElement isn't ready); a root class must be set on the loaded
     * document.
     */
    public applyRootClass(doc: Document, className: string, isOn: boolean): void {
        doc.documentElement.classList.toggle(className, isOn);
    }

    /**
     * Broadcasts the `max-column-count` attribute (single vs spread) to
     * every slot's paginator and forces an immediate re-layout for
     * already-opened slots. The value is cached so IDLE slots inherit
     * it on first `view.open()`.
     */
    public broadcastColumnCount(count: number): void {
        this._latestColumnCount = count;
        for (const slot of this._listAllSlots()) {
            if (this._hasPaginator(slot)) {
                slot.view.renderer.setAttribute('max-column-count', String(count));
                slot.view.renderer.render();
            }
        }
    }

    /**
     * Broadcasts the `max-inline-size` attribute to every slot's
     * paginator and forces an immediate re-layout for already-opened
     * slots. The value is cached so IDLE slots inherit it on first
     * `view.open()`. [length] is a CSS length with its unit (`720px`): the
     * paginator uses it in `calc()` with percentages, where a bare number is
     * invalid.
     */
    public broadcastMaxInlineSize(length: string): void {
        this._latestMaxInlineSize = length;
        for (const slot of this._listAllSlots()) {
            if (this._hasPaginator(slot)) {
                slot.view.renderer.setAttribute('max-inline-size', length);
                slot.view.renderer.render();
            }
        }
    }

    /**
     * Turns the paginators' own swipe on or off (`no-swipe`, our foliate
     * fork): in every slot, and in each one opened later.
     */
    public broadcastSwipeEnabled(isEnabled: boolean): void {
        this._isSwipeEnabled = isEnabled;
        for (const slot of this._listAllSlots()) {
            if (this._hasPaginator(slot)) {
                slot.view.renderer.toggleAttribute('no-swipe', !isEnabled);
            }
        }
    }

    /**
     * Applies the latest cached broadcast values (book stylesheet /
     * column-count / max-inline-size / swipe) to a slot that has just opened —
     * i.e. its `view.renderer` has just become defined via `view.open()`.
     * Called from `_startPreloadAsync` between `view.open()` and `goTo` so
     * the section's first layout uses them, not paginator defaults. No
     * `render()` here — the subsequent `goTo` triggers layout with the
     * attributes already in place. Root classes are NOT
     * applied here — `TextStyleService.applyStyleOnLoad` calls `applyRootClass` at doc-load
     * time, because a root class needs the loaded documentElement (absent
     * at this pre-`load` point).
     */
    private _applyCachedSettings(slot: FoliatePreloadSlotEntity): void {
        if (!this._hasPaginator(slot)) return;
        const { renderer } = slot.view;
        renderer.toggleAttribute('no-swipe', !this._isSwipeEnabled);
        // A page never turns under a selection (gotcha #46).
        renderer.toggleAttribute('no-selection-turn', true);
        if (this._latestStyles !== null) {
            renderer.setStyles(this._latestStyles);
        }
        if (this._latestMaxInlineSize !== null) {
            renderer.setAttribute('max-inline-size', this._latestMaxInlineSize);
        }
        if (this._latestColumnCount !== null) {
            renderer.setAttribute('max-column-count', String(this._latestColumnCount));
        }
        const style = document.createElement('style');
        style.textContent = VERTICAL_COLUMN_RULE;
        renderer.shadowRoot?.append(style);
    }

    /**
     * Applies the cached broadcast settings to the ACTIVE slot right after
     * its initial `view.open()` in `FoliateReaderRepositoryImpl.openBookAsync`, before the opening
     * `goTo`. Mirrors what `_startPreloadAsync` already does for preload
     * slots (via `_applyCachedSettings`) — without this, the book's FIRST
     * section lays out in foliate's paginator DEFAULT column count, ignoring
     * a column count cached by a pre-`main` `setMaxColumnCount`. The mode would
     * then only take effect on a later `broadcastColumnCount`, whose forced
     * re-layout reflows the already-rendered page and races an immediate
     * page turn. Applying it here makes the first layout correct outright.
     */
    public applyCachedSettingsToActiveView(): void {
        this._applyCachedSettings(this._activeSlot);
    }

    /**
     * Whether [slot]'s view has a paginator to broadcast the book stylesheet,
     * the column count and the column width to. Not an IDLE slot, which has
     * no renderer yet, and not a view of a fixed-layout book: its
     * `FixedLayout` lays out no column and takes no stylesheet (gotcha #43).
     */
    private _hasPaginator(slot: FoliatePreloadSlotEntity): boolean {
        return Boolean(slot.view.renderer) && !slot.view.isFixedLayout;
    }

    /**
     * Pre-renders the section AFTER the active section in the hidden
     * `next` slot. No-op if the slot is already past `IDLE`, the book
     * file isn't set, or no linear section follows the current index.
     *
     * Sequence per slot:
     *   1. give the slot a new `FoliateSlotLoadEntity` — dropped on invalidation
     *   2. open EPUB in slot (each slot gets its own `EPUB` + `Loader`)
     *   3. navigate to the target adjacent linear section, then settle the
     *      load's `done`
     *   4. await image decode for everything in the loaded section's
     *      document — so when the slot is later swapped to active, the
     *      compositor frame already has the image bitmaps
     *   5. mark `READY`
     *
     * The slot's load is re-checked after the book opens, after the layout
     * and again before `READY`; if it changed (invalidation via TOC jump /
     * settings layout), the in-flight result is discarded so a stale `READY`
     * cannot land.
     */
    public async startPreloadNextAsync(currentSectionIndex: number): Promise<void> {
        await this._startPreloadAsync(this._nextSlot, currentSectionIndex, 1);
    }

    /**
     * Mirror of `startPreloadNextAsync` for the `prev` slot — pre-renders
     * the section BEFORE the active section.
     */
    public async startPreloadPrevAsync(currentSectionIndex: number): Promise<void> {
        await this._startPreloadAsync(this._prevSlot, currentSectionIndex, -1);
    }

    /**
     * Called after every active relocate. Discards any prev / next slot
     * whose preloaded section is no longer adjacent to the active
     * section — covers the TOC jump case where the user navigates to a
     * section that wasn't preloaded, but also harmless cross-section
     * navigation that took the foliate-destroy / foliate-create path
     * instead of the coordinator swap path.
     *
     * Within-chapter relocates and coordinator-swap relocates are both
     * no-ops here: the slot.sectionIndex still matches the expected
     * adjacent linear section, so no invalidation fires.
     */
    public notifyActiveSectionChanged(newSectionIndex: number): void {
        // Track the active section so swap can hand it off as the new
        // prev/next sectionIndex without a null leak. Without this, the
        // post-swap notifyActiveSectionChanged sees prev.sectionIndex
        // === null and invalidates the just-swapped slot.
        const key = this._findSlotKey(newSectionIndex);
        this._activeSlot.sectionIndex = key;
        // Called on the active view's `relocate`, which foliate fires only
        // once a section is laid out.
        this._laidOutViews.add(this._activeSlot.view);

        const { book } = this._activeSlot.view;
        if (!book) return;
        const expectedPrev = this._findAdjacentKey(key, -1);
        const expectedNext = this._findAdjacentKey(key, 1);
        if (this._prevSlot.sectionIndex !== expectedPrev) {
            this._invalidateSlot(FoliateSlotRoleEnum.Prev);
        }
        if (this._nextSlot.sectionIndex !== expectedNext) {
            this._invalidateSlot(FoliateSlotRoleEnum.Next);
        }
        // The view in viewport may have been navigated in place onto a
        // section a voice slot holds.
        this._releaseUnneededVoiceSlots();
        if (this._preloadedPageSlot !== null && this._preloadedPageSlot.sectionIndex !== key) {
            this._disposeSlotView(this._preloadedPageSlot);
            this._preloadedPageSlot = null;
        }
    }

    /**
     * Settles once the slot holding the page [pageOffset] pages on from the one
     * in viewport has ended its load, starting the preloaded page slot when the page is
     * in the section in viewport. Settles at once when nothing is loading.
     */
    public async waitForPreloadedPageSlotAsync(pageOffset: number): Promise<void> {
        const slot = this._findSlotOfPreloadedPage(pageOffset) ?? this._startPreloadedPageSlot();
        await slot.load?.ended;
        if (slot === this._preloadedPageSlot && slot.state === FoliateSlotStateEnum.Ready) {
            await this._copyRootStyleAsync(slot.view);
        }
    }

    /**
     * Gives the document of [view], the second layout, the styles set since on
     * the root of the one in viewport, such as the room the reading aid keeps at
     * a vertical page's edge. Without them it can come out with another number
     * of pages.
     */
    private async _copyRootStyleAsync(view: View): Promise<void> {
        const [preloadedPageStyle, activeStyle] = [view, this._activeSlot.view]
            .map(({ renderer }) => renderer.getContents()[0]?.doc.documentElement.style);
        if (preloadedPageStyle === undefined || activeStyle === undefined
            || preloadedPageStyle.cssText === activeStyle.cssText) {
            return;
        }
        preloadedPageStyle.cssText = activeStyle.cssText;
        // foliate has counted the pages again by the second frame.
        await this._waitForFrameAsync();
        await this._waitForFrameAsync();
    }

    /**
     * Raises the page [pageOffset] pages on from the one in viewport (negative:
     * back) over it, for a photograph: the reader's own view stays where it is,
     * unseen but still taking taps, so nothing on it is lost. A page past the
     * section's edge is the preloaded neighbour's.
     *
     * Raises none, so {@link raisedView} stays null, when no READY slot holds
     * the page, or the slot's pages don't match those in viewport.
     */
    public async raisePreloadedPageAsync(pageOffset: number): Promise<void> {
        const slot = this._findSlotOfPreloadedPage(pageOffset);
        if (slot?.state !== FoliateSlotStateEnum.Ready) return;
        const { view } = slot;
        if (!view.isFixedLayout) {
            const { renderer } = view;
            this._foliateStaleColumnizeDataSource
                .recolumnizeIfStale(renderer, renderer.sideProp === 'height');
        }
        const page = this._findPageInSlot(slot, pageOffset);
        const pageCount = this._countPages(view);
        if (page < 1 || page > pageCount) return;
        if (!view.isFixedLayout) {
            // foliate takes a fraction of the way from the first page to the last.
            const fraction = pageCount === 1 ? 0 : (page - 1) / (pageCount - 1);
            await view.renderer.goTo({ index: slot.sectionIndex!, anchor: () => fraction });
            if (view.renderer.page !== page) return;
        }
        this._raisedSlot = slot;
        this._activeSlot.view.toggleAttribute('data-lowered', true);
        view.toggleAttribute('data-raised', true);
    }

    /** The view {@link raisePreloadedPageAsync} raised; null while none is. */
    public get raisedView(): View | null {
        return this._raisedSlot?.view ?? null;
    }

    /**
     * Puts the raised page away and settles once the reader's own page has been
     * drawn again. A neighbour goes back to the page a turn onto it lands on.
     */
    public async hidePreloadedPageAsync(): Promise<void> {
        const slot = this._raisedSlot;
        if (slot === null) return;
        this._raisedSlot = null;
        slot.view.toggleAttribute('data-raised', false);
        this._activeSlot.view.toggleAttribute('data-lowered', false);
        // The second layout has no page to go back to, and may be gone by now.
        const isNeighbour = slot === this._prevSlot || slot === this._nextSlot;
        if (isNeighbour && !slot.view.isFixedLayout) {
            const fraction = slot === this._prevSlot ? 1 : 0;
            await slot.view.renderer.goTo({ index: slot.sectionIndex!, anchor: () => fraction });
        }
        // The first frame runs before the page is drawn, the second after it.
        await this._waitForFrameAsync();
        await this._waitForFrameAsync();
    }

    private _waitForFrameAsync(): Promise<void> {
        return new Promise<void>((resolve) => {
            requestAnimationFrame(() => resolve());
        });
    }

    /** Whether the page [pageOffset] pages on is in the reflowed section in viewport. */
    private _isPageInActiveSection(pageOffset: number): boolean {
        const { view } = this._activeSlot;
        const page = this._readPage(view) + pageOffset;
        return page >= 1 && page <= this._countPages(view);
    }

    /**
     * The slot the page [pageOffset] pages on from the one in viewport is
     * raised from; null when that is the preloaded page slot and it isn't started.
     */
    private _findSlotOfPreloadedPage(pageOffset: number): FoliatePreloadSlotEntity | null {
        if (this._isPageInActiveSection(pageOffset)) return this._preloadedPageSlot;
        return Math.sign(pageOffset) === 1 ? this._nextSlot : this._prevSlot;
    }

    /**
     * Which page of [slot] is [pageOffset] pages on from the one in viewport.
     * 0, which no slot has, in a second layout that came out with another
     * number of pages: its pages are not the reader's.
     */
    private _findPageInSlot(slot: FoliatePreloadSlotEntity, pageOffset: number): number {
        const activeView = this._activeSlot.view;
        const page = this._readPage(activeView) + pageOffset;
        const activePageCount = this._countPages(activeView);
        const slotPageCount = this._countPages(slot.view);
        if (slot === this._nextSlot) return page - activePageCount;
        if (slot === this._prevSlot) return page + slotPageCount;
        return slotPageCount === activePageCount ? page : 0;
    }

    /** The page of its section [view] stands on, from 1; a fixed-layout spread is one page. */
    private _readPage(view: View): number {
        return view.isFixedLayout ? 1 : view.renderer.page;
    }

    /** How many pages the section [view] holds has. */
    private _countPages(view: View): number {
        // The paginator counts an empty page before the text and one after it.
        return view.isFixedLayout ? 1 : view.renderer.pages - 2;
    }

    /** Lays the section in viewport out a second time, in the preloaded page slot. */
    private _startPreloadedPageSlot(): FoliatePreloadSlotEntity {
        const slot = this._createSlot(FoliateSlotRoleEnum.PreloadedPage);
        this._preloadedPageSlot = slot;
        // Not awaited: what shows a page waits on the slot's load. The load
        // logs its own failure; this catch is the same safety net as the
        // post-swap spawn's.
        this._preloadSectionAsync(
            slot, this._openBookAsync!, this._activeSlot.sectionIndex!, 1, false,
        ).catch((e) => {
            console.warn('[Preload] preloaded page spawn failed', e);
        });
        return slot;
    }

    /**
     * The read-aloud voice reads section [index] now: the voice slots that
     * hold neither it nor the section after it are let go. Telling it the
     * section it already reads changes nothing.
     */
    public followVoiceSection(index: number): void {
        this._voiceSectionIndex = index;
        this._releaseUnneededVoiceSlots();
    }

    /** Read-aloud ended: every voice slot is let go. */
    public releaseVoiceSections(): void {
        this._voiceSectionIndex = null;
        this._releaseUnneededVoiceSlots();
    }

    /**
     * Lets go of the prev and next slots, loading or ready, and gives each
     * role a fresh one. A fixed-layout view that groups its pages another way
     * holds other spreads under the same keys, so what its neighbours hold is
     * no longer what it expects; the next `relocate` preloads them again.
     */
    public discardNeighbourSlots(): void {
        this._invalidateSlot(FoliateSlotRoleEnum.Prev);
        this._invalidateSlot(FoliateSlotRoleEnum.Next);
    }

    private _invalidateSlot(role: FoliateSlotRoleEnum.Prev | FoliateSlotRoleEnum.Next): void {
        const slot = role === FoliateSlotRoleEnum.Prev ? this._prevSlot : this._nextSlot;
        // A slot in its role is IDLE only while it holds no section and no
        // load (a load records its section as it starts, and one that ends
        // short of READY has already handed its role to a fresh slot), so
        // there is nothing to discard.
        if (slot.state === FoliateSlotStateEnum.Idle) return;
        this._releaseSlot(slot);
        const fresh = this._createSlot(role);
        if (role === FoliateSlotRoleEnum.Prev) {
            this._prevSlot = fresh;
        } else {
            this._nextSlot = fresh;
        }
    }

    /**
     * Brings section [sectionIndex] into view from the prev, next or voice
     * slot holding it READY and turns it to [anchor], resolving true;
     * resolves false, touching no slot, when none does, and the caller lays
     * the section out again. `null` names no section, so no slot holds it.
     *
     * The landing is always [anchor], never the page the slot stands on: a
     * section swapped out stays on the page it was read at, so a slot can
     * stand anywhere in its section.
     *
     * See `_swapAsync` for what becomes of the views around the reader.
     */
    public async swapToSectionAsync(
        sectionIndex: number | null,
        anchor: unknown,
    ): Promise<boolean> {
        const newActive = this._findReadySlot(
            [this._nextSlot, this._prevSlot, ...this._voiceSlots],
            // No section (past either end of the book) has no key: it finds no
            // spread, so the key is null, which no READY slot holds.
            this._findSlotKey(sectionIndex!),
        );
        if (newActive === null) return false;
        await this._swapAsync(newActive);
        await newActive.view.renderer.goTo({ index: sectionIndex, anchor });
        return true;
    }

    /**
     * Brings section [sectionIndex] into view in a view opened afresh for its
     * file and turns it to [anchor], resolving whether it landed: the way to
     * a file laid out another way than the one in view, which foliate cannot
     * show in place. The neighbours are let go first (they were the old
     * view's) and the view is laid out off-screen in the next slot, then
     * swapped in as a preloaded one is; the view it replaces leaves as a
     * swapped-out one does, closed only if it ever laid a section out
     * (`_disposeSlotView`). False, touching no view in viewport, when no book
     * opener is set or the layout fails: the caller goes on in place.
     *
     * [canShowBlank] says what a file that could not be reached does: a move
     * the reader asked for lands on its blank page, as a move in place does,
     * while a view opened again on the page already in view fails instead, so
     * that page stays.
     */
    public async reopenAtAsync(
        sectionIndex: number,
        anchor: unknown,
        canShowBlank: boolean,
    ): Promise<boolean> {
        const openBookAsync = this._openBookAsync;
        if (!openBookAsync) return false;
        this.discardNeighbourSlots();
        await this._preloadSectionAsync(
            this._nextSlot,
            openBookAsync,
            this._findSlotKey(sectionIndex),
            1,
            canShowBlank,
        );
        return this.swapToSectionAsync(sectionIndex, anchor);
    }

    /**
     * The section foliate's own turn goes to from the active one in [dir]:
     * the nearest one in the reading order (`linear` not `no`), or `null`
     * past either end of the book.
     */
    public findAdjacentSectionIndex(dir: 1 | -1): number | null {
        return this._findAdjacentKey(this._activeSlot.sectionIndex, dir);
    }

    /**
     * The view kept for the section a turn past this one's edge goes to in
     * [dir]; null until it has landed on a page of it.
     */
    public findNeighbourView(dir: 1 | -1): View | null {
        const { view } = dir === 1 ? this._nextSlot : this._prevSlot;
        return view.lastLocation ? view : null;
    }

    /**
     * Hands [read] section [index]'s laid-out document and resolves to what
     * it returns or resolves to. The document comes from the first that holds
     * the section:
     *   1. the view in viewport, or a READY prev, next or voice slot;
     *   2. a prev, next or voice slot still loading it, once its layout ends;
     *      the next slot is started on it first when it is the section after
     *      the one in view and the slot is free;
     *   3. a new voice slot, when it is the section the voice reads or the one
     *      after it: laid out once for every read waiting on it, and kept for
     *      the reads after them until the voice no longer needs it or one of
     *      the other three slots holds it;
     *   4. a temporary off-screen view, laid out for the read and let go once
     *      [read] settles.
     * A slot that lost its load on the way sends the read back to the views
     * of step 1, then on to step 4.
     *
     * The previous section is never preloaded for a read: preloading looks
     * ahead only. A temporary view does not take
     * a style broadcast that comes while it is alive; a voice slot does.
     *
     * A document whose frame left the page while [read] ran is read once
     * more, in a temporary view: foliate navigates a view to another section
     * in place, dropping the old document's frame, so what [read] measured
     * there describes no page. A temporary view is never navigated, so that
     * read is the last.
     */
    public async readLaidOutSectionAsync<T>(
        index: number,
        read: (doc: Document) => T | Promise<T>,
    ): Promise<T> {
        const doc = this._findLaidOutDocument(index)
            ?? await this._loadDocumentInSlotAsync(index);
        if (doc === null) {
            return this._readInTemporaryViewAsync(index, read);
        }
        // A document with no window has no frame to leave the page.
        const frame = doc.defaultView?.frameElement;
        const result = await read(doc);
        return frame?.isConnected === false ? this._readInTemporaryViewAsync(index, read) : result;
    }

    /**
     * Runs [read] on section [index] laid out in a temporary view, whatever
     * other view holds it: the one way to read a file before the view in
     * viewport has a book, as when a book's page direction is decided at open.
     */
    public readInTemporaryViewAsync<T>(
        index: number,
        read: (doc: Document) => T | Promise<T>,
    ): Promise<T> {
        return this._readInTemporaryViewAsync(index, read);
    }

    /**
     * Registers a handler called once for every existing slot view and
     * once per future slot view (when the coordinator creates a new
     * slot after a swap). `FoliateReaderRepositoryImpl` uses this to install `relocate` /
     * `load` listeners on every view; the listeners filter on
     * `activeView` so only the active slot's events are processed.
     */
    public addSlotCreatedListener(onSlotCreated: (view: View) => void): void {
        this._slotCreatedListeners.push(onSlotCreated);
        for (const slot of this._listAllSlots()) {
            onSlotCreated(slot.view);
        }
    }

    /**
     * Makes [newActive], a READY prev, next or voice slot, the view in
     * viewport. After a turn, from the prev or next slot, the side the reader
     * left is held by the old view in viewport, as a turn's slots hold the
     * sections beside it. Any other side is held by the READY one of the old
     * view in viewport, the prev and next slots and the voice slots that
     * holds the section adjacent to the new one on that side, as it stands.
     * The rest of the three are released (`_releaseSlot`), and a side none
     * holds gets a fresh slot.
     *
     * A swap to a voice slot starts preloading at once only a next side that
     * got a fresh slot, as a voice only reads on; prev waits for `FoliateReaderRepositoryImpl`'s
     * page-window trigger. A swap to the prev or next slot, a reader's turn or
     * the page following the voice into the section one away, starts
     * preloading at once the side it moved toward, as a further move across
     * the section's edge needs it next; the other side waits for that trigger.
     */
    private async _swapAsync(newActive: FoliatePreloadSlotEntity): Promise<void> {
        const oldActive = this._activeSlot;
        const newIndex = newActive.sectionIndex;
        const isTurnBack = newActive === this._prevSlot;
        const hadFocus = this._listDocuments(oldActive.view).some((doc) => doc.hasFocus());
        const swappedOut = new FoliatePreloadSlotEntity(
            oldActive.view,
            FoliateSlotStateEnum.Ready,
            oldActive.sectionIndex,
            null,
        );
        const leaving = [swappedOut, this._prevSlot, this._nextSlot]
            .filter((slot) => slot !== newActive);
        const voiceSlots = this._voiceSlots.filter((slot) => slot !== newActive);
        const candidates = [...leaving, ...voiceSlots];

        // Atomic CSS-transform swap via data-slot flip. The CSS rules in
        // sass/main.sass map data-slot to translateX(-100%) / none, so
        // assigning attributes in one job commits every transform change
        // in the same style recalc / paint cycle.
        this._assignRole(newActive.view, FoliateSlotRoleEnum.Active);
        this._activeSlot = new FoliatePreloadSlotEntity(
            newActive.view,
            FoliateSlotStateEnum.Active,
            newIndex,
            null,
        );
        // The neighbours of the view now in viewport, found once it is.
        const prevIndex = this._findAdjacentKey(newIndex, -1);
        const nextIndex = this._findAdjacentKey(newIndex, 1);
        // The view swapped out stays beside the new one only when it holds a
        // neighbour of it: a view opened afresh for another file's layout
        // comes in through the next slot from anywhere in the book.
        const newPrevSlot = this._findReadySlot(candidates, prevIndex);
        const newNextSlot = this._findReadySlot(candidates, nextIndex);
        this._prevSlot = this._placeSlot(newPrevSlot, FoliateSlotRoleEnum.Prev);
        this._nextSlot = this._placeSlot(newNextSlot, FoliateSlotRoleEnum.Next);
        this._voiceSlots = voiceSlots.filter(
            (slot) => slot !== newPrevSlot && slot !== newNextSlot,
        );
        for (const slot of leaving) {
            if (slot !== newPrevSlot && slot !== newNextSlot) {
                this._releaseSlot(slot);
            }
        }

        // As foliate does when it shows another section itself: the focus left
        // in the view swapped out would take the Tab key through its links.
        if (hadFocus) this._listDocuments(newActive.view)[0]?.defaultView?.focus();

        // Promote the new active: replay a synthetic `load` for each of its
        // documents (so FoliateReaderRepositoryImpl's active-filtered listeners fire) and
        // its position as a `relocate`, which delivers the setState. The new
        // active was previously preloaded — its real foliate events fired
        // then but were filtered out (it wasn't active).
        this._dispatchSyntheticActiveEvents(newActive.view);

        // `startPreloadXAsync` already catches its own errors internally;
        // these outer `.catch` handlers exist as a safety net in case
        // the inner catch itself throws (logger failure, frozen state).
        // A slot past IDLE makes the call a no-op.
        if (isTurnBack) {
            this.startPreloadPrevAsync(newIndex).catch((e) => {
                console.warn('[Preload] post-swap prev spawn failed', e);
            });
        } else {
            this.startPreloadNextAsync(newIndex).catch((e) => {
                console.warn('[Preload] post-swap next spawn failed', e);
            });
        }
    }

    private _listDocuments(view: View): Document[] {
        return view.renderer.getContents().map(({ doc }) => doc);
    }

    private _findReadySlot(
        candidates: FoliatePreloadSlotEntity[],
        index: number | null,
    ): FoliatePreloadSlotEntity | null {
        return candidates.find((candidate) => (
            candidate.state === FoliateSlotStateEnum.Ready && candidate.sectionIndex === index
        )) ?? null;
    }

    private _placeSlot(
        slot: FoliatePreloadSlotEntity | null,
        role: FoliateSlotRoleEnum.Prev | FoliateSlotRoleEnum.Next,
    ): FoliatePreloadSlotEntity {
        if (slot === null) return this._createSlot(role);
        this._assignRole(slot.view, role);
        return slot;
    }

    private _dispatchSyntheticActiveEvents(view: View): void {
        // Replay the `load` of each document so FoliateReaderRepositoryImpl re-attaches to
        // the new active (its real load fired during preload, filtered out
        // while it wasn't active). A spread holds two documents, each of
        // which needs its listeners.
        for (const { doc, index } of view.renderer.getContents()) {
            view.dispatchEvent(new CustomEvent('load', { detail: { doc, index } }));
        }

        // A spread has no `render()` to force and no column to be stale
        // (gotcha #43): its position is replayed as the `relocate` foliate
        // sent when it landed. The active view then reports it once, as
        // `goTo` onto the spread it already stands on sends none.
        if (view.isFixedLayout) {
            view.dispatchEvent(new CustomEvent('relocate', { detail: view.lastLocation }));
            return;
        }

        // [gotcha-23] Force a re-columnize at the now-active container width — a
        // `data-slot` transform promotion fires no ResizeObserver, so a slot
        // columnized at a stale preload width would otherwise ride in as a
        // half-column. render()'s own relocate is the authoritative setState (no
        // double relocate). Lives in FoliateStaleColumnizeDataSource; on removal, restore the
        // synthetic-relocate fallback documented there.
        this._foliateStaleColumnizeDataSource.forcePromotionRecolumnize(view);
    }

    private async _startPreloadAsync(
        slot: FoliatePreloadSlotEntity,
        currentSectionIndex: number,
        dir: 1 | -1,
    ): Promise<void> {
        if (slot.state !== FoliateSlotStateEnum.Idle) return;
        const openBookAsync = this._openBookAsync;
        if (!openBookAsync) return;

        const targetIndex = this._findAdjacentKey(currentSectionIndex, dir);
        if (targetIndex === null) return;

        await this._preloadSectionAsync(slot, openBookAsync, targetIndex, dir, false);
    }

    /**
     * Lays section [targetIndex] out in [slot], standing on its first page,
     * or its last when [dir] is -1, and marks the slot READY once its images
     * have decoded. A load that fails gives up the slot's role; a slot that
     * lost its role on the way, or whose load failed, lets its view go.
     */
    private async _preloadSectionAsync(
        slot: FoliatePreloadSlotEntity,
        openBookAsync: (index: number) => Promise<EpubBook>,
        targetIndex: number,
        dir: 1 | -1,
        canShowBlank: boolean,
    ): Promise<void> {
        slot.state = FoliateSlotStateEnum.Loading;
        // Record target index immediately so invalidation logic
        // (notifyActiveSectionChanged) can compare LOADING slots' targets
        // against the new expected adjacency. Without this, every active
        // relocate during preload would invalidate the in-flight slot
        // (sectionIndex === null ≠ expected), thrashing DOM and never
        // letting preload complete.
        slot.sectionIndex = targetIndex;
        const layoutEnded = new SharedSignalEntity();
        const loadEnded = new SharedSignalEntity();
        const load = new FoliateSlotLoadEntity(layoutEnded.promise, loadEnded.promise);
        slot.load = load;
        const startTime = performance.now();

        try {
            try {
                await this._loadSectionAsync(slot, openBookAsync, targetIndex, dir, canShowBlank);
            } finally {
                // Settled before the images decode: a read waiting on the
                // slot needs only the laid-out document. A load that failed or
                // lost its role has its end recorded on the slot below, in
                // this same job, before any waiter resumes.
                layoutEnded.resolve();
            }
            if (slot.load !== load) return;
            await this._awaitImagesDecodedAsync(slot);
            if (slot.load !== load) return;
            slot.state = FoliateSlotStateEnum.Ready;
            console.log('[Preload] READY', {
                role: slot.view.getAttribute('data-slot'),
                sectionIndex: targetIndex,
                elapsedMs: Math.round(performance.now() - startTime),
            });
            // A prev or next slot ready with a section a voice slot holds
            // makes that copy one too many.
            this._releaseUnneededVoiceSlots();
        } catch (e) {
            console.warn('[Preload] failed', e);
            // A slot whose load failed gives up its role rather than loading
            // again: a repeat `view.open()` reassigns `renderer` inside
            // foliate, but the half-initialized renderer stays in the shadow
            // DOM with live listeners. A slot already discarded on the way
            // has no role left to give.
            if (slot.load === load) {
                this._endFailedSlotRole(slot);
            }
        } finally {
            if (slot.state === FoliateSlotStateEnum.Ready) {
                // The styles a document is given as it loads reflow it after
                // foliate's first layout, and foliate counts its pages again
                // once its ResizeObserver tells it, which is later in the next
                // frame than that frame's callbacks.
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => loadEnded.resolve());
                });
            } else {
                // A load that has ended short of READY leaves the slot with no
                // role: discarded on the way, or failed. Its view goes now.
                slot.state = FoliateSlotStateEnum.Idle;
                this._disposeSlotView(slot);
                loadEnded.resolve();
            }
        }
    }

    /**
     * Opens the book in [slot]'s view and lays [targetIndex] out in it. A
     * slot that loses its role while the book opens (it no longer holds the
     * load it held on entry) skips the layout. A section that could not be
     * reached fails the load, unless [canShowBlank].
     */
    private async _loadSectionAsync(
        slot: FoliatePreloadSlotEntity,
        openBookAsync: (index: number) => Promise<EpubBook>,
        targetIndex: number,
        dir: 1 | -1,
        canShowBlank: boolean,
    ): Promise<void> {
        const { load } = slot;
        const book = await openBookAsync(targetIndex);
        await slot.view.open(book);
        if (slot.load !== load) return;

        // Apply the cached book stylesheet, spread mode and
        // max-inline-size BEFORE goTo so the section's first layout
        // uses them rather than paginator defaults. The stylesheet is
        // handed over only once, so without the cache this section
        // would never get it; spread mode and max-inline-size are
        // broadcast again, but would show defaults until then.
        this._applyCachedSettings(slot);

        // The prev slot stands on its section's last page and the next
        // on its first: where a turn across the section's edge lands
        // (`paginator.#turnPage`), so that turn's swap has nowhere to
        // scroll.
        await slot.view.renderer.goTo({
            index: targetIndex,
            anchor: dir === -1 ? () => 1 : () => 0,
        });
        this._laidOutViews.add(slot.view);

        // A section that could not be reached shows blank here. Kept, a
        // preloaded blank page would come into view on the turn; dropped, the
        // turn loads the section afresh.
        const isUnreachable = !canShowBlank && slot.view.renderer.getContents().some(
            ({ index }) => this._foliateBookEntryDataSource.hasUnreachableSection(
                book,
                book.sections[index].id,
            ),
        );
        if (isUnreachable) {
            throw new FoliateSectionUnreachableError();
        }
    }

    /**
     * Section [index]'s document in the view in viewport, or null when it
     * holds none of it: a fixed-layout pair holds two sections, a paginator one.
     */
    public findActiveDocument(index: number): Document | null {
        return this._findDocument(this._activeSlot, index);
    }

    /** Section [index]'s document in [slot]'s view, or null when the view does not hold it. */
    private _findDocument(slot: FoliatePreloadSlotEntity, index: number): Document | null {
        const laidOut = slot.view.renderer.getContents().find((content) => content.index === index);
        return laidOut?.doc ?? null;
    }

    /** Section [index]'s document in the view in viewport or a READY slot. */
    private _findLaidOutDocument(index: number): Document | null {
        for (const slot of this._listAllSlots()) {
            if (
                slot.state === FoliateSlotStateEnum.Active
                || slot.state === FoliateSlotStateEnum.Ready
            ) {
                const doc = this._findDocument(slot, index);
                if (doc !== null) return doc;
            }
        }
        return null;
    }

    /**
     * Section [index]'s document in the slot loading it, once its layout
     * ends; the next slot is started on it first when it is the section
     * after the one in view and the slot is free, and a voice slot when it
     * is a section the voice needs and no slot holds it. A slot that lost
     * that load before the layout ended may have lost it to another view
     * laying the section out (a voice slot lets its copy go once the prev or
     * next slot is READY with it), so the views are looked through again.
     * Null when no slot loads it and no view holds it then.
     */
    private async _loadDocumentInSlotAsync(index: number): Promise<Document | null> {
        // A fixed-layout file preloads no neighbour for a read: its slots are
        // kept up by the page turns.
        if (!this._isFixedLayoutSection(index) && this.findAdjacentSectionIndex(1) === index) {
            // Not awaited: the preload goes on past the layout to decode the
            // section's images. It logs its own failure; this catch is the
            // same safety net as the post-swap spawn's. A next slot past IDLE
            // makes it a no-op.
            this.startPreloadNextAsync(this._activeSlot.sectionIndex).catch((e) => {
                console.warn('[Preload] read-triggered next spawn failed', e);
            });
        }
        // A READY slot holding the section was read from already, so a slot
        // here holding it is still loading it.
        const key = this._findSlotKey(index);
        const slot = [this._prevSlot, this._nextSlot, ...this._voiceSlots]
            .find((candidate) => candidate.sectionIndex === key) ?? this._startVoiceSlot(index);
        if (slot === null) return null;
        const { load } = slot;
        await load.done;
        return slot.load === load
            ? this._findDocument(slot, index)
            : this._findLaidOutDocument(index);
    }

    /**
     * Runs [read] on section [index] laid out in a temporary view, joining a
     * layout of that section whose reads have not all settled, or queueing a
     * new one. The last read to settle lets the view go before it resolves.
     */
    private async _readInTemporaryViewAsync<T>(
        index: number,
        read: (doc: Document) => T | Promise<T>,
    ): Promise<T> {
        const layout = this._temporaryLayouts.get(index) ?? this._queueTemporaryLayout(index);
        layout.readCount += 1;
        try {
            return await read(this._findDocument(await layout.laidOut, index));
        } finally {
            layout.readCount -= 1;
            if (layout.readCount === 0) {
                this._temporaryLayouts.delete(index);
                layout.endReads();
                await layout.ended;
            }
        }
    }

    /** A temporary layout of section [index], begun once the one queued before it has ended. */
    private _queueTemporaryLayout(index: number): FoliateTemporaryLayoutEntity {
        const readsEnded = new SharedSignalEntity();
        const laidOut = this._layOutTemporaryViewInTurnAsync(index);
        const ended = this._endTemporaryViewAsync(laidOut, readsEnded);
        this._temporaryTurn = ended;
        const layout = new FoliateTemporaryLayoutEntity(
            laidOut,
            ended,
            0,
            () => readsEnded.resolve(),
        );
        this._temporaryLayouts.set(index, layout);
        return layout;
    }

    /** Lays the temporary view out once the one queued before it has ended. */
    private async _layOutTemporaryViewInTurnAsync(
        index: number,
    ): Promise<FoliatePreloadSlotEntity> {
        await this._temporaryTurn;
        return this._layOutTemporaryViewAsync(index);
    }

    /**
     * Lets the temporary view go once its reads have ended. A layout that failed
     * has let its view go already; its reads get the failure from [laidOut].
     */
    private async _endTemporaryViewAsync(
        laidOut: Promise<FoliatePreloadSlotEntity>,
        readsEnded: SharedSignalEntity,
    ): Promise<void> {
        const slot = await laidOut.catch(() => null);
        if (slot === null) {
            return;
        }
        await readsEnded.promise;
        this._disposeSlotView(slot);
    }

    /**
     * A temporary view with section [index] laid out in the reader's cached
     * settings. Its state stays `IDLE`, so `_disposeSlotView` closes it; a
     * layout that fails lets the view go and rejects.
     */
    private async _layOutTemporaryViewAsync(index: number): Promise<FoliatePreloadSlotEntity> {
        const slot = this._createSlot(FoliateSlotRoleEnum.Temporary);
        try {
            // No slot field holds the view and it has no load to lose, so its
            // layout is never skipped.
            await this._loadSectionAsync(
                slot,
                this._openTemporaryBookAsync ?? this._openBookAsync,
                index,
                1,
                false,
            );
            return slot;
        } catch (e) {
            this._disposeSlotView(slot);
            throw e;
        }
    }

    /**
     * Awaits image-decode completion for HTML `<img>` and SVG `<image>`
     * elements in the slot's freshly-loaded section. SVG images use a
     * sibling temp `<img>` keyed on the same href to drive the browser's
     * image-decode cache (SVGImageElement has no `decode()` method).
     */
    private async _awaitImagesDecodedAsync(slot: FoliatePreloadSlotEntity): Promise<void> {
        const promises = slot.view.renderer.getContents()
            .flatMap((content) => this._startImageDecodes(content.doc));
        if (promises.length === 0) return;

        await Promise.all(promises);
    }

    /** Starts decoding the images of [doc], a document of a slot, and gives a promise for each. */
    private _startImageDecodes(doc: Document): Array<Promise<unknown>> {
        const htmlImages = Array.from(
            doc.querySelectorAll<HTMLImageElement>('img'),
        );
        const svgImages = Array.from(
            doc.querySelectorAll<SVGImageElement>('image'),
        );
        const promises: Promise<unknown>[] = htmlImages.map(
            (img) => img.decode().catch((e) => {
                console.warn('[Preload] image decode failed', img.src, e);
            }),
        );
        svgImages.forEach((svgImg) => {
            const href = svgImg.getAttribute('href')
                ?? svgImg.getAttributeNS(
                    'http://www.w3.org/1999/xlink',
                    'href',
                );
            if (!href) return;
            const tempImg = doc.createElement('img');
            tempImg.src = href;
            promises.push(tempImg.decode().catch((e) => {
                console.warn('[Preload] svg image decode failed', href, e);
            }));
        });

        return promises;
    }

    /**
     * The section a turn from [current] in [dir] goes to, in the reading
     * order of the whole book: the key of the next fixed-layout spread, or
     * the next reflowed file (`FoliateFixedLayoutDataSource.findNeighbourKey`),
     * whatever the view in viewport shows. `null` past either end of the book.
     */
    private _findAdjacentKey(current: number, dir: 1 | -1): number | null {
        return this._foliateFixedLayoutDataSource.findNeighbourKey(
            this._activeSlot.view.book, current, dir,
        );
    }

    /**
     * The key the slots know section [index] by: for a fixed-layout file the
     * smallest index in the spread that holds it, [index] itself for a
     * reflowed file.
     */
    private _findSlotKey(index: number): number {
        return this._foliateFixedLayoutDataSource.findSpreadKey(index) ?? index;
    }

    /** Whether section [index] of the open book is laid out as pages. */
    private _isFixedLayoutSection(index: number | null): boolean {
        // No section (a slot that holds none) names no file.
        return this._foliateFixedLayoutDataSource.isFixedLayoutSection(
            this._activeSlot.view.book, index ?? Number.NaN,
        );
    }

    private _findAdjacentLinearIndex(
        sections: FoliateSection[],
        current: number,
        dir: 1 | -1,
    ): number | null {
        for (
            let i = current + dir;
            i >= 0 && i < sections.length;
            i += dir
        ) {
            if (sections[i]?.linear !== 'no') return i;
        }
        return null;
    }

    /**
     * A new voice slot laying section [index] out, when it is a section the
     * voice needs; null when it is not. The caller has found no slot holding
     * it.
     */
    private _startVoiceSlot(index: number): FoliatePreloadSlotEntity | null {
        if (!this._isVoiceSection(index)) return null;
        const slot = this._createSlot(FoliateSlotRoleEnum.Voice);
        this._voiceSlots.push(slot);
        // Not awaited: a read waits on the slot's load, as it waits on a
        // preload it starts in the next slot. The load logs its own failure;
        // this catch is the same safety net as theirs.
        this._preloadSectionAsync(slot, this._openBookAsync, index, 1, false).catch((e) => {
            console.warn('[Preload] read-triggered voice spawn failed', e);
        });
        return slot;
    }

    /** Whether section [index] is the one the voice reads or the one after it. */
    private _isVoiceSection(index: number | null): boolean {
        const voice = this._voiceSectionIndex;
        // A fixed-layout file keeps no voice slot: a slot is a candidate to
        // swap into viewport, and one opened in another shape than the
        // spreads' would show a page where a pair is held. What the voice
        // reads there is read in a temporary view (gotcha #41, #43).
        if (voice === null || this._isFixedLayoutSection(index)) return false;
        const { sections } = this._activeSlot.view.book;
        return index === voice || index === this._findAdjacentLinearIndex(sections, voice, 1);
    }

    /** Whether the view in viewport or a READY prev / next slot holds section [index]. */
    private _isHeldByActiveOrNeighbourSlot(index: number | null): boolean {
        return [this._activeSlot, this._prevSlot, this._nextSlot].some((slot) => (
            slot.sectionIndex === index
            && (
                slot.state === FoliateSlotStateEnum.Active
                || slot.state === FoliateSlotStateEnum.Ready
            )
        ));
    }

    /**
     * Ends the role of [slot], a prev or next slot or the view swapped out of
     * viewport, leaving it: one READY with
     * a section the voice needs becomes a voice slot as it stands, laid out
     * no second time; any other lets its view go.
     */
    private _releaseSlot(slot: FoliatePreloadSlotEntity): void {
        if (slot.state === FoliateSlotStateEnum.Ready && this._isVoiceSection(slot.sectionIndex)) {
            this._assignRole(slot.view, FoliateSlotRoleEnum.Voice);
            this._voiceSlots.push(slot);
        } else {
            this._disposeSlotView(slot);
        }
    }

    /**
     * Lets go of every voice slot holding no section the voice needs, or one
     * the view in viewport or a READY prev / next slot holds too.
     */
    private _releaseUnneededVoiceSlots(): void {
        const kept: FoliatePreloadSlotEntity[] = [];
        for (const slot of this._voiceSlots) {
            const index = slot.sectionIndex;
            if (this._isVoiceSection(index) && !this._isHeldByActiveOrNeighbourSlot(index)) {
                kept.push(slot);
            } else {
                this._disposeSlotView(slot);
            }
        }
        this._voiceSlots = kept;
    }

    /** [slot], whose load failed while it held its role, gives that role up. */
    private _endFailedSlotRole(slot: FoliatePreloadSlotEntity): void {
        if (slot === this._prevSlot) {
            this._invalidateSlot(FoliateSlotRoleEnum.Prev);
        } else if (slot === this._nextSlot) {
            this._invalidateSlot(FoliateSlotRoleEnum.Next);
        } else if (slot === this._preloadedPageSlot) {
            this._preloadedPageSlot = null;
        } else {
            this._voiceSlots = this._voiceSlots.filter((voiceSlot) => voiceSlot !== slot);
        }
    }

    private _listAllSlots(): FoliatePreloadSlotEntity[] {
        const slots = [this._activeSlot, this._prevSlot, this._nextSlot, ...this._voiceSlots];
        return this._preloadedPageSlot === null ? slots : [...slots, this._preloadedPageSlot];
    }

    private _createSlot(role: FoliateSlotRoleEnum): FoliatePreloadSlotEntity {
        const view = document.createElement('foliate-view') as View;
        this._assignRole(view, role);
        this._container.appendChild(view as Node);
        for (const onSlotCreated of this._slotCreatedListeners) {
            onSlotCreated(view);
        }
        return new FoliatePreloadSlotEntity(
            view,
            role === FoliateSlotRoleEnum.Active
                ? FoliateSlotStateEnum.Active
                : FoliateSlotStateEnum.Idle,
            null,
            null,
        );
    }

    /**
     * Gives [view] its [role]: where it stands, and whether it is `inert`. Only
     * the view in viewport is not: the text of any other is nothing the reader
     * can see, so no screen reader or Tab key may land on it (gotcha #56).
     */
    private _assignRole(view: View, role: FoliateSlotRoleEnum): void {
        view.setAttribute('data-slot', role);
        view.toggleAttribute('inert', role !== FoliateSlotRoleEnum.Active);
    }

    /**
     * Ends [slot]'s role and lets its `<foliate-view>` go. Dropping the load
     * makes a load still in flight for the slot bail at its next await;
     * until that load ends, the view stays in the DOM, off-screen under its
     * old `data-slot`, and `_preloadSectionAsync` brings the slot back here.
     *
     * Only a view that has laid out a section is closed. foliate's
     * `Paginator.destroy()`, which `view.close()` calls, dereferences its
     * inner view without a guard. `#display` creates that inner view as soon
     * as the first section's file is read; before that, or when that read
     * fails, it is unset and closing throws. Waiting for a finished layout is
     * later than needed but enough: a view mid-load is never disposed here,
     * and once the file is read nothing left in a first load fails, so a view
     * whose first load failed has no inner view. Such a view is only removed;
     * its paginator's ResizeObserver lays nothing out (`render()` returns
     * without the inner view).
     *
     * A laid-out view removed without `close()` would keep that observer live
     * on the detached element: its callbacks run `render()` → `columnize()`,
     * which reads the detached iframe's null `documentElement`, and it keeps
     * firing "ResizeObserver loop completed with undelivered notifications".
     */
    private _disposeSlotView(slot: FoliatePreloadSlotEntity): void {
        slot.load = null;
        if (slot.state === FoliateSlotStateEnum.Loading) return;
        if (this._laidOutViews.has(slot.view)) {
            slot.view.close();
        }
        slot.view.remove();
    }
}
