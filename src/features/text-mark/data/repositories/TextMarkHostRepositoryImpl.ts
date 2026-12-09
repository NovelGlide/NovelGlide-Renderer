import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { TextMarkHostRepository } from '../../domain/repositories/TextMarkHostRepository';
import { TextMarkPageColorDto } from '../data_transfer_objects/TextMarkPageColorDto';

/** What the container hands a `TextMarkHostRepositoryImpl`. */
export interface TextMarkHostRepositoryImplDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
}

/** The marks' route on Flutter's channel. */
export class TextMarkHostRepositoryImpl implements TextMarkHostRepository {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    constructor({ flutterChannelDataSource }: TextMarkHostRepositoryImplDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
    }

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
