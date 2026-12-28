import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { ColumnLayoutSpreadModeEnum } from '../../domain/entities/ColumnLayoutSpreadModeEnum';
import type { ColumnLayoutHostRepository } from '../../domain/repositories/ColumnLayoutHostRepository';
import { ColumnLayoutMaxInlineSizeDto } from '../data_transfer_objects/ColumnLayoutMaxInlineSizeDto';
import { ColumnLayoutSpreadModeDto } from '../data_transfer_objects/ColumnLayoutSpreadModeDto';

/** The column layout's routes on Flutter's channel. */
export class ColumnLayoutHostRepositoryImpl implements ColumnLayoutHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenSpreadMode(onSpreadMode: (mode: ColumnLayoutSpreadModeEnum) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setSpreadMode',
            (data) => ColumnLayoutSpreadModeDto.parse(data),
            (request) => onSpreadMode(request.mode),
        );
    }

    listenMaxInlineSize(onMaxInlineSize: (pixels: number) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setMaxInlineSize',
            (data) => ColumnLayoutMaxInlineSizeDto.parse(data),
            (request) => onMaxInlineSize(request.pixels),
        );
    }
}
