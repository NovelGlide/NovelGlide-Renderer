import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { ColumnLayoutSpreadModeEnum } from '../../domain/entities/ColumnLayoutSpreadModeEnum';
import type { ColumnLayoutHostRepository } from '../../domain/repositories/ColumnLayoutHostRepository';
import { ColumnLayoutMaxInlineSizeDto } from '../data_transfer_objects/ColumnLayoutMaxInlineSizeDto';
import { ColumnLayoutSpreadModeDto } from '../data_transfer_objects/ColumnLayoutSpreadModeDto';

/** What the container hands a `ColumnLayoutHostRepositoryImpl`. */
export interface ColumnLayoutHostRepositoryImplDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
}

/** The column layout's routes on Flutter's channel; a payload that cannot be read is dropped. */
export class ColumnLayoutHostRepositoryImpl implements ColumnLayoutHostRepository {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    constructor({ flutterChannelDataSource }: ColumnLayoutHostRepositoryImplDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
    }

    listenSpreadMode(onSpreadMode: (mode: ColumnLayoutSpreadModeEnum) => void): void {
        this._flutterChannelDataSource.register('setSpreadMode', (data: unknown) => {
            const request = ColumnLayoutSpreadModeDto.parse(data);
            if (request !== null) {
                onSpreadMode(request.mode);
            }
        });
    }

    listenMaxInlineSize(onMaxInlineSize: (pixels: number) => void): void {
        this._flutterChannelDataSource.register('setMaxInlineSize', (data: unknown) => {
            const request = ColumnLayoutMaxInlineSizeDto.parse(data);
            if (request !== null) {
                onMaxInlineSize(request.pixels);
            }
        });
    }
}
