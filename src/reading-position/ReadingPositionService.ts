import type { FlutterChannel } from '../flutter/FlutterChannel';
import { ReadingPositionPaintConfirmedDto } from './dto/ReadingPositionPaintConfirmedDto';
import { ReadingPositionStateDto } from './dto/ReadingPositionStateDto';
import { ReadingPositionWritingModeDto } from './dto/ReadingPositionWritingModeDto';
import type { FoliateBridge } from '../foliate/FoliateBridge';
import type { FoliatePositionEntity } from '../foliate/entities/FoliatePositionEntity';
import type { FoliatePaintConfirmedListener } from '../foliate/runners/FoliatePaintConfirmedListener';
import type { FoliatePositionListener } from '../foliate/runners/FoliatePositionListener';
import type { FoliateWritingModeListener } from '../foliate/runners/FoliateWritingModeListener';
import { SharedSectionHrefResolver } from '../shared/SharedSectionHrefResolver';
import { ReadingPositionBreadcrumbBuilder } from './runners/ReadingPositionBreadcrumbBuilder';

/** What the container hands a `ReadingPositionService`. */
export interface ReadingPositionServiceDependencies {
    readonly flutterChannel: FlutterChannel;
    readonly foliateBridge: FoliateBridge;
}

/**
 * Tells Flutter where the reader is and when it has painted: `setState`,
 * `setWritingMode`, `paintConfirmed` and `layoutSettled`. It registers no
 * route; the bridge tells it of the writing mode, the position and a
 * confirmed paint, and the layout-settled runner asks it for `layoutSettled`.
 */
export class ReadingPositionService implements
    FoliateWritingModeListener, FoliatePositionListener, FoliatePaintConfirmedListener {
    private readonly _flutterChannel: FlutterChannel;
    private readonly _foliateBridge: FoliateBridge;

    private readonly _breadcrumbBuilder = new ReadingPositionBreadcrumbBuilder();
    private readonly _sectionHrefResolver = new SharedSectionHrefResolver();

    constructor({ flutterChannel, foliateBridge }: ReadingPositionServiceDependencies) {
        this._flutterChannel = flutterChannel;
        this._foliateBridge = foliateBridge;
    }

    onWritingModeChanged(isVerticalRl: boolean): void {
        this._flutterChannel.send('setWritingMode', new ReadingPositionWritingModeDto(isVerticalRl));
    }

    onPositionChanged(position: FoliatePositionEntity): void {
        const { detail } = position;
        const { tocItem } = detail;
        const breadcrumb: string | null = tocItem
            ? this._breadcrumbBuilder.findBreadcrumb(
                this._foliateBridge.view.book.toc, tocItem.href,
            )
            : '';

        this._flutterChannel.send('setState', new ReadingPositionStateDto(
            detail.cfi,
            breadcrumb,
            // The TOC entry's file name — the form Dart names chapters by. A
            // TOC entry that links nowhere carries a null href.
            typeof tocItem?.href === 'string'
                ? this._sectionHrefResolver.readTocFileName(tocItem.href)
                : '',
            position.chapterCurrentPage,
            position.chapterTotalPage,
            position.isAtStart,
            position.isAtEnd,
            this._foliateBridge.getActualColumnCount(),
            this._foliateBridge.canRenderSpread,
            detail.fraction,
        ));
    }

    /**
     * Tells the host a navigation painted. The host uses this to (a)
     * preload the target screenshot for a page-turn
     * overlay and (b) release the overlay clear that waits for this signal after a
     * cancelled drag.
     *
     * Flutter may still need one of its own vsync ticks
     * (`SchedulerBinding.endOfFrame`) before capturing the WebView texture;
     * that wait happens on the Flutter side.
     */
    onPaintConfirmed(cfi: string): void {
        console.log('[PaintConfirmed] sending, cfi:', cfi);
        this._flutterChannel.send('paintConfirmed', new ReadingPositionPaintConfirmedDto(cfi));
    }

    /**
     * Tells Flutter a re-layout settled. Deliberately NOT `paintConfirmed`: that
     * route means "a navigation painted" and its consumers must not clobber a
     * fresher cached frame, whereas after a re-layout the cached frame is stale
     * by definition and must be replaced. Two meanings, two routes — a shared
     * route with a discriminator would push that fork into every consumer.
     */
    tellLayoutSettled(): void {
        console.log('[LayoutSettled] sending');
        this._flutterChannel.send('layoutSettled');
    }
}
