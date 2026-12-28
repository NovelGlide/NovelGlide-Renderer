import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { WideContentKindEnum } from '../../domain/entities/WideContentKindEnum';
import type { WideContentHostRepository } from '../../domain/repositories/WideContentHostRepository';
import { WideContentClickDto } from '../data_transfer_objects/WideContentClickDto';

/** The wide content's message on Flutter's channel. */
export class WideContentHostRepositoryImpl implements WideContentHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    sendWideContentClick(kind: WideContentKindEnum, markup: string): void {
        this._flutterChannelDataSource.send('wideContentClick', new WideContentClickDto(kind, markup));
    }
}
