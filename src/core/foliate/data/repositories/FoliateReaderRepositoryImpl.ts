import type { EpubBook, EpubEntryDataDetail } from '@foliate/epub.js';
import type { View, RelocateDetail, LoadDetail } from '@foliate/view.js';

import type { FoliateFixedLayoutDataSource } from '../data_sources/FoliateFixedLayoutDataSource';
import type { FoliateStaleColumnizeDataSource } from '../data_sources/FoliateStaleColumnizeDataSource';
import { FoliateCfiRangeEntity } from '../../domain/entities/FoliateCfiRangeEntity';
import { FoliateContainerSizeEntity } from '../../domain/entities/FoliateContainerSizeEntity';
import { FoliateViewportSizeEntity } from '../../domain/entities/FoliateViewportSizeEntity';
import { FoliateFixedLayoutShapeEnum } from '../../domain/entities/FoliateFixedLayoutShapeEnum';
import { FoliateGoToTargetEntity } from '../../domain/entities/FoliateGoToTargetEntity';
import { FoliateNearbyPageEntity } from '../../domain/entities/FoliateNearbyPageEntity';
import { FoliatePageDocumentEntity } from '../../domain/entities/FoliatePageDocumentEntity';
import { FoliatePreloadedPageEntity } from '../../domain/entities/FoliatePreloadedPageEntity';
import { FoliateMutexEntity } from '../../domain/entities/FoliateMutexEntity';
import { FoliatePositionEntity } from '../../domain/entities/FoliatePositionEntity';
import type { FoliateVoiceMoveEntity } from '../../domain/entities/FoliateVoiceMoveEntity';
import type { FoliatePictureLimitDataSource } from '../data_sources/FoliatePictureLimitDataSource';
import type { FoliateSectionHrefDataSource } from '../data_sources/FoliateSectionHrefDataSource';
import type { FoliateBookEntryDataSource } from '../data_sources/FoliateBookEntryDataSource';
import type { FoliatePreloadDataSource } from '../data_sources/FoliatePreloadDataSource';
import { FoliateRegroupError } from '../../domain/exceptions/FoliateRegroupError';
import { FoliateSectionUnreachableError } from '../../domain/exceptions/FoliateSectionUnreachableError';
import { FoliateVoicePageMoveError } from '../../domain/exceptions/FoliateVoicePageMoveError';
import type { FoliateCfiTarget } from '../../types/FoliateCfiTarget';
import type { FoliateBook } from '../../types/FoliateBook';
import type { FoliateNavigationTarget } from '../../types/FoliateNavigationTarget';
import { SharedSignalEntity } from '../../../shared/domain/entities/SharedSignalEntity';
import bookContentCss from '../../../../sass/book-content.sass';
import bookLinkCss from '../../../../sass/book-link.sass';
import type { FoliateLinkDetail } from '../../types/FoliateLinkDetail';
import type { FoliateOverlayDetail } from '../../types/FoliateOverlayDetail';
import type { FoliateLoadedContent } from '../../types/FoliateLoadedContent';
import { FoliatePageMoveKindEnum } from '../../domain/entities/FoliatePageMoveKindEnum';
import type { FoliateActiveSectionLoadedListener } from '../../domain/repositories/FoliateActiveSectionLoadedListener';
import type { FoliateDocumentLoadedListener } from '../../domain/repositories/FoliateDocumentLoadedListener';
import type { FoliateLayoutSettledListener } from '../../domain/repositories/FoliateLayoutSettledListener';
import type { FoliatePageLandedListener } from '../../domain/repositories/FoliatePageLandedListener';
import type { FoliatePageChangedListener } from '../../domain/repositories/FoliatePageChangedListener';
import type { FoliateLinkJumpListener } from '../../domain/repositories/FoliateLinkJumpListener';
import type { FoliateNavigationLandedListener } from '../../domain/repositories/FoliateNavigationLandedListener';
import type { FoliatePositionListener } from '../../domain/repositories/FoliatePositionListener';
import type { FoliateSectionLaidOutListener } from '../../domain/repositories/FoliateSectionLaidOutListener';
import type { FoliateSectionTextListener } from '../../domain/repositories/FoliateSectionTextListener';
import type { FoliateWritingModeListener } from '../../domain/repositories/FoliateWritingModeListener';
import { SINGLE_COLUMN_COUNT, SPREAD_COLUMN_COUNT } from '../../domain/repositories/FoliateReaderRepository';
import type { FoliateReaderRepository } from '../../domain/repositories/FoliateReaderRepository';
import type { FoliateChapterLoadFailureCauseEnum } from '../../domain/entities/FoliateChapterLoadFailureCauseEnum';

/**
 * A destination that names a place inside its file: an href's `#id`, or a
 * CFI's path after the `!`. A fixed-layout page's own CFI names only the file.
 */
const PLACE_IN_FILE = /[#!][^)]/;

/**
 * A goto destination that is a reading-progress fraction (`0.5`). Only a
 * bare number qualifies: a chapter file name that merely starts with digits
 * (`001.xhtml`) is a place in the book, and `parseFloat` alone would read it
 * as `1` and send the reader to the end. Tried only after the destination has
 * failed to name a chapter, so a file named just `001` is still a chapter.
 */
const PROGRESS_FRACTION = /^\d*\.?\d+$/;

/** The values of a book's `dir`, the spine's `page-progression-direction`. */
const RIGHT_TO_LEFT = 'rtl';
const LEFT_TO_RIGHT = 'ltr';

/**
 * Everything the reader says to foliate and hears from it: the view and its
 * preload slots, opening a book, page turns and jumps, position, geometry, the
 * time a re-layout takes to settle, and the patches foliate needs. It knows no
 * Flutter message and no feature service; what foliate does is told to one
 * listener for each of ten moments, in the order foliate gives them. Each
 * call runs where the bridge's own work of that moment stops, so the listener
 * acts on a view already in the state the moment names.
 */
export class FoliateReaderRepositoryImpl implements FoliateReaderRepository {
    private _sectionTextListener: FoliateSectionTextListener | null = null;
    private _documentLoadedListener: FoliateDocumentLoadedListener | null = null;
    private _sectionLaidOutListener: FoliateSectionLaidOutListener | null = null;
    private _activeSectionLoadedListener: FoliateActiveSectionLoadedListener | null = null;
    private _writingModeListener: FoliateWritingModeListener | null = null;
    private _pageLandedListener: FoliatePageLandedListener | null = null;
    private _positionListener: FoliatePositionListener | null = null;
    private _pageChangedListener: FoliatePageChangedListener | null = null;
    private _navigationLandedListener: FoliateNavigationLandedListener | null = null;
    private _linkJumpListener: FoliateLinkJumpListener | null = null;
    private _layoutSettledListener: FoliateLayoutSettledListener | null = null;
    /** The footers whose feet are watched ({@link _watchNewFeet}). */
    private readonly _watchedFooters = new WeakSet<HTMLElement>();

    /**
     * Serializes every move of the view in viewport: the page turns, a voice's
     * follows and the jumps (gotcha 30). A second move arriving mid-flight WAITS
     * its turn rather than being dropped: a clock-driven caller (narration's
     * page follow) has no way to notice a dropped turn, and the crossing it
     * came from is already consumed, so the reader would stay a page behind for
     * the rest of that sentence. Not re-entrant — no page move calls another.
     */
    private readonly _pageMoveMutex: FoliateMutexEntity = new FoliateMutexEntity();

    /** Page turns and voice follows asked for that have not landed yet; jumps are not counted. */
    private _pendingTurnCount: number = 0;

    /**
     * The move a voice wants now; null when it wants none. Its identity is
     * whether a move is still wanted: one no longer wanted was taken over by a
     * later one, or the voice stopped. A promise cannot be cancelled, nor
     * foliate's `#display` reached, so a move taken over while on its way still
     * lands; it is only never asked for again.
     */
    private _wantedVoiceMove: FoliateVoiceMoveEntity | null = null;

    /** A voice's moves, one at a time: one taken over while it waits never starts. */
    private readonly _voiceMoveMutex: FoliateMutexEntity = new FoliateMutexEntity();

    /**
     * Ends the wait of a preloaded page still being laid out, once a page move is
     * asked for or the page is no longer wanted; null while none waits.
     */
    private _preloadedPageWaitEnd: SharedSignalEntity | null = null;

    private _currentContentDoc: Document | null = null;
    private _chapterCurrentPage: number = 0;
    private _chapterTotalPage: number = 0;
    private _isAtEnd: boolean = false;
    private _currentCfi: string = '';

    private _isVerticalRl: boolean = false;

    /** `_onLink` bound once: adding the same function again is a no-op. */
    private readonly _onLinkEvent: EventListener = this._onLink.bind(this);

    /** `_onScroll` bound once, for the same reason. */
    private readonly _onScrollEvent: EventListener = this._onScroll.bind(this);

    /** The scroll offset the page in view last landed at (the paginator's `start`). */
    private _landedStart: number = 0;

    /** Whether a move after a scroll of the browser's waits for its turn. */
    private _isFollowingScroll: boolean = false;

    /**
     * How many pages the spread of a fixed-layout book in view lays out (1 or
     * 2), as of the last relocate; stays 1 for a book that is not. A
     * paginator's column count is read from its container instead
     * (`getActualColumnCount`).
     */
    private _fixedLayoutColumnCount: number = 1;

    /**
     * How the open fixed-layout book's pages are grouped: the reader's choice
     * (`setMaxColumnCount`) and the container's width decide it
     * (`FoliateFixedLayoutDataSource.decideShape`), and the active renderer was opened with
     * it. Changes only through `_reshapeFixedLayoutAsync`.
     */
    private _fixedLayoutShape: FoliateFixedLayoutShapeEnum = FoliateFixedLayoutShapeEnum.Single;

    /**
     * The section the reader is on in the open fixed-layout book, as of the
     * last relocate; null until the first page is shown.
     */
    private _fixedLayoutSectionIndex: number | null = null;

    /**
     * The index of each chapter's first section of the open book, kept when
     * any of its files is laid out as pages; none for a book with no table of
     * contents. Set at open for such a book, the only kind that asks.
     */
    private _fixedLayoutChapterStarts!: number[];

    /**
     * The page direction decided once, at open, for a book that lays some
     * files out as pages and others as text: true right to left. Null for
     * any other book, which keeps the direction its package document gives.
     */
    private _decidedRightToLeft: boolean | null = null;

    /**
     * Whether the open book lays some files out as pages and others as text:
     * only such a book has a view opened afresh when the reader moves across
     * the two. A book of one layout moves as foliate moves it. Set at open.
     */
    private _isMixedLayoutBook!: boolean;

    /**
     * The section each loaded document holds, recorded from its `load` before
     * any listener hears of it: a preloaded or temporary view's document is
     * asked about before its view is the one in viewport.
     */
    private readonly _documentSectionIndexes: WeakMap<Document, number> = new WeakMap();

    /** The view each loaded document is in, recorded with its section. */
    private readonly _documentViews: WeakMap<Document, View> = new WeakMap();

    /** The column count `setMaxColumnCount` last set; null before Flutter has set one. */
    private _requestedColumnCount: number | null = null;

    /** The pixel width `setMaxInlineSize` last set; null before Flutter has set one. */
    private _requestedMaxInlineSize: number | null = null;

    /**
     * `#container` resize observer for the ACTIVE view.
     *
     * Owned here, not by `FoliatePreloadDataSource`: `_disposeSlotView` only runs for
     * a DISCARDED slot and holds no reference to it, while `_swapAsync`
     * recycles the old active slot without disposing it — so `_observeContainer`
     * disconnects its own predecessor on every re-entry (it re-runs on each
     * chapter swap, which replays `load`).
     */
    private _containerObserver: ResizeObserver | null = null;

    /**
     * The container size last seen by an observer callback; null until the
     * first one, which is a new size too. Kept across observers, since every
     * new observer reports the size it starts with, and that is not a change.
     */
    private _containerSize: FoliateContainerSizeEntity | null = null;
    /** The window's last change of size. */
    private _latestWindowResize: Event | null = null;

    /**
     * What the page last shown holds. foliate's own `lastLocation` also takes
     * the `body` it reports while the container has no room for a page.
     */
    private _shownRange: Range | null | undefined = null;

    /** Ends a page turn's wait for a container with room for a page; null while none waits. */
    private _pageAreaSignal: SharedSignalEntity | null = null;

    /**
     * Runs from a re-layout's start until it settles, then the listener is
     * told. Not the observer's: a chapter swap re-points the observer while a
     * re-layout a setter started is still settling. Never cleared, since the
     * Dart reader loads a fresh page for every book open.
     */
    private _layoutSettleTimer: ReturnType<typeof setTimeout> | null = null;

    /**
     * The section foliate is anchored at the end of, rather than at the text in
     * view: the one the last page move turned back into. Null after any other
     * move, and once `anchorToTextInView` has moved the anchor.
     */
    private _endAnchoredSectionIndex: number | null = null;

    /**
     * Trailing-edge window of a re-layout. Floor comes from measured device
     * behaviour: a rotation's last `relocate` landed 62–66 ms after our
     * observer callback (n=2, SM S9160), so a shorter window would emit while
     * the layout was still settling.
     */
    private static readonly _layoutSettleDelayMs: number = 150;

    /**
     * Watches the body of the chapter in view, to start the layout settle
     * timer when it changes size after it was laid out (`_watchChapterResize`).
     */
    private _chapterObserver: ResizeObserver | null = null;

    /** The watched chapter's box at its last report; null until its first. */
    private _chapterBox: DOMRectReadOnly | null = null;

    /**
     * Tracks docs whose per-doc handlers (the document-loaded listener's) have
     * been attached. With three coordinator slots all firing their own `load`
     * events, the handlers must attach once per doc rather than once per event.
     */
    private _handledDocs: WeakSet<Document> = new WeakSet();

    constructor(
        private readonly _foliatePreloadDataSource: FoliatePreloadDataSource,
        private readonly _foliateStaleColumnizeDataSource: FoliateStaleColumnizeDataSource,
        private readonly _foliateBookEntryDataSource: FoliateBookEntryDataSource,
        private readonly _foliateFixedLayoutDataSource: FoliateFixedLayoutDataSource,
        private readonly _foliateSectionHrefDataSource: FoliateSectionHrefDataSource,
        private readonly _foliatePictureLimitDataSource: FoliatePictureLimitDataSource,
    ) {
        // The text of these stylesheets never changes, so it is handed over
        // once; views opened later get it from the preload data source's cache.
        // The content's comes first: its `@namespace` has to precede every rule.
        this._foliatePreloadDataSource.broadcastStyles(`${bookContentCss}\n${bookLinkCss}`);
        window.addEventListener('resize', this._onWindowResize.bind(this));
    }

    /** Sets who prepares the text of each reflowed section before foliate loads it. */
    public setSectionTextListener(listener: FoliateSectionTextListener): void {
        this._sectionTextListener = listener;
    }

    /** Sets who is told that a section document loaded in any slot. */
    public setDocumentLoadedListener(listener: FoliateDocumentLoadedListener): void {
        this._documentLoadedListener = listener;
    }

    /** Sets who is told that a section was laid out for the first time in any slot. */
    public setSectionLaidOutListener(listener: FoliateSectionLaidOutListener): void {
        this._sectionLaidOutListener = listener;
    }

    /** Sets who is told that the view in viewport loaded a section. */
    public setActiveSectionLoadedListener(listener: FoliateActiveSectionLoadedListener): void {
        this._activeSectionLoadedListener = listener;
    }

    /** Sets who is told that the section in view changed its writing direction. */
    public setWritingModeListener(listener: FoliateWritingModeListener): void {
        this._writingModeListener = listener;
    }

    /** Sets who is told that a view, in viewport or not, landed on a page. */
    public setPageLandedListener(listener: FoliatePageLandedListener): void {
        this._pageLandedListener = listener;
    }

    /** Sets who is told that the view in viewport relocated. */
    public setPositionListener(listener: FoliatePositionListener): void {
        this._positionListener = listener;
    }

    /** Sets who is told that the page in view changed. */
    public setPageChangedListener(listener: FoliatePageChangedListener): void {
        this._pageChangedListener = listener;
    }

    /** Sets who is told that a navigation is over. */
    public setNavigationLandedListener(listener: FoliateNavigationLandedListener): void {
        this._navigationLandedListener = listener;
    }

    /** Sets who is told that a jump to a tapped link's target starts and ends. */
    public setLinkJumpListener(listener: FoliateLinkJumpListener): void {
        this._linkJumpListener = listener;
    }

    /** Sets who is told that a re-layout settled. */
    public setLayoutSettledListener(listener: FoliateLayoutSettledListener): void {
        this._layoutSettledListener = listener;
    }

    /**
     * The currently active `<foliate-view>` — the source of truth for
     * bridge events. Delegates to `FoliatePreloadDataSource.activeView` so
     * `this.view.*` call sites keep working as the coordinator swaps
     * which view is in viewport across cross-chapter navigations.
     */
    public get view(): View {
        return this._foliatePreloadDataSource.activeView;
    }

    /**
     * Whether the open book is a fixed-layout one (gotcha #43): foliate shows
     * it with `FixedLayout` and not the paginator, so it has no pages and no
     * text columns, so the features built on those (font settings, column
     * layout, the reading aid's spacing) stand down. It has an overlayer, which
     * our foliate fork gives it, so highlights, read-aloud and word lookup work.
     * False until a book opens.
     */
    public readFrameScale(doc: Document): number {
        return this._foliateFixedLayoutDataSource.readFrameScale(doc);
    }

    public readTocFileName(tocHref: string): string {
        return this._foliateSectionHrefDataSource.readTocFileName(tocHref);
    }

    public get isFixedLayout(): boolean {
        return this.view.isFixedLayout;
    }

    public isFixedLayoutSection(index: number): boolean {
        return this._foliateFixedLayoutDataSource.isFixedLayoutSection(this.view.book, index);
    }

    public isFixedLayoutDocument(doc: Document): boolean {
        const index = this._documentSectionIndexes.get(doc);
        return index === undefined
            ? this.isFixedLayout
            : this.isFixedLayoutSection(index);
    }

    /** The document of the section in view; null until the first one loads. */
    public get currentContentDoc(): Document | null {
        return this._currentContentDoc;
    }

    /**
     * Every loaded section across all preload slots (active + prev + next),
     * each with its overlayer — so the reading-aid clear reaches preloaded
     * siblings, not just the active section (delegates to the coordinator).
     */
    public getAllLoadedContents(): FoliateLoadedContent[] {
        return this._foliatePreloadDataSource.getAllLoadedContents();
    }

    /**
     * Hands [read] section [index]'s laid-out document and resolves to what
     * it returns (delegates to the coordinator, which owns every view).
     */
    public readLaidOutSectionAsync<T>(
        index: number,
        read: (doc: Document) => T | Promise<T>,
    ): Promise<T> {
        return this._foliatePreloadDataSource.readLaidOutSectionAsync(index, read);
    }

    /**
     * The document of section [index] in the view in viewport, null when it
     * holds none of it: a fixed-layout pair holds two sections, the paginator
     * one (delegates to the coordinator).
     */
    public findActiveDocument(index: number): Document | null {
        return this._foliatePreloadDataSource.findActiveDocument(index);
    }

    /**
     * The section in view: the paginator's, or the key of the fixed-layout
     * spread (its first page, gotcha #43). Null while none is laid out.
     */
    public findShownSectionIndex(): number | null {
        if (this.isFixedLayout) {
            return this._fixedLayoutSectionIndex;
        }
        const [active] = this.view.renderer.getContents();
        return active === undefined ? null : active.index;
    }

    /** The read-aloud voice reads section [index] now (delegates to the coordinator). */
    public followVoiceSection(index: number): void {
        this._foliatePreloadDataSource.followVoiceSection(index);
    }

    /** Read-aloud ended (delegates to the coordinator). */
    public releaseVoiceSections(): void {
        this._foliatePreloadDataSource.releaseVoiceSections();
    }

    /**
     * Sets a root class on one document (the owner of the slots' documents
     * applies it). The caller owns what the class means.
     */
    public applyRootClass(doc: Document, className: string, isOn: boolean): void {
        this._foliatePreloadDataSource.applyRootClass(doc, className, isOn);
    }

    /** Sets a root class on every loaded document (the coordinator owns the slots). */
    public broadcastRootClass(className: string, isOn: boolean): void {
        this._foliatePreloadDataSource.broadcastRootClass(className, isOn);
    }

    /**
     * Opens the book the reader server holds in the view in viewport and applies what was set
     * before it opened, so the first section lays out in the resolved column
     * count rather than a paginator default that would reflow later.
     *
     * The view is opened for the file the book's text starts at, laid out as
     * that file asks; `gotoAsync` opens it afresh when the place it goes
     * to is a file laid out the other way.
     */
    public async openBookAsync(): Promise<void> {
        // The book's file list, then a foliate EPUB read through it one entry
        // at a time, never the whole file (gotcha #32).
        await this._foliateBookEntryDataSource.fetchListingAsync();
        // Register listeners on every coordinator slot — both existing and
        // future. The relocate / load handlers filter on the active view
        // internally so prev / next slot events don't leak; per-doc handlers
        // attach exactly once via the handledDocs WeakSet.
        this._foliatePreloadDataSource.addSlotCreatedListener(this._onSlotCreated.bind(this));
        // Every slot opens an EPUB of its own, over the same loader, readied
        // for the file it lays out: foliate picks its renderer by the book's
        // layout at open. A temporary view shows its file on its own.
        this._foliatePreloadDataSource.setBookOpener(
            (index: number) => this._openBookForSectionAsync(index),
        );
        this._foliatePreloadDataSource.setTemporaryBookOpener(
            (index: number) => this._openAloneBookAsync(index),
        );

        this._fixedLayoutShape = this._decideFixedLayoutShape();
        const book = await this._openEntryBookAsync();
        this._isMixedLayoutBook = this._foliateFixedLayoutDataSource.isMixedLayoutBook(book);
        this._decidedRightToLeft = await this._decideMixedBookDirectionAsync(book);
        this._foliateFixedLayoutDataSource.prepareBook(
            book, this._findTextStartIndex(book), this._fixedLayoutShape, this._decidedRightToLeft,
        );
        await this.view.open(book);
        // The book the view holds from now on, which every question below asks.
        const openBook = this.view.book;
        this._foliateFixedLayoutDataSource.buildSpreadTable(openBook, this._fixedLayoutShape);
        if (this._foliateFixedLayoutDataSource.hasFixedLayoutSection(openBook)) {
            this._fixedLayoutChapterStarts = await this._foliateFixedLayoutDataSource
                .findChapterStartsAsync(openBook);
        }
        // Apply the settings cached before `main` (notably the spread
        // column count set by a pre-`main` `setMaxColumnCount`) to the
        // freshly-opened active slot BEFORE the opening navigation.
        // Symmetric with the preload slots' own pre-`goTo` cached-settings
        // application.
        this._foliatePreloadDataSource.applyCachedSettingsToActiveView();
        this._attachSelectionScrollLock();
    }

    /**
     * The page direction of [book], a fresh EPUB, decided once for a book
     * that lays some files out as pages and others as text: the spine's
     * `page-progression-direction` when it names one, else the writing
     * direction of the first reflowed file in the reading order, laid out in
     * a temporary view (vertical-rl or right-to-left text reads right to
     * left). A file that cannot be reached tells none, and the book reads left
     * to right. Null for any other book: it keeps the direction it has always
     * had, file by file.
     */
    private async _decideMixedBookDirectionAsync(book: EpubBook): Promise<boolean | null> {
        const fixedLayoutDataSource = this._foliateFixedLayoutDataSource;
        if (!this._isMixedLayoutBook) {
            return null;
        }
        if (book.dir === RIGHT_TO_LEFT || book.dir === LEFT_TO_RIGHT) {
            return book.dir === RIGHT_TO_LEFT;
        }
        const index = book.sections.findIndex((section, i) => (
            section.linear !== 'no' && !fixedLayoutDataSource.isFixedLayoutSection(book, i)
        ));
        if (index < 0) {
            return false;
        }
        try {
            return await this._foliatePreloadDataSource.readInTemporaryViewAsync(
                index,
                (doc: Document | null) => this._isReadRightToLeft(doc),
            );
        } catch (e) {
            if (e instanceof FoliateSectionUnreachableError) {
                return false;
            }
            throw e;
        }
    }

    /** Whether [doc]'s text runs right to left: vertical-rl, or right-to-left lines. */
    private _isReadRightToLeft(doc: Document | null): boolean {
        if (doc?.body == null) {
            return false;
        }
        const style = doc.defaultView?.getComputedStyle(doc.body);
        return style?.writingMode === 'vertical-rl' || style?.direction === RIGHT_TO_LEFT;
    }

    /**
     * The section [book]'s text starts at, where foliate's `goToTextStart`
     * goes: the `bodymatter` landmark's file, else the first section in the
     * reading order.
     */
    private _findTextStartIndex(book: FoliateBook): number {
        const href = book.landmarks
            ?.find((landmark) => landmark.type.includes('bodymatter') || landmark.type.includes('text'))
            ?.href;
        const index = href === undefined ? null : book.resolveHref(href)?.index ?? null;
        return index ?? Math.max(0, book.sections.findIndex((section) => section.linear !== 'no'));
    }

    /** A fresh EPUB of the open book that has the text of each reflowed section prepared. */
    private async _openEntryBookAsync(): Promise<EpubBook> {
        const book = await this._foliateBookEntryDataSource.openBookAsync();
        // Asked before the book is readied for one file, which changes the
        // layout of every file that names none of its own.
        const reflowedNames = new Set(book.sections
            .filter((_, index) => !this._foliateFixedLayoutDataSource
                .isFixedLayoutSection(book, index))
            .map((section) => section.id));
        book.transformTarget?.addEventListener('data', (event: Event) => {
            const { detail } = event as CustomEvent<EpubEntryDataDetail>;
            if (reflowedNames.has(detail.name)) {
                detail.data = this._prepareSectionTextAsync(detail.data, detail.type);
            }
        });
        return book;
    }

    /** [data], a section's document, as the listener prepares it; as it is when that fails. */
    private async _prepareSectionTextAsync(data: unknown, mediaType: string): Promise<unknown> {
        const text = await data;
        if (typeof text !== 'string' || this._sectionTextListener === null) {
            return text;
        }
        try {
            return await this._sectionTextListener.onSectionTextLoadedAsync(text, mediaType);
        } catch (error: unknown) {
            console.error('[Reader] a section is shown without its text prepared', error);
            return text;
        }
    }

    /**
     * One more EPUB of the open book, readied to show section [index]: laid
     * out as that file asks, in the book's page direction and, when its pages
     * are fixed, grouped in the shape the reader's view has now. Every view
     * opens its own.
     */
    private async _openBookForSectionAsync(index: number): Promise<EpubBook> {
        const book = await this._openEntryBookAsync();
        this._foliateFixedLayoutDataSource.prepareBook(
            book, index, this._fixedLayoutShape, this._decidedRightToLeft,
        );
        return book;
    }

    /**
     * One more EPUB of the open book as a temporary view shows section
     * [index] on its own: a fixed-layout page a page at a time, whatever
     * shape the reader's view has, so only that section is loaded (as the
     * footnote sheet's view does). Not applied to the book itself:
     * `showAlone` reads it through a view of it.
     */
    private async _openAloneBookAsync(index: number): Promise<EpubBook> {
        return this._foliateFixedLayoutDataSource.showAlone(
            await this._openBookForSectionAsync(index),
        );
    }

    /** What the reader's request and the container's width call for now. */
    private _decideFixedLayoutShape(): FoliateFixedLayoutShapeEnum {
        return this._foliateFixedLayoutDataSource.decideShape(
            this._requestedColumnCount,
            this.view.getBoundingClientRect().width,
            this._requestedMaxInlineSize,
        );
    }

    /**
     * Why the open book's latest load of section [sectionIndex] failed; null
     * when it loaded, was refused naming no cause, or no book is open.
     */
    public findChapterLoadFailure(sectionIndex: number): FoliateChapterLoadFailureCauseEnum | null {
        const { book } = this.view;
        const sectionName = book.sections[sectionIndex].id;
        return this._foliateBookEntryDataSource.findChapterLoadFailure(book, sectionName);
    }

    /**
     * Attached to every coordinator slot via `addSlotCreatedListener`: relocate / load
     * listeners that filter on the active view.
     */
    private _onSlotCreated(view: View): void {
        view.addEventListener('relocate', this._onRelocate.bind(this));
        view.addEventListener('load', this._onLoad.bind(this));
        // foliate sends this between a section's first layout and its move to
        // the place it was asked for.
        view.addEventListener('create-overlay', this._onSectionLaidOut.bind(this));
    }

    private _onSectionLaidOut(e: Event): void {
        const { index } = (e as CustomEvent<FoliateOverlayDetail>).detail;
        const view = e.currentTarget as View;
        // Before the listener: a table is measured with its pictures as large as they'll be.
        if (!view.isFixedLayout) {
            this._foliatePictureLimitDataSource.watchPictures(view.renderer);
            this._watchNewFeet(view);
        }
        for (const content of view.renderer.getContents()) {
            if (content.index === index) {
                this._sectionLaidOutListener?.onSectionLaidOut(content.doc);
            }
        }
    }

    /**
     * Has every later layout of [view] count as a landing. foliate sends no
     * `relocate` after one that keeps a page with only a picture on it (gotcha
     * #13), but each replaces the feet, and this hears of it before the paint.
     */
    private _watchNewFeet(view: View): void {
        const footer = view.renderer.shadowRoot?.getElementById('footer');
        if (!footer || this._watchedFooters.has(footer)) {
            return;
        }
        this._watchedFooters.add(footer);
        new MutationObserver(this._tellPageLanded.bind(this, view))
            .observe(footer, { childList: true });
    }

    private _onRelocate(e: Event): void {
        this._tellPageLanded(e.currentTarget as View);
        // Filter: only the active slot's relocate is told on. Prev / next
        // slots fire their own relocates during preload — those would leak
        // the wrong CFI / page count.
        if (e.currentTarget !== this._foliatePreloadDataSource.activeView) return;
        const { detail } = e as CustomEvent<RelocateDetail>;
        const position = this._syncPosition(detail);
        this._landedStart = this.view.renderer.start;
        if (!this.isFixedLayout && this._hasPageArea) {
            this._shownRange = detail.range;
        }
        this._positionListener?.onPositionChanged(position);

        // A re-layout still settling moved the page again: the settle waits
        // for the last move. A relocate alone (a page turn) starts nothing.
        if (this._layoutSettleTimer !== null) {
            this.startLayoutSettleTimer();
        }

        // [gotcha-23] Stale-columnize backstop — force a re-columnize when the
        // active section was laid out for a narrower width than the current
        // container. Runs before the page-changed listener's pass over the new page, so
        // what it draws lands on the corrected geometry. Lives in
        // FoliateStaleColumnizeDataSource (remove with it). A fixed-layout page
        // has no columns to be stale.
        if (!this.isFixedLayout) {
            this._foliateStaleColumnizeDataSource.recolumnizeActiveIfStale(
                this.view, detail.section?.current, this._isVerticalRl,
            );
        }

        this._pageChangedListener?.onPageChanged();
    }

    /** Tells of the page [view], in viewport or not, landed on. */
    private _tellPageLanded(view: View): void {
        for (const { doc } of view.renderer.getContents()) {
            this._pageLandedListener?.onPageLanded(doc);
        }
    }

    /**
     * Jumps to a tapped in-text link's target in place of foliate, whose own
     * `goTo` (view.js `#handleLinks`, run unless the `link` event is
     * defaultPrevented) would land beside a page move on its way (gotcha 30).
     * A link a listener took stays put.
     */
    private _onLink(e: Event): void {
        if (e.defaultPrevented) return;
        e.preventDefault();
        const { href } = (e as CustomEvent<FoliateLinkDetail>).detail;
        this._linkJumpListener?.onLinkJumpStarted();
        // Nobody waits on a tap.
        this.gotoAsync(href, FoliatePageMoveKindEnum.LinkJump).then(
            (hasReached) => this._linkJumpListener?.onLinkJumpEnded(hasReached),
            (err: unknown) => {
                console.error('[Link] jump failed:', err);
                this._linkJumpListener?.onLinkJumpEnded(false);
            },
        );
    }

    private _onLoad(e: Event): void {
        const { doc, index } = (e as CustomEvent<LoadDetail>).detail;
        this._documentSectionIndexes.set(doc, index);
        this._documentViews.set(doc, e.currentTarget as View);
        // A file laid out to decide the page direction loads before the view
        // in viewport has a book: no listener is told of it.
        if (this.view.book === undefined) return;

        // Per-doc handlers attach exactly once. The WeakSet survives
        // doc lifecycle, but discarded slot docs are GC'd along with
        // their iframe.
        if (!this._handledDocs.has(doc)) {
            this._handledDocs.add(doc);
            if (this.isFixedLayoutDocument(doc)) {
                // A fixed-layout page is shown as the book drew it: its `none`
                // is the author's, not the stretch #12 works around. A bare
                // image gets the browser's viewport meta taken out here, inside
                // foliate's own `load`, before foliate reads the page's size
                // from the document (gotcha #43). A page that is one `svg` is
                // put right once its frame is sized, which comes after. foliate
                // puts no stylesheet of ours in the page, so the links' is added
                // here.
                this._foliateFixedLayoutDataSource.removeImageViewport(doc);
                this._foliateFixedLayoutDataSource.watchFullPageSvg(doc);
                this._foliateFixedLayoutDataSource.addStylesheet(doc, bookLinkCss);
            } else {
                this._normalizeSvgAspectRatio(doc);
            }
            this._documentLoadedListener?.onDocumentLoaded(doc);
        }

        // Active-only side effects: state that reflects the current
        // visible doc (currentContentDoc, writing mode) must not run from
        // hidden slots' loads.
        if (e.currentTarget !== this._foliatePreloadDataSource.activeView) return;
        this._currentContentDoc = doc;
        this._detectWritingMode(doc);
        this._activeSectionLoadedListener?.onActiveSectionLoaded(doc, index);

        // After the listener's, so a link it took is already
        // defaultPrevented here. The same function added again is a no-op.
        this.view.addEventListener('link', this._onLinkEvent);
        this.view.renderer.addEventListener('scroll', this._onScrollEvent);

        // Re-point the container observer at the newly active view. This runs
        // on every chapter swap too (the coordinator replays a synthetic
        // `load`), which is exactly why the method disconnects its predecessor.
        this._observeContainer();
        this._watchChapterResize(doc);
    }

    /**
     * Watch the ACTIVE view's `#container` so a real change of its size starts
     * the layout settle timer.
     *
     * Why the container rather than `relocate`: the old check compared
     * `renderer.size`, which is only the PAGINATION axis, so it missed height
     * changes in horizontal writing and width changes in vertical. The
     * container's box changes on both axes. Why not `window.resize` alone
     * (`_onWindowResize`): the container can change while the window does not
     * (spread toggle, writing mode). foliate watches the same element for the same reason
     * (`paginator.js` `#observer.observe(this.#container)`).
     *
     * Ordering: foliate's paginator observer is created during element
     * construction, so it is registered — and therefore called — before ours;
     * its callback runs `render()` synchronously, dispatching `relocate` before
     * returning. By the time we are called the DOM has settled for this resize.
     */
    private _observeContainer(): void {
        this._disconnectContainerObserver();

        const container = this._findContainer();
        if (!container) {
            // Permanent failure, not a transient miss: without the container we
            // can never emit `layoutSettled`, so every post-resize cache reseed
            // is silently dead. Error (not warn) so the host reports it; pass
            // an Error so FlutterLogDataSource takes the branch that carries a stack.
            console.error(new Error('[LayoutSettled] #container unreachable — resize reseeding disabled'));
            return;
        }

        this._containerObserver = new ResizeObserver(this._onContainerResize.bind(this));
        this._containerObserver.observe(container);
    }

    /**
     * The box the pages of the view in viewport are laid out in. A
     * fixed-layout renderer has no `#container`: its pages sit straight in its
     * own box, which `:host` sizes to the whole view.
     */
    private _findContainer(): HTMLElement | null | undefined {
        return this.isFixedLayout
            ? this.view.renderer
            : this.view.renderer.shadowRoot?.getElementById('container');
    }

    /**
     * Drops the current observer. Owned here because
     * `FoliatePreloadDataSource._disposeSlotView` runs only for a discarded slot and
     * holds no reference to it, while `_swapAsync` recycles the outgoing
     * active slot without disposing it — so nothing else would ever release it
     * and one would accumulate per chapter.
     */
    private _disconnectContainerObserver(): void {
        this._containerObserver?.disconnect();
        this._containerObserver = null;
    }

    /**
     * Watches [doc], the chapter now in view, in place of the one watched
     * before, to start the layout settle timer when it changes size after it
     * was laid out with no change of `#container` or setter: web fonts that
     * come in late reflow it while `#container` keeps its size, so the
     * container observer never sees it. foliate counts its pages from the
     * same box (`paginator.js` observes `doc.body` and re-expands on its
     * changes). Disconnecting the old observer also drops a report it had
     * queued, so a chapter no longer in view reports nothing.
     *
     * The first report for a chapter only records its size: foliate sends
     * `load` before it lays the chapter out (the frame is still
     * `display: none`), and the observer's first report comes after that
     * layout, so laying a chapter out after its load is never taken for a
     * change.
     */
    private _watchChapterResize(doc: Document): void {
        this._chapterObserver?.disconnect();
        this._chapterObserver = null;
        this._chapterBox = null;
        // A fixed-layout page of an SVG has no `body`: the page draws at a
        // fixed size, and there is no reflow to tell.
        if (doc.body === null) {
            return;
        }
        this._chapterObserver = new ResizeObserver(this._onChapterResize.bind(this));
        this._chapterObserver.observe(doc.body);
    }

    private _onChapterResize(entries: ResizeObserverEntry[]): void {
        const box = entries[entries.length - 1].contentRect;
        const recorded = this._chapterBox;
        this._chapterBox = box;
        if (recorded !== null && (recorded.width !== box.width || recorded.height !== box.height)) {
            this.startLayoutSettleTimer();
        }
    }

    private _onContainerResize(entries: ResizeObserverEntry[]): void {
        const { width, height } = entries[entries.length - 1].contentRect;
        const previous = this._containerSize;
        this._containerSize = new FoliateContainerSizeEntity(width, height);
        if (width > 0 && height > 0) {
            this._pageAreaSignal?.resolve();
            this._pageAreaSignal = null;
        }
        // The first report is told too: a window that changed size before the
        // channel was connected told nobody.
        if (previous?.width !== width || previous.height !== height) {
            this.startLayoutSettleTimer();
        }
        this._requestFixedLayoutReshape();
    }

    public relayoutDocument(doc: Document): void {
        this._documentViews.get(doc)!.renderer.render();
    }

    /**
     * Starts the window a re-layout settles in, or restarts it while one runs:
     * a slider or divider drag re-lays out every frame, and the listener is
     * told once, after the last. A preloaded page still being laid out is called
     * off: the page in view must not stay covered while it changes.
     *
     * The window's size is read here, not when the timer ends: a new size is
     * readable before its `resize` event, so the end could tell a size the
     * page isn't laid out for yet.
     */
    public startLayoutSettleTimer(): void {
        this.stopPreloadedPageWait();
        clearTimeout(this._layoutSettleTimer ?? undefined);
        this._layoutSettleTimer = setTimeout(
            this._onLayoutSettleTimerEnded.bind(
                this, new FoliateViewportSizeEntity(window.innerWidth, window.innerHeight),
            ),
            FoliateReaderRepositoryImpl._layoutSettleDelayMs,
        );
    }

    /**
     * A turn back into the section before anchors foliate at the section's end,
     * and every re-layout returns to the anchor: a larger font would take the
     * reader to the new last page. Only the first call after a turn back moves
     * the anchor. Moving it at each step of a drag would take it to the start
     * of the page each time, further and further back.
     *
     * A last page with no text (a picture, a blank page) keeps the end as its
     * anchor: its range has no client rects, so foliate couldn't return to it
     * (gotcha #13).
     */
    public anchorToTextInView(): void {
        const range = this.view.lastLocation?.range;
        if (this._endAnchoredSectionIndex === null || !range?.getClientRects().length) {
            return;
        }
        this._endAnchoredSectionIndex = null;
        this.view.renderer.scrollToAnchor(range).catch((err: unknown) => {
            console.warn('[TextInView] scrollToAnchor failed', err);
        });
    }

    private _onLayoutSettleTimerEnded(viewportSize: FoliateViewportSizeEntity): void {
        this._layoutSettleTimer = null;
        // Nobody waits on a settle; only a programming error rejects, and it
        // is reported through the console as a failed link jump is.
        this._notifyLayoutSettledAsync(viewportSize).catch((err: unknown) => {
            console.error('[LayoutSettled] settle failed:', err);
        });
    }

    public get isLayoutSettling(): boolean {
        return this._layoutSettleTimer !== null;
    }

    /** Tells the layout-settled listener a re-layout settled. */
    private async _notifyLayoutSettledAsync(
        viewportSize: FoliateViewportSizeEntity,
    ): Promise<void> {
        await this._layoutSettledListener?.onLayoutSettledAsync(viewportSize);
    }

    /**
     * Restores true aspect ratio for full-page EPUB images that wrap the
     * raster in an <svg>/<image> declaring `preserveAspectRatio="none"`.
     *
     * foliate's `setImageSize` (paginator.js) guards against distortion with
     * `object-fit: contain`, but object-fit is INERT on an inline <svg> —
     * its scaling is governed solely by viewBox + preserveAspectRatio. `none`
     * forces a non-uniform stretch to fill the paginator's forced box, so the
     * picture renders squashed (Gotcha #12). Resetting to the ratio-preserving
     * default neutralizes the authoring defect the way other readers do.
     */
    private _normalizeSvgAspectRatio(doc: Document): void {
        const collections: HTMLCollectionOf<Element>[] = [
            doc.getElementsByTagName('svg'),
            doc.getElementsByTagName('image'),
        ];
        for (const els of collections) {
            for (let i = 0; i < els.length; i++) {
                const el: Element = els[i];
                const par: string | null = el.getAttribute('preserveAspectRatio');
                if (par !== null && par.trim() === 'none') {
                    el.setAttribute('preserveAspectRatio', 'xMidYMid meet');
                }
            }
        }
    }

    /**
     * Realigns a restored start-of-book page to the exact column boundary
     * (Gotcha #13). A cover / title CFI such as `epubcfi(/6/2!/4/2,,/2)`
     * resolves to an empty-start range with NO client rects, so foliate's
     * `scrollToAnchor(range)` returns early without scrolling — the restore
     * never positions, and worse, every later resize re-runs that same
     * rect-less anchor and also no-ops. An early WebView width-settle then
     * leaves the page-1 scroll computed at the OLD width, ~one column-gap
     * short of the boundary; foliate's floor()-based `page` getter tolerates
     * the gap, so the cover renders shifted off-center and never
     * self-corrects. Re-anchoring at the section start to the numeric
     * fraction `0` snaps to the boundary now AND replaces the rect-less
     * anchor with one foliate can resolve on resize, so it stays aligned.
     * Runs only on `atStart`: a mid-book restore (whose CFI has real rects) is
     * already positioned correctly and is left untouched.
     */
    private async _realignStartPageAfterRestoreAsync(): Promise<void> {
        // Horizontal-only: the fraction-0 re-anchor (Gotcha #13) was built and
        // verified against a horizontal cover. In vertical-rl, scrollToAnchor(0)
        // lands the section's leading edge in the wrong axis/direction and leaves
        // the paginator unable to advance — forward page turns fail. The vertical
        // first page does not exhibit the cover-off-center symptom, so skip it.
        // A fixed-layout page is not a column of a scrolled section.
        if (this.isFixedLayout || !this.view.renderer.atStart || this._isVerticalRl) {
            return;
        }
        // Defensive: a throw here (e.g. renderer torn down by a fast
        // back-navigation mid-open) must not propagate out of the open path and
        // suppress `loadDone` — that would leave Flutter's reader stuck.
        // Mirrors gotoAsync's fully-guarded posture.
        try {
            await this.view.renderer.scrollToAnchor(0);
        } catch (e: unknown) {
            console.warn('[StartPageRealign] scrollToAnchor failed', e);
        }
    }

    /**
     * Locks the paginator container's scroll position while the user
     * is dragging a text selection handle.
     *
     * WebKit's AutoscrollController scrolls any overflow:hidden element
     * to follow a selection drag. The paginator's #container (inside a
     * shadow DOM) is the scroll target. We detect selection-induced
     * scrolls by checking for an active Range selection and reset the
     * container to its pre-drag position.
     *
     * Called after the view is opened, and again whenever a view opened
     * afresh takes the place of the one in viewport (the container persists
     * across chapter loads within a view). A fixed-layout view has no
     * container, so no lock.
     */
    private _scrollLockContainer: HTMLElement | null = null;
    private _lockedLeft: number = 0;
    private _lockedTop: number = 0;
    private readonly _onLockRelocate: EventListener = this._onScrollLockRelocate.bind(this);
    private readonly _onLockScroll: EventListener = this._onScrollLockScroll.bind(this);

    private _attachSelectionScrollLock(): void {
        this._scrollLockContainer?.removeEventListener('scroll', this._onLockScroll);
        this._scrollLockContainer = null;
        const renderer = this.view.renderer as HTMLElement;
        const container = renderer.shadowRoot?.getElementById('container');
        if (!container) {
            return;
        }
        this._scrollLockContainer = container;
        this._lockedLeft = container.scrollLeft;
        this._lockedTop = container.scrollTop;

        // The same function added again to a view is a no-op.
        this.view.addEventListener('relocate', this._onLockRelocate);
        container.addEventListener('scroll', this._onLockScroll, { passive: true });
    }

    private _onScrollLockRelocate(): void {
        if (!this._scrollLockContainer) {
            return;
        }
        this._lockedLeft = this._scrollLockContainer.scrollLeft;
        this._lockedTop = this._scrollLockContainer.scrollTop;
    }

    private _onScrollLockScroll(): void {
        if (this._scrollLockContainer && this._isTextSelected) {
            this._scrollLockContainer.scrollLeft = this._lockedLeft;
            this._scrollLockContainer.scrollTop = this._lockedTop;
        }
    }

    private get _isTextSelected(): boolean {
        return this._currentContentDoc?.getSelection()?.type === 'Range';
    }

    /**
     * Whether the browser itself scrolled to another page (gotcha #57): the
     * paginator stands elsewhere than where foliate, which reports each landing
     * before the scroll event comes, last landed. The blank page 0 is none the
     * browser scrolls to: the paginator falls back to it when its container
     * loses its size, or its section goes to make room for another. A
     * container with no size shows no page, whatever its offset says, and a
     * fixed-layout file has none.
     */
    private get _hasBrowserScrolled(): boolean {
        const { page, start } = this.view.renderer;
        return this._hasPageArea && page >= 1 && start !== this._landedStart;
    }

    /**
     * Has the page follow a scroll of the browser's own. One under a selection
     * is the scroll lock's to undo.
     */
    private _onScroll(): void {
        if (this._isFollowingScroll
            || !this._hasBrowserScrolled
            || this._isTextSelected) {
            return;
        }
        this._isFollowingScroll = true;
        this._movePageAsync(FoliatePageMoveKindEnum.FollowScroll, null).catch((err: unknown) => {
            console.error('[FollowScroll] failed:', err);
        });
    }

    /**
     * Lands on the page the browser scrolled to. Called under the page-move
     * lock.
     */
    private async _followScrollAsync(): Promise<void> {
        this._isFollowingScroll = false;
        // A move that ran first may have landed the page already.
        if (!this._hasBrowserScrolled) {
            return;
        }
        const { renderer } = this.view;
        const textPages = Math.max(renderer.pages - 2, 1);
        // It centers what it scrolled to, so that is on the page most in view.
        const page = Math.min(renderer.page, textPages);
        // As a selection's move, which leaves the caret alone for a fraction.
        await renderer.scrollToAnchor((page - 1) / Math.max(textPages - 1, 1), true);
        // The text in view, not the fraction, is what a re-layout returns to.
        renderer.snap(0, 0);
    }

    /**
     * Returns the number of columns actually rendered by the paginator.
     *
     * The paginator CSS computes:
     *   divisor = min(--_max-column-count-spread, ceil(containerWidth / --_max-inline-size))
     *
     * When the container is too narrow for 2 columns (< 720 px), foliate-js
     * naturally falls back to 1 column even if spread mode is requested.
     * This value is used in `setState` so Flutter can use the real column
     * count instead of trusting the requested spread mode.
     */
    public getActualColumnCount(): number {
        // A fixed-layout book has pages, not columns: the pages its spread lays out.
        if (this.isFixedLayout) {
            return this._fixedLayoutColumnCount;
        }
        const renderer = this.view.renderer as HTMLElement;
        const { shadowRoot } = renderer;
        if (!shadowRoot) {
            return SINGLE_COLUMN_COUNT;
        }
        const top = shadowRoot.getElementById('top');
        if (!top) {
            return SINGLE_COLUMN_COUNT;
        }
        const style = getComputedStyle(top);
        const maxInlineSize = parseFloat(style.getPropertyValue('--_max-inline-size'));
        const maxColumnCountSpread = parseInt(style.getPropertyValue('--_max-column-count-spread'), 10);
        const container = shadowRoot.getElementById('container');
        if (!container || !maxInlineSize || !maxColumnCountSpread) {
            return SINGLE_COLUMN_COUNT;
        }
        const containerWidth = container.getBoundingClientRect().width;
        const divisor = Math.min(maxColumnCountSpread, Math.ceil(containerWidth / maxInlineSize));
        return divisor >= SPREAD_COLUMN_COUNT ? SPREAD_COLUMN_COUNT : SINGLE_COLUMN_COUNT;
    }

    /**
     * Returns whether the current container is wide enough to fit 2 columns,
     * independently of the current `max-column-count` setting.
     *
     * Unlike `getActualColumnCount()`, this getter does NOT read
     * `--_max-column-count-spread`, which is controlled by `setMaxColumnCount`.
     * It answers the capability question: "could the container fit a spread
     * if asked?" — not "what is currently rendering?".
     *
     * Flutter uses this bit to enable or disable the host's always-spread option:
     * if `canSpread` is `false`, the option is disabled regardless of user
     * preference.
     *
     * Returns `null` when the shadow DOM is not yet ready (before first
     * navigation). `null` is distinct from `false` — it means "not yet known"
     * rather than "known: container is too narrow". Flutter should treat
     * `null` conservatively (enable the segment), because the first real
     * `setState` after layout will report the correct value.
     */
    public get canRenderSpread(): boolean | null {
        // A fixed-layout book pairs its pages by the same test as columns:
        // the container is wider than one column's limit.
        if (this.isFixedLayout) {
            return this._foliateFixedLayoutDataSource.hasRoomForSpread(
                this.view.getBoundingClientRect().width,
                this._requestedMaxInlineSize,
            );
        }
        const renderer = this.view.renderer as HTMLElement;
        const { shadowRoot } = renderer;
        if (!shadowRoot) {
            console.warn('[CanRenderSpread] shadow DOM not ready');
            return null;
        }
        const top = shadowRoot.getElementById('top');
        if (!top) {
            console.warn('[CanRenderSpread] #top not found');
            return null;
        }
        const style = getComputedStyle(top);
        const maxInlineSize = parseFloat(style.getPropertyValue('--_max-inline-size'));
        const container = shadowRoot.getElementById('container');
        if (!container || !maxInlineSize) {
            console.warn('[CanRenderSpread] container or --_max-inline-size not ready');
            return null;
        }
        // A file our foliate fork caps at one page (`page-spread-center`,
        // `rendition:spread-none`) shrinks the container to one column: the
        // room there is measured, the paginator keeps it, with no cap.
        const isCapped = top.style.getPropertyValue('--_max-column-count-spread') !== '';
        const containerWidth = isCapped
            ? this.view.renderer.uncappedSize ?? container.getBoundingClientRect().width
            : container.getBoundingClientRect().width;
        return Math.ceil(containerWidth / maxInlineSize) >= SPREAD_COLUMN_COUNT;
    }

    /**
     * Where a fixed-layout book is. It has no text to lay out into pages, so a
     * page is the spread in view and a chapter the run of spreads the table of
     * contents marks, in the fields a reflowed book's pages fill: the page of
     * the chapter, how many it holds and how far into the book the page ends
     * (foliate reports where the spread's section starts, in bytes, which is
     * no place in a run of pictures). Every page lands on another spread, so
     * both neighbours are kept preloaded from where it lands.
     */
    private _syncFixedLayoutPosition(detail: RelocateDetail): FoliatePositionEntity {
        // A book that mixes in reflowed files measures how far in the reader
        // is by size, as its text pages do (foliate's own fraction).
        const place = this._foliateFixedLayoutDataSource.findPlace(
            this.view.book,
            // The section on the side the spread was entered on: its first page.
            detail.section?.current ?? -1,
            this._fixedLayoutChapterStarts,
            this._isMixedLayoutBook ? detail.fraction : null,
        );
        if (place === null) {
            return new FoliatePositionEntity(detail, 1, 1, false, false, []);
        }
        this._fixedLayoutSectionIndex = place.sectionIndex;
        this._chapterCurrentPage = place.chapterCurrentPage;
        this._chapterTotalPage = place.chapterTotalPage;
        this._fixedLayoutColumnCount = place.columnCount;
        this._isAtEnd = place.isAtEnd;
        this._foliatePreloadDataSource.notifyActiveSectionChanged(place.sectionIndex);
        this._foliatePreloadDataSource
            .startPreloadPrevAsync(place.sectionIndex)
            .catch((e) => {
                console.warn('[Preload] spread prev trigger failed', e);
            });
        this._foliatePreloadDataSource
            .startPreloadNextAsync(place.sectionIndex)
            .catch((e) => {
                console.warn('[Preload] spread next trigger failed', e);
            });
        return new FoliatePositionEntity(
            { ...detail, fraction: place.bookFraction },
            place.chapterCurrentPage,
            place.chapterTotalPage,
            place.isAtStart,
            place.isAtEnd,
            place.pageSectionIndexes.map((index) => this.view.getCFI(index)),
        );
    }

    private _syncPosition(detail: RelocateDetail): FoliatePositionEntity {
        this._currentCfi = detail.cfi;
        if (this.isFixedLayout) {
            return this._syncFixedLayoutPosition(detail);
        }

        // Derive page info from the paginator. The relocate event fires
        // after layout, so page/pages are consistent at this point.
        const { renderer } = this.view;
        const { pages } = renderer;
        // Paginator includes 2 virtual pages (header/footer).
        const textPages = Math.max(pages - 2, 1);
        const { page } = renderer;
        this._chapterTotalPage = textPages;
        this._chapterCurrentPage = Math.min(Math.max(page, 1), textPages);

        // Determine start/end of book.
        let isAtStart = false;
        const { section } = detail;
        if (section) {
            const isFirstSection = section.current === 0;
            const isLastSection = section.current === section.total - 1;
            isAtStart = isFirstSection && this._chapterCurrentPage <= 1;
            this._isAtEnd = isLastSection && detail.fraction >= 1;

            // Discard any preload slot whose section is no longer
            // adjacent to the active section — covers TOC jumps and
            // any cross-section navigation that bypassed the swap path.
            this._foliatePreloadDataSource.notifyActiveSectionChanged(section.current);

            // Trigger preload of adjacent sections when the reader is
            // within 5 pages of either edge of the current section.
            // The startPreload methods are idempotent — they early-return
            // if the slot is already past IDLE — so it's safe to call on
            // every relocate.
            const triggerWindow = 5;
            if (this._chapterCurrentPage <= triggerWindow) {
                this._foliatePreloadDataSource
                    .startPreloadPrevAsync(section.current)
                    .catch((e) => {
                        console.warn(
                            '[Preload] window-edge prev trigger failed', e,
                        );
                    });
            }
            if (this._chapterCurrentPage >= this._chapterTotalPage - triggerWindow) {
                this._foliatePreloadDataSource
                    .startPreloadNextAsync(section.current)
                    .catch((e) => {
                        console.warn(
                            '[Preload] window-edge next trigger failed', e,
                        );
                    });
            }
        }

        return new FoliatePositionEntity(
            detail,
            this._chapterCurrentPage,
            this._chapterTotalPage,
            isAtStart,
            this._isAtEnd,
            [],
        );
    }

    /**
     * Tells the listener a navigation is over, with the page then in view.
     * The page itself can't tell when that is drawn: an animation frame runs
     * before the drawing, and the WebView hands its frames on to the screen on
     * a clock of its own. The host asks the WebView instead, once it hears of
     * the landing.
     */
    private _notifyNavigationLanded(): void {
        this._navigationLandedListener?.onNavigationLanded(this._currentCfi);
    }

    /**
     * Turns one page the way [turn] says. Called under the page-move lock.
     *
     * Within a section, foliate's own turn does it. At the section's edge, the
     * section it goes to is taken over from its preload slot, landing where
     * foliate's turn lands: the first page going forward, the last going back
     * (`paginator.#turnPage`). Every turn of a fixed-layout file lands on
     * another spread, so is at the edge. Where no slot holds that section
     * READY, a book that mixes the two layouts turns from or onto a
     * fixed-layout file through `_goToTargetAsync` (foliate's own turn stops at
     * such a file, and `FixedLayout` skips the reflowed files between its
     * spreads); any other turn goes through foliate's, which lays the section
     * out again.
     */
    private async _turnPageAsync(
        turn: FoliatePageMoveKindEnum.TurnForward | FoliatePageMoveKindEnum.TurnBackward,
    ): Promise<void> {
        const isForward = turn === FoliatePageMoveKindEnum.TurnForward;
        if (!this.isFixedLayout) {
            await this._layOutForContainerAsync();
            const isAtEdge = isForward
                ? this._chapterCurrentPage >= this._chapterTotalPage
                : this._chapterCurrentPage <= 1;
            if (!isAtEdge) {
                await this._turnInViewAsync(turn);
                return;
            }
        }
        const target = this._foliatePreloadDataSource.findAdjacentSectionIndex(isForward ? 1 : -1);
        const anchor = isForward ? 0 : 1;
        const hasSwapped = await this._foliatePreloadDataSource.swapToSectionAsync(target, anchor);
        if (!this.isFixedLayout) {
            console.log('[Preload]', {
                event: hasSwapped ? 'HIT' : 'MISS',
                direction: isForward ? 'forward' : 'backward',
            });
        }
        if (hasSwapped) {
            return;
        }
        if (target !== null && this._isMixedLayoutBook
            && (this.isFixedLayout || this.isFixedLayoutSection(target))) {
            await this._goToTargetAsync({ index: target, anchor });
            return;
        }
        await this._turnInViewAsync(turn);
    }

    /** Whether the container has room for a page; true when there is no container to ask. */
    private get _hasPageArea(): boolean {
        const box = this._findContainer()?.getBoundingClientRect();
        return box === undefined || (box.width > 0 && box.height > 0);
    }

    /**
     * Waits until the container has room for a page. A rotation can leave it
     * none for a while, and a turn taken then loses the reader's place: no
     * text is in view, so foliate anchors to the section's start (gotcha #54).
     */
    private async _waitForPageAreaAsync(): Promise<void> {
        if (this._hasPageArea) {
            return;
        }
        this._pageAreaSignal = new SharedSignalEntity();
        const { promise } = this._pageAreaSignal;
        // The observer stays silent when the container is back at the size it
        // last reported; a new one reports any size but 0 by 0.
        this._observeContainer();
        await promise;
    }

    /**
     * Has the section in view laid out for the size its container has now, on
     * the page the reader is on; waits first while the container has no room.
     * foliate can't return to a page with only a picture (gotcha #13: its
     * range has no client rects), so the element that range starts in stands
     * in for it.
     */
    private async _layOutForContainerAsync(): Promise<void> {
        const { renderer } = this.view;
        const range = this._shownRange;
        const hasWaited = !this._hasPageArea;
        await this._waitForPageAreaAsync();
        const hasLaidOut = this._foliateStaleColumnizeDataSource.recolumnizeIfResized(renderer);
        if (hasWaited && !hasLaidOut) {
            // foliate's own observer ran first. Its one layout counts the pages
            // of the size before (`recolumnizeIfResized`).
            renderer.render();
        }
        if ((!hasWaited && !hasLaidOut) || range?.getClientRects().length !== 0) {
            return;
        }
        const { startContainer } = range;
        // Another section may have come into view with no room to report it.
        const [active] = renderer.getContents();
        if (active.doc === startContainer.ownerDocument
            && startContainer.nodeType === Node.ELEMENT_NODE) {
            await renderer.scrollToAnchor(startContainer);
        }
    }

    /** Foliate's own turn of the view in viewport, the way [turn] says. */
    private async _turnInViewAsync(
        turn: FoliatePageMoveKindEnum.TurnForward | FoliatePageMoveKindEnum.TurnBackward,
    ): Promise<void> {
        if (turn === FoliatePageMoveKindEnum.TurnForward) {
            await this.view.next();
        } else {
            await this.view.prev();
        }
    }

    /**
     * Whether the host should take left to mean the next page. No turn reads
     * it. It is the direction decided at open for a book that mixes the two
     * layouts; else, for a fixed-layout book, its declared direction, and for
     * a reflowed one also vertical-rl text in the file in view.
     */
    public get isRightToLeft(): boolean {
        if (this._decidedRightToLeft !== null) {
            return this._decidedRightToLeft;
        }
        // A fixed-layout page never sets vertical-rl (`_detectWritingMode`).
        return this.view.book?.dir === RIGHT_TO_LEFT || this._isVerticalRl;
    }

    /** Turns to the previous page in reading order, whichever side of the screen it is on. */
    async turnPageBackwardAsync(): Promise<void> {
        await this._movePageAsync(FoliatePageMoveKindEnum.TurnBackward, null);
    }

    /** Turns to the next page in reading order, whichever side of the screen it is on. */
    async turnPageForwardAsync(): Promise<void> {
        await this._movePageAsync(FoliatePageMoveKindEnum.TurnForward, null);
    }

    /**
     * Section [target.index] at [target.anchor], taken over from a slot that
     * holds it READY, else reached with the paginator's `goTo`, or in a view
     * opened afresh. Resolves whether the reader landed there. Called under
     * the page-move lock.
     */
    private async _goToTargetAsync(target: FoliateNavigationTarget): Promise<boolean> {
        const anchor = target.anchor ?? null;
        if (await this._foliatePreloadDataSource.swapToSectionAsync(target.index, anchor)) {
            return true;
        }
        if (this._isInOtherLayout(target)) {
            return this._reopenViewAsync(target);
        }
        await this.view.renderer.goTo(target);
        return true;
    }

    /**
     * Whether [target] is in a file the view in viewport can't lay out:
     * foliate shows one layout per view. Every move to a place asks this
     * before it moves the view, and goes through {@link _reopenViewAsync}
     * when it is.
     */
    private _isInOtherLayout(target: FoliateNavigationTarget): boolean {
        return this._isMixedLayoutBook
            && this.isFixedLayoutSection(target.index) !== this.isFixedLayout;
    }

    /**
     * Puts a view opened afresh at [target] in place of the one in viewport.
     * Resolves whether the reader landed there. Called under the page-move
     * lock.
     */
    private async _reopenViewAsync(target: FoliateNavigationTarget): Promise<boolean> {
        const isReopened = await this._foliatePreloadDataSource
            .reopenAtAsync(target.index, target.anchor ?? null, true);
        // The view in viewport may be a new one: the lock follows it.
        this._attachSelectionScrollLock();
        return isReopened;
    }

    /**
     * Whether the file foliate finds [destination] in, at [target], holds the
     * place it names: the element of an href's `#id`, or the text a CFI
     * points at. The file is only parsed, not laid out, which would take many
     * times longer: a place the book's CSS hides counts as there, and so does
     * one that parsing can't tell about.
     */
    private async _isPlaceInFileAsync(
        destination: string,
        { index, anchor }: FoliateNavigationTarget,
    ): Promise<boolean> {
        if (!PLACE_IN_FILE.test(destination) || typeof anchor !== 'function') {
            return true;
        }
        const doc = await this._parseWholeSectionAsync(index);
        if (doc === null) {
            return true;
        }
        try {
            return (anchor(doc) ?? null) !== null;
        } catch (err) {
            // foliate throws for a CFI whose nodes or offset aren't there.
            console.warn('[Goto] the place can\'t be found:', err);
            return false;
        }
    }

    /**
     * Section [index]'s document as the view would show it, or null when
     * parsing doesn't give that: the file can't be read, or isn't markup; the
     * server refused it, which parses as a blank page; or it isn't valid
     * XHTML, which foliate lays out as HTML but parses only up to the error.
     */
    private async _parseWholeSectionAsync(index: number): Promise<Document | null> {
        const section = this.view.book.sections[index];
        if (section.createDocument === undefined) {
            return null;
        }
        const doc = await section.createDocument().catch(() => null);
        if (doc === null) {
            return null;
        }
        const isWhole = (doc.body === null || doc.body.hasChildNodes())
            && doc.querySelector('parsererror') === null;
        return isWhole ? doc : null;
    }

    /**
     * Moves the view to [destination], which foliate finds at [target].
     * Resolves whether the reader landed there.
     */
    private async _goToResolvedPlaceAsync(
        target: FoliateNavigationTarget,
        destination: string | number,
    ): Promise<boolean> {
        if (this._isInOtherLayout(target)) {
            return this._reopenViewAsync(target);
        }
        // A section taking another's place opens where the anchor of the last
        // move points, and foliate leaves it there when it can't scroll to
        // [destination] (gotcha 13). Going to its start first makes that page 1.
        const shownIndex = this.findShownSectionIndex();
        if (!this.isFixedLayout && shownIndex !== null && shownIndex !== target.index) {
            await this.view.renderer.goTo({ index: target.index });
        }
        await this.view.goTo(destination);
        return true;
    }

    /** Moves the view to [fraction] of the book. Resolves whether the reader landed there. */
    private async _goToFractionAsync(fraction: number): Promise<boolean> {
        const target = this._foliateFixedLayoutDataSource
            .findFractionTarget(this.view.book, fraction);
        if (this._isInOtherLayout(target)) {
            return this._reopenViewAsync(target);
        }
        await this.view.goToFraction(fraction);
        return true;
    }

    /**
     * Moves the view to where the book's text starts. The view was opened for
     * that file, but a move to a place that failed only after its file was
     * shown may have left one of the other layout in viewport.
     */
    private async _goToTextStartAsync(): Promise<void> {
        const target = { index: this._findTextStartIndex(this.view.book) };
        if (this._isInOtherLayout(target)) {
            await this._reopenViewAsync(target);
        } else {
            await this.view.init({ showTextStart: true });
        }
    }

    /**
     * Moves the page the way [kind] says, once every move asked for before it
     * has landed: turns it, follows the browser's scroll, or goes to
     * [destination], which is null for the first two. All but a jump and the
     * opening count as {@link isPageMoving} from when they are asked for until
     * they land. Resolves to whether [destination] could be reached, and to
     * true where there is none.
     *
     * The listener is told here, and nowhere else, once the move is over. A
     * failed one is told too, or a host holding something back for the landing
     * would wait for ever, unless a book was opening: its failure is told as
     * the book's.
     */
    private async _movePageAsync(
        kind: FoliatePageMoveKindEnum,
        destination: FoliateGoToTargetEntity | string | null,
    ): Promise<boolean> {
        const isOpening = kind === FoliatePageMoveKindEnum.Opening;
        const isPending = kind === FoliatePageMoveKindEnum.FollowVoice
            || kind === FoliatePageMoveKindEnum.FollowScroll
            || this._isTurn(kind);
        if (isPending) {
            this._pendingTurnCount++;
        }
        this.stopPreloadedPageWait();
        await this._pageMoveMutex.lockAsync();
        let isTold = !isOpening;
        try {
            let hasReached = true;
            this._endAnchoredSectionIndex = null;
            if (this._isTurn(kind)) {
                const leftIndex = this.findShownSectionIndex();
                await this._turnPageAsync(kind);
                const shownIndex = this.findShownSectionIndex();
                if (kind === FoliatePageMoveKindEnum.TurnBackward && shownIndex !== leftIndex) {
                    this._endAnchoredSectionIndex = shownIndex;
                }
            } else if (kind === FoliatePageMoveKindEnum.FollowScroll) {
                await this._followScrollAsync();
            } else {
                hasReached = await this._reachDestinationAsync(kind, destination);
                if (hasReached && !this._hasPageArea) {
                    // The page shown before the jump is no place to return to.
                    this._shownRange = null;
                }
            }
            isTold = true;
            return hasReached;
        } finally {
            if (isPending) {
                this._pendingTurnCount--;
            }
            this._pageMoveMutex.release();
            // In the same step as the release: the next move cannot have
            // changed the CFI yet.
            if (isTold) {
                this._notifyNavigationLanded();
            }
        }
    }

    async showPreloadedPageAsync(pageOffset: number): Promise<FoliatePreloadedPageEntity | null> {
        const waitEnd = new SharedSignalEntity();
        this._preloadedPageWaitEnd = waitEnd;
        // Outside the lock: laying a section out takes far longer than a page
        // turn may wait.
        await Promise.race([
            this._foliatePreloadDataSource.waitForPreloadedPageSlotAsync(pageOffset),
            waitEnd.promise,
        ]);
        if (this._preloadedPageWaitEnd !== waitEnd || this._pageMoveMutex.isLocked) {
            return null;
        }
        this._preloadedPageWaitEnd = null;
        const latestResize = this._latestWindowResize;
        await this._pageMoveMutex.lockAsync();
        try {
            await this._foliatePreloadDataSource.raisePreloadedPageAsync(pageOffset);
        } finally {
            if (this._foliatePreloadDataSource.raisedView === null) {
                this._pageMoveMutex.release();
            }
        }
        if (this._latestWindowResize !== latestResize) {
            await this.hidePreloadedPageAsync();
        }
        const view = this._foliatePreloadDataSource.raisedView;
        return view === null ? null : this._buildPreloadedPage(view);
    }

    async hidePreloadedPageAsync(): Promise<void> {
        this.stopPreloadedPageWait();
        if (this._foliatePreloadDataSource.raisedView === null) {
            return;
        }
        const hidden = this._foliatePreloadDataSource.hidePreloadedPageAsync();
        // The page is put away by now. Page moves don't wait for the frames
        // after it: none comes while the app is in the background, where a
        // voice still turns the pages.
        this._pageMoveMutex.release();
        await hidden;
    }

    /**
     * Puts a raised page away and starts the layout settle timer, for every
     * new window size. `#container` won't do for either: its width is capped,
     * so a wide window can change size without it.
     *
     * The host's cover over a raised page has the old size, and the host drops
     * it at once when the size changes, so the page can't wait for the host to
     * put it away. The event comes before the browser paints, so the raised
     * page is never drawn at the new size.
     *
     * The timer's listener is told the size the page is laid out for, and the
     * host waits for the size it has.
     */
    private _onWindowResize(event: Event): void {
        this._latestWindowResize = event;
        this.hidePreloadedPageAsync().catch((err: unknown) => {
            console.error('[PagePreload] putting it away failed:', err);
        });
        this.startLayoutSettleTimer();
    }

    stopPreloadedPageWait(): void {
        this._preloadedPageWaitEnd?.resolve();
        this._preloadedPageWaitEnd = null;
    }

    /**
     * What is told of the page [view], raised, stands on, as it will be told
     * once the reader has turned there: a pair of fixed-layout pages by its
     * first one (gotcha #43). foliate lists the left one first, which is the
     * second in a book read right to left.
     */
    private _buildPreloadedPage(view: View): FoliatePreloadedPageEntity {
        const index = Math.min(...view.renderer.getContents().map((content) => content.index));
        const place = view.isFixedLayout
            ? this._foliateFixedLayoutDataSource.findPlace(
                view.book, index, this._fixedLayoutChapterStarts, null,
            )
            : null;
        return new FoliatePreloadedPageEntity(
            view,
            view.getCFI(index),
            place?.chapterCurrentPage ?? view.renderer.page,
        );
    }

    async readNearbyPagesAsync(): Promise<FoliateNearbyPageEntity[]> {
        // Between two moves the page in view and its neighbours go together.
        await this._pageMoveMutex.lockAsync();
        try {
            return this._listNearbyPages();
        } finally {
            this._pageMoveMutex.release();
        }
    }

    private _listNearbyPages(): FoliateNearbyPageEntity[] {
        const { view } = this;
        if (!this._hasContents(view) || !this._hasPageArea) {
            return [];
        }
        const page = this._readShownPage(view);
        const pageCount = this._countPages(view);
        // The blank pages around a section are no place the reader is left on.
        if (page < 1 || page > pageCount) {
            return [];
        }
        const shownPage = this._buildNearbyPage(view, 0, page);
        const pageBefore = page > 1
            ? this._buildNearbyPage(view, -1, page - 1)
            : this._findPageInNeighbour(-1);
        const pageAfter = page < pageCount
            ? this._buildNearbyPage(view, 1, page + 1)
            : this._findPageInNeighbour(1);
        return [pageBefore, shownPage, pageAfter].filter((nearbyPage) => nearbyPage !== null);
    }

    /**
     * The page of its section [view] stands on. An empty section has only the
     * paginator's two blank pages: a turn back into it lands on the one before
     * the text, a turn forward on the one after, and either is its one page.
     */
    private _readShownPage(view: View): number {
        return view.isFixedLayout || view.renderer.pages <= 2 ? 1 : view.renderer.page;
    }

    /** The page a turn lands on past the section's edge; null while none is laid out there. */
    private _findPageInNeighbour(offset: 1 | -1): FoliateNearbyPageEntity | null {
        const view = this._foliatePreloadDataSource.findNeighbourView(offset);
        if (view === null || !this._hasContents(view)) {
            return null;
        }
        return this._buildNearbyPage(view, offset, offset === 1 ? 1 : this._countPages(view));
    }

    private _hasContents(view: View): boolean {
        return Boolean(view.renderer?.getContents().length);
    }

    private _countPages(view: View): number {
        // The paginator counts an empty page before the text and one after it.
        return view.isFixedLayout ? 1 : Math.max(view.renderer.pages - 2, 1);
    }

    private _buildNearbyPage(view: View, offset: number, page: number): FoliateNearbyPageEntity {
        const contents = [...view.renderer.getContents()].sort((a, b) => a.index - b.index);
        return new FoliateNearbyPageEntity(
            offset,
            contents[0].index,
            page,
            contents.map(({ doc, index }) => this._buildPageDocument(view, doc, index, page)),
            offset === 0 ? view.renderer.feet ?? [] : [],
        );
    }

    /**
     * What page [page] of [view] shows of [doc]. A view out of viewport stands
     * as far from it as its own box does, and another page of its section
     * lies a whole page further along.
     */
    private _buildPageDocument(
        view: View,
        doc: Document,
        sectionIndex: number,
        page: number,
    ): FoliatePageDocumentEntity {
        const { renderer } = view;
        const shownBox = this.view.renderer.getBoundingClientRect();
        const ownBox = renderer.getBoundingClientRect();
        const frame = doc.defaultView!.frameElement!.getBoundingClientRect();
        const left = shownBox.left + frame.left - ownBox.left;
        const top = shownBox.top + frame.top - ownBox.top;
        const isVertical = renderer.sideProp === 'height';
        if (view.isFixedLayout) {
            return new FoliatePageDocumentEntity(
                doc,
                sectionIndex,
                0,
                0,
                Infinity,
                isVertical,
                null,
                left,
                top,
                this.readFrameScale(doc),
            );
        }
        const isFromRight = !isVertical && renderer.getAttribute('dir') === RIGHT_TO_LEFT;
        const columnCount = isVertical ? 1 : renderer.columnCount ?? 1;
        const distance = (renderer.page - page) * renderer.size;
        const shift = isFromRight ? -distance : distance;
        return new FoliatePageDocumentEntity(
            doc,
            sectionIndex,
            (page - 1) * columnCount,
            page * columnCount - 1,
            renderer.size / columnCount,
            isVertical,
            isFromRight ? doc.documentElement.getBoundingClientRect().right : null,
            left + (isVertical ? 0 : shift),
            top + (isVertical ? shift : 0),
            1,
        );
    }

    /** Whether a move of [kind] turns one page, and so has no destination. */
    private _isTurn(
        kind: FoliatePageMoveKindEnum,
    ): kind is FoliatePageMoveKindEnum.TurnForward | FoliatePageMoveKindEnum.TurnBackward {
        return kind === FoliatePageMoveKindEnum.TurnForward
            || kind === FoliatePageMoveKindEnum.TurnBackward;
    }

    /**
     * Moves the view to [move]'s target, where a voice reads: the one way the
     * voices move the view to follow what they read (gotcha 30). One move at
     * a time, a later move taking over from an earlier one. The voices hand
     * over to one another, so the stop of the voice that handed over can
     * arrive after the next voice has started following; a move therefore
     * names its voice, and only that voice's own stop ends it. Resolves to
     * whether it arrived: false when a later move took over from it or the
     * voice stopped first. Rejects with a {@link FoliateVoicePageMoveError}
     * when a page move fails.
     *
     * It moves again while a page move has not landed when it arrives. No
     * other voice's move runs beside it, so that one is the reader's: page
     * moves land in the order asked for, so one the reader asked for while
     * the voice's was on its way lands after it.
     */
    async followVoiceAsync(move: FoliateVoiceMoveEntity): Promise<boolean> {
        this._wantedVoiceMove = move;
        await this._voiceMoveMutex.lockAsync();
        try {
            if (this._wantedVoiceMove !== move) {
                return false;
            }
            await this.gotoAsync(move.target, FoliatePageMoveKindEnum.FollowVoice);
            if (this._wantedVoiceMove !== move) {
                return false;
            }
            if (!this.isPageMoving) {
                this._wantedVoiceMove = null;
                return true;
            }
        } catch (e: unknown) {
            if (this._wantedVoiceMove === move) {
                this._wantedVoiceMove = null;
            }
            throw new FoliateVoicePageMoveError(e);
        } finally {
            this._voiceMoveMutex.release();
        }
        return this.followVoiceAsync(move);
    }

    /**
     * [voice] stopped: a move of its waiting never starts, and one on its
     * way is not asked for again. The view is left where the reader puts it.
     */
    stopFollowingVoice(voice: object): void {
        if (this._wantedVoiceMove?.voice === voice) {
            this._wantedVoiceMove = null;
        }
    }

    /** Whether no page move, the reader's or a voice's, is waiting or on its way. */
    get isViewSettled(): boolean {
        return this._wantedVoiceMove === null && !this.isPageMoving;
    }

    /**
     * Whether a page turn, or a follow of a voice or of the browser's scroll,
     * asked for through this bridge has not landed yet: the page in view is
     * not where the reader is left once it does. A jump is not one: a voice
     * brings the view back from a jump when its next sentence starts, not as
     * soon as the jump lands.
     */
    get isPageMoving(): boolean {
        return this._pendingTurnCount > 0;
    }

    /**
     * Navigates to [destination], and resolves to whether it could be reached.
     * It is a CFI, a percentage or an href, or the section and anchor a voice
     * reads at. A move to a section that throws rejects with that error, so the
     * voice can tell. The listener is told once, also when [destination] could
     * not be reached.
     *
     * A [destination] that is null or can't be reached leaves the reader where
     * they are. As a book opens ([kind]), it gives way to the start of its
     * file, or of the book when no file holds it, and the listener is told on
     * the page the reader ends up on. When the move to the start of the book
     * rejects, so does this, and nothing is told.
     */
    async gotoAsync(
        destination: FoliateGoToTargetEntity | string | null,
        kind: FoliatePageMoveKindEnum.FollowVoice
            | FoliatePageMoveKindEnum.Jump
            | FoliatePageMoveKindEnum.LinkJump
            | FoliatePageMoveKindEnum.Opening,
    ): Promise<boolean> {
        const hasReached = await this._movePageAsync(kind, destination);
        if (kind === FoliatePageMoveKindEnum.Opening) {
            // Realign a restored start-of-book page (Gotcha #13).
            await this._realignStartPageAfterRestoreAsync();
        }
        return hasReached;
    }

    /**
     * Moves the view to [destination] the way its kind of place is reached.
     * Resolves whether the reader landed there; null is nowhere to go. As a
     * book opens, a [destination] in no file of the book gives way to the
     * start of the book, which still resolves to false; one that is only
     * missing from its file has opened that file.
     */
    private async _reachDestinationAsync(
        kind: FoliatePageMoveKindEnum,
        destination: FoliateGoToTargetEntity | string | null,
    ): Promise<boolean> {
        let hasReached = false;
        if (typeof destination === 'string') {
            hasReached = await this._moveToDestinationAsync(kind, destination);
        } else if (destination !== null) {
            hasReached = await this._goToTargetAsync(destination);
        }
        if (!hasReached && kind === FoliatePageMoveKindEnum.Opening
            && this.findShownSectionIndex() === null) {
            await this._goToTextStartAsync();
        }
        return hasReached;
    }

    /**
     * What foliate resolves [destination] to; null when it is not handed to
     * foliate at all.
     */
    private _resolveWithFoliate(
        destination: string,
    ): FoliateNavigationTarget | null {
        // A file name foliate cannot decode is never handed to it: its
        // resolveNavigation console.errors the target, file name and all,
        // and console.error is reported by the host (CLAUDE.md
        // §Logging levels). A Dart file name with a literal `%` is such a
        // target and goes to the section-id fallback instead. A CFI is
        // exempt: foliate resolves it without decoding, and an element id
        // inside it may carry a bare `%`.
        const canHandToFoliate = destination.startsWith('epubcfi(')
            || this._foliateSectionHrefDataSource.isDecodable(destination);
        return canHandToFoliate
            ? this.view.resolveNavigation(destination) ?? null
            : null;
    }

    /**
     * Moves the view to [requested] (CFI, percentage, href or file name). Resolves
     * whether the reader landed there. A place missing from its file is found
     * out before the view moves: the reader stays where they are, or, as a
     * book opens ([kind]), starts at the file's first page.
     *
     * A link ([kind]) to a file outside the reading order leaves the reader
     * where they are: matching by file name or fraction, as for a place the
     * host names, could land in the wrong chapter.
     */
    private async _moveToDestinationAsync(
        kind: FoliatePageMoveKindEnum,
        requested: string,
    ): Promise<boolean> {
        console.log('[Goto] called, destination:', requested);
        if (!requested) {
            console.log('[Goto] FAILED: empty destination');
            return false;
        }
        try {
            // A link's href is foliate's own already; the host's is a URL as the
            // book writes it, whose anchor foliate would look up undecoded.
            const destination = kind === FoliatePageMoveKindEnum.LinkJump
                ? requested
                : this._foliateSectionHrefDataSource.decodeAnchor(requested);
            const resolved = this._resolveWithFoliate(destination);
            // Check if foliate-js can resolve this target before calling goTo,
            // to avoid console.error noise from failed resolution attempts.
            // resolveNavigation returns a truthy { index: -1 } for an
            // out-of-range / unresolvable CFI (e.g. a spine index that no
            // longer exists), so a bare truthiness check would treat it as
            // resolved and goTo would silently land on a blank 0/0 page.
            // Require a real section index so an unresolvable target falls
            // through to the section-id fallback, unless it is a link's, and
            // ultimately returns false.
            //
            // Log the raw resolution so the stale-sentinel { index: -1 } stays
            // distinguishable from a genuine null/undefined miss; the branch
            // below still treats index < 0 as unresolved.
            console.log('[Goto] resolveNavigation result:', resolved ? { index: resolved.index } : null);
            if (resolved != null && resolved.index >= 0) {
                if (!await this._isPlaceInFileAsync(destination, resolved)) {
                    console.log('[Goto] FAILED: the place is missing from its file');
                    if (kind === FoliatePageMoveKindEnum.Opening) {
                        const { index } = resolved;
                        await this._goToResolvedPlaceAsync({ index }, index);
                    }
                    return false;
                }
                console.log('[Goto] calling view.goTo...');
                return this._logLanding(
                    await this._goToResolvedPlaceAsync(resolved, destination),
                    'goTo',
                );
            }

            if (kind === FoliatePageMoveKindEnum.LinkJump) {
                return false;
            }

            // What foliate cannot resolve is a Dart file name, as the oldest
            // bookmarks hold: relative to the package document, and decoded
            // where foliate's section ids may still carry an escape.
            const { book } = this.view;
            const index = this._foliateSectionHrefDataSource.findSectionIndex(
                book.sections, requested,
            );
            if (index !== null) {
                return this._logLanding(
                    await this._goToResolvedPlaceAsync({ index }, index),
                    'section index fallback',
                );
            }

            if (PROGRESS_FRACTION.test(destination)) {
                return this._logLanding(
                    await this._goToFractionAsync(Number(destination)),
                    'goToFraction',
                );
            }

            console.log('[Goto] FAILED: could not resolve destination');
            return false;
        } catch (e) {
            console.log('[Goto] FAILED with error:', e);
            return false;
        }
    }

    /** Logs whether a move by [way] landed, and resolves to it. */
    private _logLanding(hasLanded: boolean, way: string): boolean {
        console.log(hasLanded ? `[Goto] SUCCESS via ${way}` : `[Goto] FAILED: ${way} could not lay the file out`);
        return hasLanded;
    }

    /** Where [startCfi] and [endCfi], CFIs of [view]'s book, lead. */
    resolveCfiRange(view: View, startCfi: string, endCfi: string): FoliateCfiRangeEntity {
        return new FoliateCfiRangeEntity(
            this._resolveCfi(view, startCfi),
            this._resolveCfi(view, endCfi),
        );
    }

    /**
     * Where [cfi] leads; null when [view]'s book can't resolve it. Not
     * `view.resolveNavigation`, which takes what isn't a CFI for an href and
     * reports a failure itself.
     */
    private _resolveCfi(view: View, cfi: string): FoliateCfiTarget | null {
        try {
            return view.resolveCFI(cfi) ?? null;
        } catch {
            return null;
        }
    }

    /**
     * Sets `max-column-count` on every slot's paginator: how many columns, at
     * most, a page holds.
     *
     * The paginator's `attributeChangedCallback` picks this up and sets
     * `--_max-column-count` on the `#top` shadow DOM element, which drives
     * the CSS column layout. The paginator falls back to a single column when
     * the container is narrower than `--_max-inline-size` (720 px by default),
     * so the count is an upper-bound hint, not a guarantee. The actual
     * rendered column count is `getActualColumnCount`.
     *
     * Each slot re-lays out at once, so `renderer.pages` reflects the new
     * count before the next `relocate` fires; the swap target's layout matches
     * the visible view, and a slot built later takes the latest count.
     */
    setMaxColumnCount(count: number): void {
        this._requestedColumnCount = count;
        this._foliatePreloadDataSource.broadcastColumnCount(count);
        this._settleColumnChange();
    }

    /**
     * Sets `max-inline-size` on every slot's paginator: the column-width
     * threshold the paginator uses for both layout and capability reporting, so
     * the `canSpread` bit in `setState` is computed against the same value
     * across slots rather than foliate's built-in default (720 px).
     *
     * The paginator's `attributeChangedCallback` updates `--_max-inline-size`
     * on the `#top` shadow DOM element; each slot re-lays out at once, and a
     * slot built later takes the latest value.
     *
     * The attribute is a CSS length and is sent with its unit. The paginator
     * puts it into custom properties used in `calc()`: with a bare `720`,
     * `calc(var(--_max-width) - var(--_gap))` becomes a number minus a
     * percentage, which is invalid, so `#top`'s grid template is dropped and
     * the page lays out on an implicit grid (no margins, a background of no
     * width, a column of the wrong height).
     */
    setMaxInlineSize(pixels: number): void {
        this._requestedMaxInlineSize = pixels;
        this._foliatePreloadDataSource.broadcastMaxInlineSize(`${pixels}px`);
        this._settleColumnChange();
    }

    /**
     * What follows a new column count or width: a settle starts, and the
     * fixed-layout pages are regrouped when they are now called for in another
     * shape. Flutter sends both settings before `main` too (gotchas 26–28),
     * while foliate has not set the view's renderer yet (it does in `open`):
     * nothing is laid out, so no settle starts. A fixed-layout book lays out no
     * column: nothing to settle either.
     */
    private _settleColumnChange(): void {
        if (this.view.renderer && !this.isFixedLayout) {
            this.startLayoutSettleTimer();
        }
        this._requestFixedLayoutReshape();
    }

    setSwipeEnabled(isEnabled: boolean): void {
        this._foliatePreloadDataSource.broadcastSwipeEnabled(isEnabled);
    }

    /**
     * Regroups the open book's fixed-layout pages when the reader's request or
     * the container's width now calls for another shape than the one they are
     * grouped in. A fixed-layout file lays out no column, so the setters and a
     * resize change nothing there by themselves; a reflowed file in view needs
     * its book's spreads regrouped all the same, for the pages a turn reaches
     * next. Nobody waits on it; a failed regroup is logged as an error.
     */
    private _requestFixedLayoutReshape(): void {
        // Flutter may set these before `main`: the book opens in the shape
        // they call for.
        if (this.view.book === undefined) {
            return;
        }
        this._reshapeFixedLayoutAsync().catch((err: unknown) => {
            console.error('[FixedLayout] regroup failed:', err);
        });
    }

    /**
     * Groups the book's fixed-layout pages as now called for: the spreads the
     * slots are keyed by are built again and the neighbours let go, as they
     * hold the old spreads. `FixedLayout` builds its spreads once, when it
     * opens a book, so a fixed-layout page in view is opened afresh in a new
     * view and the reader put back on the page they were on. It
     * waits for the page moves asked for before it, and holds those after, but
     * is no navigation the listener is told of.
     * The call is judged inside the lock, so a request made while an earlier
     * one runs finds the shape that one left.
     */
    private async _reshapeFixedLayoutAsync(): Promise<void> {
        await this._pageMoveMutex.lockAsync();
        try {
            const { book } = this.view;
            // A book with no fixed-layout file has nothing to group: its
            // container is not even measured.
            if (!this._foliateFixedLayoutDataSource.hasFixedLayoutSection(book)) {
                return;
            }
            const shape = this._decideFixedLayoutShape();
            if (shape === this._fixedLayoutShape) {
                return;
            }
            // A reflowed file in view is laid out as it was: only the pages
            // a turn reaches next are grouped anew.
            if (!this.isFixedLayout) {
                this._applyFixedLayoutShape(book, shape);
                return;
            }
            // No page shown yet: the reader has no place to be put back on,
            // and the page about to open takes the shape it opens with.
            const sectionIndex = this._fixedLayoutSectionIndex;
            if (sectionIndex === null) {
                return;
            }
            const oldShape = this._fixedLayoutShape;
            this._applyFixedLayoutShape(book, shape);
            if (!await this._foliatePreloadDataSource.reopenAtAsync(sectionIndex, null, false)) {
                // The page in view keeps the spreads it was opened with.
                this._applyFixedLayoutShape(book, oldShape);
                throw new FoliateRegroupError();
            }
            this.startLayoutSettleTimer();
        } finally {
            this._pageMoveMutex.release();
        }
    }

    /**
     * Groups [book]'s fixed-layout pages as [shape] from now on: the spreads
     * the slots are keyed by are built again and the neighbours let go, as
     * they hold the old spreads.
     */
    private _applyFixedLayoutShape(book: FoliateBook, shape: FoliateFixedLayoutShapeEnum): void {
        this._fixedLayoutShape = shape;
        this._foliateFixedLayoutDataSource.buildSpreadTable(book, shape);
        this._foliatePreloadDataSource.discardNeighbourSlots();
    }

    /**
     * Detect writing mode from the loaded document and tell the writing-mode listener.
     */
    private _detectWritingMode(doc: Document): void {
        // A fixed-layout page is a drawing, not a flow of text: its turns
        // follow the book's page direction, and an SVG page has no `body`.
        if (this.isFixedLayout) {
            return;
        }
        // The same expression is in `TextMarkNegativeDrawDataSource` and `ReadingAidService`.
        const isVertical = doc.defaultView
            ?.getComputedStyle(doc.body).writingMode === 'vertical-rl';
        if (isVertical !== this._isVerticalRl) {
            this._isVerticalRl = isVertical;
            this._writingModeListener?.onWritingModeChanged(isVertical);
        }
    }

    /**
     * Check whether a text node belongs to the page its view stands on: the
     * visible one in the view in viewport, or the one a preload slot is on.
     *
     * The paginator expands the iframe to fit all pages, so the iframe
     * viewport spans every column. This method uses the paginator's
     * scroll state to determine the actual visible column bounds.
     *
     * A node is on the page when its bounding box overlaps the visible
     * column.
     */
    isNodeOnCurrentPage(node: Node): boolean {
        const view = this._documentViews.get(node.ownerDocument!) ?? this.view;
        return this._isRectOnPageOf(view, this._readNodeRect(node));
    }

    /** [node]'s bounding box, in its document's own space. */
    private _readNodeRect(node: Node): DOMRect {
        const range = node.ownerDocument!.createRange();
        range.selectNode(node);
        return range.getBoundingClientRect();
    }

    /** Whether [rect] (in section content space) overlaps the visible page column. */
    isRectOnCurrentPage(rect: DOMRect): boolean {
        return this._isRectOnPageOf(this.view, rect);
    }

    /** Whether [rect], in the space of a section [view] holds, is on the page it stands on. */
    private _isRectOnPageOf(view: View, rect: DOMRect): boolean {
        // A fixed-layout page is one section laid out whole, and a pair shows
        // both its pages: whatever is laid out is on the page.
        if (view.isFixedLayout) {
            return true;
        }
        const { renderer } = view;
        const pageEnd = renderer.start;
        const pageStart = pageEnd - renderer.size;
        const isVertical = view === this.view
            ? this._isVerticalRl
            : renderer.sideProp === 'height';

        if (isVertical) {
            return rect.height > 0
                && rect.bottom > pageStart
                && rect.top < pageEnd;
        }

        return rect.width > 0
            && rect.right > pageStart
            && rect.left < pageEnd;
    }

    /**
     * Which page of the current layout [rect] starts on, counted from the
     * visible page: 0 is the visible page, 1 the one after it, -1 the one before.
     * A layout with no page size (not laid out yet, or a degenerate book) puts
     * everything on the visible page: callers count pages from this, and a
     * division by zero would hand them an unbounded count.
     */
    findPageIndexOfRect(rect: DOMRect): number {
        // A fixed-layout section is one page.
        if (this.isFixedLayout) {
            return 0;
        }
        const { renderer } = this.view;
        // A negative size is no layout either; a zero, NaN or missing one
        // divides to a non-finite page below.
        const size = Math.max(renderer.size, 0);
        const pageStart = renderer.start - size;
        const pos = this._isVerticalRl ? rect.top : rect.left;
        const page = Math.floor((pos - pageStart) / size);
        return Number.isFinite(page) ? page : 0;
    }

    /**
     * The pages of its section [range] is on, from 1. A section's document is
     * as long as all its pages, so its boxes tell the page whichever one is
     * shown. A pair of fixed-layout sections counts as one page of the
     * chapter, and text running right to left counts its pages from the far
     * end, so neither is told.
     */
    listPagesOfRange(range: Range): number[] | null {
        const view = this._documentViews.get(range.startContainer.ownerDocument!);
        if (view === undefined || view.isFixedLayout) {
            return null;
        }
        const { size, sideProp } = view.renderer;
        if (!(size > 0) || view.renderer.getAttribute('dir') === 'rtl') {
            return null;
        }
        const pages = new Set<number>();
        for (const rect of Array.from(range.getClientRects())) {
            const [start, end] = sideProp === 'height'
                ? [rect.top, rect.bottom]
                : [rect.left, rect.right];
            for (let page = Math.floor(start / size) + 1; page <= Math.ceil(end / size); page++) {
                pages.add(page);
            }
        }
        return [...pages];
    }
}
