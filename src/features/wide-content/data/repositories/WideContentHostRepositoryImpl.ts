import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { WideContentKindEnum } from '../../domain/entities/WideContentKindEnum';
import type { WideContentOpenLabelsEntity } from '../../domain/entities/WideContentOpenLabelsEntity';
import type { WideContentHostRepository } from '../../domain/repositories/WideContentHostRepository';
import { WideContentClickDto } from '../data_transfer_objects/WideContentClickDto';
import { WideContentOpenLabelsDto } from '../data_transfer_objects/WideContentOpenLabelsDto';

/** The wide content's route and message on Flutter's channel. */
export class WideContentHostRepositoryImpl implements WideContentHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenOpenLabels(onOpenLabels: (labels: WideContentOpenLabelsEntity) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setWideContentOpenLabels',
            (data) => WideContentOpenLabelsDto.parse(data),
            (message) => onOpenLabels(message.toEntity()),
        );
    }

    sendWideContentClick(kind: WideContentKindEnum, markup: string): void {
        this._flutterChannelDataSource.send('wideContentClick', new WideContentClickDto(kind, markup));
    }
}
