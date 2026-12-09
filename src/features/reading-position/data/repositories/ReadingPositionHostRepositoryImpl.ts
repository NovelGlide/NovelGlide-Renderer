import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { ReadingPositionStateEntity } from '../../domain/entities/ReadingPositionStateEntity';
import type { ReadingPositionHostRepository } from '../../domain/repositories/ReadingPositionHostRepository';
import { ReadingPositionPaintConfirmedDto } from '../data_transfer_objects/ReadingPositionPaintConfirmedDto';
import { ReadingPositionStateDto } from '../data_transfer_objects/ReadingPositionStateDto';
import { ReadingPositionWritingModeDto } from '../data_transfer_objects/ReadingPositionWritingModeDto';

/** What the container hands a `ReadingPositionHostRepositoryImpl`. */
export interface ReadingPositionHostRepositoryImplDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
}

/** The reading position's messages on Flutter's channel. */
export class ReadingPositionHostRepositoryImpl implements ReadingPositionHostRepository {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    constructor({ flutterChannelDataSource }: ReadingPositionHostRepositoryImplDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
    }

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
        ));
    }

    sendPaintConfirmed(cfi: string): void {
        this._flutterChannelDataSource.send('paintConfirmed', new ReadingPositionPaintConfirmedDto(cfi));
    }

    sendLayoutSettled(): void {
        this._flutterChannelDataSource.send('layoutSettled');
    }
}
