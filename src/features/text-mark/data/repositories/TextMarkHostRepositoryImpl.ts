import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { TextMarkHostRepository } from '../../domain/repositories/TextMarkHostRepository';
import { TextMarkPageColorDto } from '../data_transfer_objects/TextMarkPageColorDto';

/** The marks' route on Flutter's channel. */
export class TextMarkHostRepositoryImpl implements TextMarkHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenPageColor(onPageColor: (color: string) => void, onMalformed: () => void): void {
        this._flutterChannelDataSource.register('setPageColor', (data: unknown) => {
            const message = TextMarkPageColorDto.parse(data);
            if (message === null) {
                onMalformed();
                return;
            }
            onPageColor(message.color);
        });
    }
}
