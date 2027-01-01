import type { View } from '@foliate/view.js';

import type { FoliateCfiRangeEntity } from '../entities/FoliateCfiRangeEntity';
import type { FoliateChapterLoadFailureCauseEnum } from '../entities/FoliateChapterLoadFailureCauseEnum';
import type { FoliateGoToTargetEntity } from '../entities/FoliateGoToTargetEntity';
import type { FoliateNearbyPageEntity } from '../entities/FoliateNearbyPageEntity';
import type { FoliatePreloadedPageEntity } from '../entities/FoliatePreloadedPageEntity';
import type { FoliatePageMoveKindEnum } from '../entities/FoliatePageMoveKindEnum';
import type { FoliateVoiceMoveEntity } from '../entities/FoliateVoiceMoveEntity';
import type { FoliateLoadedContent } from '../../types/FoliateLoadedContent';
import type { FoliateActiveSectionLoadedListener } from './FoliateActiveSectionLoadedListener';
import type { FoliateDocumentLoadedListener } from './FoliateDocumentLoadedListener';
import type { FoliateLayoutSettledListener } from './FoliateLayoutSettledListener';
import type { FoliatePageChangedListener } from './FoliatePageChangedListener';
import type { FoliatePageLandedListener } from './FoliatePageLandedListener';
import type { FoliateLinkJumpListener } from './FoliateLinkJumpListener';
import type { FoliateNavigationLandedListener } from './FoliateNavigationLandedListener';
import type { FoliatePositionListener } from './FoliatePositionListener';
import type { FoliateSectionLaidOutListener } from './FoliateSectionLaidOutListener';
import type { FoliateSectionTextListener } from './FoliateSectionTextListener';
import type { FoliateWritingModeListener } from './FoliateWritingModeListener';

/** A page of one column. */
export const SINGLE_COLUMN_COUNT = 1;

/** A page of two columns side by side. */
export const SPREAD_COLUMN_COUNT = 2;

/**
 * Everything the reader asks of foliate and hears from it: the view and its
 * preload slots, opening a book, page turns and jumps, position, geometry and
 * the time a re-layout takes to settle. It knows no Flutter message and no
 * feature; what foliate does is told to one listener for each of ten
 * moments, in the order foliate gives them. `FoliateReaderRepositoryImpl` is
 * the one implementation; every layer above the data layer holds this.
 */
export interface FoliateReaderRepository {
    /**
     * Sets who prepares the text of each reflowed section before foliate loads
     * it, in any slot. A fixed-layout page is loaded as the book wrote it.
     */
    setSectionTextListener(listener: FoliateSectionTextListener): void;

    /** Sets who is told that a section document loaded in any slot. */
    setDocumentLoadedListener(listener: FoliateDocumentLoadedListener): void;

    /** Sets who is told that a section was laid out for the first time in any slot. */
    setSectionLaidOutListener(listener: FoliateSectionLaidOutListener): void;

    /** Sets who is told that the view in viewport loaded a section. */
    setActiveSectionLoadedListener(listener: FoliateActiveSectionLoadedListener): void;

    /** Sets who is told that the section in view changed its writing direction. */
    setWritingModeListener(listener: FoliateWritingModeListener): void;

    /** Sets who is told that a view, in viewport or not, landed on a page. */
    setPageLandedListener(listener: FoliatePageLandedListener): void;

    /** Sets who is told that the view in viewport relocated. */
    setPositionListener(listener: FoliatePositionListener): void;

    /** Sets who is told that the page in view changed. */
    setPageChangedListener(listener: FoliatePageChangedListener): void;

    /** Sets who is told that a navigation is over. */
    setNavigationLandedListener(listener: FoliateNavigationLandedListener): void;

    /** Sets who is told that a jump to a tapped link's target starts and ends. */
    setLinkJumpListener(listener: FoliateLinkJumpListener): void;

    /** Sets who is told that a re-layout settled. */
    setLayoutSettledListener(listener: FoliateLayoutSettledListener): void;

    /** The `<foliate-view>` in viewport. */
    readonly view: View;

    /**
     * Whether the file in viewport is laid out as pages (gotcha #43): a book
     * may lay some files out as pages and others as text. False until a book
     * opens.
     */
    readonly isFixedLayout: boolean;

    /**
     * Whether section [index] of the open book is laid out as pages: its own
     * itemref says so, or the book does. False past either end of the book.
     */
    isFixedLayoutSection(index: number): boolean;

    /**
     * Whether [doc], a document a view of the open book loaded, is a page laid
     * out as one: read from the section its view loaded it for, so a preloaded
     * or temporary view's document is answered for before it is in viewport.
     */
    isFixedLayoutDocument(doc: Document): boolean;

    /**
     * Whether the pages turn from right to left: decided once, at open, for a
     * book that mixes the two layouts; else the book's declared direction,
     * or for a reflowed file also its vertical-rl text.
     */
    readonly isRightToLeft: boolean;

    /**
     * How much the frame [doc] sits in is scaled on screen: what [doc] reports
     * in its own px (a pointer's `clientX`, a range's rects) is that many
     * screen px. 1 on a paginator's frame; a fixed-layout page is scaled to
     * fit (gotcha #43).
     */
    readFrameScale(doc: Document): number;

    /** The host's file name for the table-of-contents href [tocHref] (gotcha #31). */
    readTocFileName(tocHref: string): string;

    /** The document of the section in view; null until the first one loads. */
    readonly currentContentDoc: Document | null;

    /** Every loaded section across all slots, each with its overlayer. */
    getAllLoadedContents(): FoliateLoadedContent[];

    /** Hands [read] section [index]'s laid-out document and resolves to what it returns. */
    readLaidOutSectionAsync<T>(index: number, read: (doc: Document) => T | Promise<T>): Promise<T>;

    /** The document of section [index] in the view in viewport; null when it holds none of it. */
    findActiveDocument(index: number): Document | null;

    /** The section in view (a fixed-layout spread's first page); null while none is laid out. */
    findShownSectionIndex(): number | null;

    /** The read-aloud voice reads section [index] now. */
    followVoiceSection(index: number): void;

    /** Read-aloud ended. */
    releaseVoiceSections(): void;

    /** Sets a root class on one document; the caller owns what the class means. */
    applyRootClass(doc: Document, className: string, isOn: boolean): void;

    /** Sets a root class on every loaded document. */
    broadcastRootClass(className: string, isOn: boolean): void;

    /**
     * Opens the book the reader server lists in the view in viewport, read one
     * entry at a time (gotcha #32), and applies what was set before it opened.
     */
    openBookAsync(): Promise<void>;

    /**
     * Why the open book's latest load of section [sectionIndex] failed, so
     * that it shows blank; null when it loaded, or was refused naming no cause.
     */
    findChapterLoadFailure(sectionIndex: number): FoliateChapterLoadFailureCauseEnum | null;

    /**
     * Lays the section of [doc] out again, in whichever slot holds it, so its
     * pages are counted for the size its content has now.
     */
    relayoutDocument(doc: Document): void;

    /**
     * Has the next re-layouts keep the text in view, where a turn back into the
     * section before would have them go to its last page. Call it before the
     * change that lays the section out again.
     */
    anchorToTextInView(): void;

    /** Starts the window a re-layout settles in, or restarts it while one runs. */
    startLayoutSettleTimer(): void;

    /** Whether a re-layout is still settling, as while a slider is dragged. */
    get isLayoutSettling(): boolean;

    /** How many columns, or fixed-layout pages, are on screen. */
    getActualColumnCount(): number;

    /** Whether the container could fit a spread; null before the first layout. */
    readonly canRenderSpread: boolean | null;

    /** Turns to the previous page in reading order. */
    turnPageBackwardAsync(): Promise<void>;

    /** Turns to the next page in reading order. */
    turnPageForwardAsync(): Promise<void>;

    /** Moves the view to [move]'s target, where a voice reads; resolves to whether it arrived. */
    followVoiceAsync(move: FoliateVoiceMoveEntity): Promise<boolean>;

    /** [voice] stopped: the view is left where the reader puts it. */
    stopFollowingVoice(voice: object): void;

    /** Whether no page move, the reader's or a voice's, is waiting or on its way. */
    readonly isViewSettled: boolean;

    /** Whether a page turn, or a follow of a voice or a browser's scroll, has not landed yet. */
    readonly isPageMoving: boolean;

    /**
     * Navigates to [destination] (a CFI, fraction or href, or a section and
     * anchor), once the page moves already asked for have landed; resolves to
     * whether it could, and rejects when a move to a section throws. As a book
     * opens ([kind]), a [destination] missing from its file goes to the start
     * of that file, and none, or one in no file, to the start of the book.
     */
    gotoAsync(
        destination: FoliateGoToTargetEntity | string | null,
        kind: FoliatePageMoveKindEnum.FollowVoice
            | FoliatePageMoveKindEnum.Jump
            | FoliatePageMoveKindEnum.LinkJump
            | FoliatePageMoveKindEnum.Opening,
    ): Promise<boolean>;

    /**
     * Raises the page [pageOffset] pages on from the one in view (negative:
     * back) over it, for the host to photograph, and holds every page move
     * until {@link hidePreloadedPageAsync}, or until the window changes size,
     * which puts it away too. The page in view does not move, and no listener
     * is told of anything.
     *
     * Null, with nothing raised, when there is no such page laid out, or once a
     * page move is asked for: where it lands is another page's neighbourhood.
     * Null as well when the window changes size meanwhile.
     */
    showPreloadedPageAsync(pageOffset: number): Promise<FoliatePreloadedPageEntity | null>;

    /**
     * Puts the page {@link showPreloadedPageAsync} raised away and lets page moves
     * go on; settles once the page in view is drawn again. With none raised it
     * ends the wait of one still on its way.
     */
    hidePreloadedPageAsync(): Promise<void>;

    /**
     * Calls off a page {@link showPreloadedPageAsync} still waits for, which then
     * settles to null. One raised already stays.
     */
    stopPreloadedPageWait(): void;

    /**
     * The page in view and the ones a turn either way lands on, in reading
     * order, once the page moves already asked for have landed. The page past a
     * section's edge is there only once its section is laid out. None while no
     * page is in view.
     */
    readNearbyPagesAsync(): Promise<FoliateNearbyPageEntity[]>;

    /**
     * Where [startCfi] and [endCfi], the two ends of a stretch of text of
     * [view]'s book, lead. An end that can't be resolved is null, and nothing
     * is logged: the caller knows whether it matters.
     */
    resolveCfiRange(view: View, startCfi: string, endCfi: string): FoliateCfiRangeEntity;

    /** Sets how many columns, at most, a page holds. */
    setMaxColumnCount(count: number): void;

    /** Sets the column width limit, in CSS pixels. */
    setMaxInlineSize(pixels: number): void;

    /** Sets whether a swipe on the page turns it; one that the host turns must not. */
    setSwipeEnabled(isEnabled: boolean): void;

    /** Whether [node] is on the page the view holding its document stands on. */
    isNodeOnCurrentPage(node: Node): boolean;

    /** Whether [rect], in section content space, overlaps the page in view. */
    isRectOnCurrentPage(rect: DOMRect): boolean;

    /** Which page [rect] starts on, counted from the page in view. */
    findPageIndexOfRect(rect: DOMRect): number;

    /**
     * The pages of its section [range] is on, counted from 1 as the position
     * counts the page in view, in the view that holds its document, which may be
     * a preloaded one. Null when they can't be told: the document is in no
     * view, is a fixed-layout page, or runs right to left.
     */
    listPagesOfRange(range: Range): number[] | null;
}
