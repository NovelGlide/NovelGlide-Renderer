import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { FoliateViewportSizeEntity } from '../../../../core/foliate/domain/entities/FoliateViewportSizeEntity';
import type { ReadingPositionStateEntity } from '../../domain/entities/ReadingPositionStateEntity';
import type { ReadingPositionHostRepository } from '../../domain/repositories/ReadingPositionHostRepository';
import { ReadingPositionLayoutSettledDto } from '../data_transfer_objects/ReadingPositionLayoutSettledDto';
import { ReadingPositionNavigationLandedDto } from '../data_transfer_objects/ReadingPositionNavigationLandedDto';
import { ReadingPositionStateDto } from '../data_transfer_objects/ReadingPositionStateDto';
import { ReadingPositionWritingModeDto } from '../data_transfer_objects/ReadingPositionWritingModeDto';

/** The reading position's messages on Flutter's channel. */
export class ReadingPositionHostRepositoryImpl implements ReadingPositionHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    sendWritingMode(isVerticalRl: boolean): void {
        this._flutterChannelDataSource.send('setWritingMode', new ReadingPositionWritingModeDto(isVerticalRl));
    }

    sendState(state: ReadingPositionStateEntity): void {
        this._flutterChannelDataSource.send('setState', new ReadingPositionStateDto(
            state.startCfi,
            state.breadcrumb,
            state.chapterIdentifier,
            state.chapterCurrentPage,
            state.chapterTotalPage,
            state.isAtStart,
            state.isAtEnd,
            state.actualColumnCount,
            state.canSpread,
            state.bookFraction,
            state.pageCfis,
            state.isFixedLayout,
            state.isRightToLeft,
        ));
    }

    sendNavigationLanded(cfi: string): void {
        this._flutterChannelDataSource.send('navigationLanded', new ReadingPositionNavigationLandedDto(cfi));
    }

    sendLayoutSettled(viewportSize: FoliateViewportSizeEntity): void {
        this._flutterChannelDataSource.send(
            'layoutSettled', new ReadingPositionLayoutSettledDto(viewportSize.width, viewportSize.height),
        );
    }
}
