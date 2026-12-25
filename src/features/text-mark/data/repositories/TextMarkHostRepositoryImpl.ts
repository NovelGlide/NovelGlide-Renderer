import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { TextMarkHostRepository } from '../../domain/repositories/TextMarkHostRepository';
import { TextMarkOutlineColorDto } from '../data_transfer_objects/TextMarkOutlineColorDto';
import { TextMarkPageColorDto } from '../data_transfer_objects/TextMarkPageColorDto';

/** The marks' routes on Flutter's channel. */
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

    listenOutlineColor(onOutlineColor: (color: string) => void, onMalformed: () => void): void {
        this._flutterChannelDataSource.register('setMarkOutlineColor', (data: unknown) => {
            const message = TextMarkOutlineColorDto.parse(data);
            if (message === null) {
                onMalformed();
                return;
            }
            onOutlineColor(message.color);
        });
    }
}
