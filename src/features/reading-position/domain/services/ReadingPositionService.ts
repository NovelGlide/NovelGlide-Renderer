import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import { ReadingPositionPaintConfirmedDto } from '../../data/data_transfer_objects/ReadingPositionPaintConfirmedDto';
import { ReadingPositionStateDto } from '../../data/data_transfer_objects/ReadingPositionStateDto';
import { ReadingPositionWritingModeDto } from '../../data/data_transfer_objects/ReadingPositionWritingModeDto';
import type { FoliateReaderRepositoryImpl } from '../../../../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import type { FoliatePositionEntity } from '../../../../core/foliate/domain/entities/FoliatePositionEntity';
import type { FoliatePaintConfirmedListener } from '../../../../core/foliate/domain/repositories/FoliatePaintConfirmedListener';
import type { FoliatePositionListener } from '../../../../core/foliate/domain/repositories/FoliatePositionListener';
import type { FoliateWritingModeListener } from '../../../../core/foliate/domain/repositories/FoliateWritingModeListener';
import { SharedSectionHrefResolver } from '../../../../core/shared/domain/services/SharedSectionHrefResolver';
import { ReadingPositionBreadcrumbBuilder } from './ReadingPositionBreadcrumbBuilder';

/** What the container hands a `ReadingPositionService`. */
export interface ReadingPositionServiceDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
    readonly foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
}

/**
 * Tells Flutter where the reader is and when it has painted: `setState`,
 * `setWritingMode`, `paintConfirmed` and `layoutSettled`. It registers no
 * route; the bridge tells it of the writing mode, the position and a
 * confirmed paint, and the layout-settled runner asks it for `layoutSettled`.
 */
export class ReadingPositionService implements
    FoliateWritingModeListener, FoliatePositionListener, FoliatePaintConfirmedListener {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;
    private readonly _foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;

    private readonly _breadcrumbBuilder = new ReadingPositionBreadcrumbBuilder();
    private readonly _sectionHrefResolver = new SharedSectionHrefResolver();

    constructor({ flutterChannelDataSource, foliateReaderRepositoryImpl }: ReadingPositionServiceDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
        this._foliateReaderRepositoryImpl = foliateReaderRepositoryImpl;
    }

    onWritingModeChanged(isVerticalRl: boolean): void {
        this._flutterChannelDataSource.send('setWritingMode', new ReadingPositionWritingModeDto(isVerticalRl));
    }

    onPositionChanged(position: FoliatePositionEntity): void {
        const { detail } = position;
        const { tocItem } = detail;
        const breadcrumb: string | null = tocItem
            ? this._breadcrumbBuilder.findBreadcrumb(
                this._foliateReaderRepositoryImpl.view.book.toc, tocItem.href,
            )
            : '';

        this._flutterChannelDataSource.send('setState', new ReadingPositionStateDto(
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
            this._foliateReaderRepositoryImpl.getActualColumnCount(),
            this._foliateReaderRepositoryImpl.canRenderSpread,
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
        this._flutterChannelDataSource.send('paintConfirmed', new ReadingPositionPaintConfirmedDto(cfi));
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
        this._flutterChannelDataSource.send('layoutSettled');
    }
}
