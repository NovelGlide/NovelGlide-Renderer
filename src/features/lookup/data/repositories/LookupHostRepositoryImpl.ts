import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { ReadingAidWordEntity } from '../../../reading-aid/domain/entities/ReadingAidWordEntity';
import type { LookupRectEntity } from '../../domain/entities/LookupRectEntity';
import type { LookupHostRepository } from '../../domain/repositories/LookupHostRepository';
import { LookupRectDto } from '../data_transfer_objects/LookupRectDto';
import { LookupWordTappedDto } from '../data_transfer_objects/LookupWordTappedDto';

/** What the container hands a `LookupHostRepositoryImpl`. */
export interface LookupHostRepositoryImplDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
}

/** The lookup's routes on Flutter's channel. Each payload is handed on as Flutter sent it. */
export class LookupHostRepositoryImpl implements LookupHostRepository {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    constructor({ flutterChannelDataSource }: LookupHostRepositoryImplDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
    }

    listenClearLookupHighlight(onClear: () => void): void {
        this._flutterChannelDataSource.register('clearLookupHighlight', () => onClear());
    }

    listenLookupHighlightColor(onColor: (color: string) => void): void {
        this._flutterChannelDataSource.register('setLookupHighlightColor', (data: unknown) => onColor(data as string));
    }

    /**
     * The surface, its readings and runs are the only EPUB-derived strings
     * sent: all repackagings of the word the reader sees in the popover head.
     */
    sendWordTapped(word: ReadingAidWordEntity, cfi: string, rect: LookupRectEntity): void {
        this._flutterChannelDataSource.send('onWordTapped', new LookupWordTappedDto(
            word.surface,
            cfi,
            word.language,
            word.reading,
            word.readingPerChar,
            word.runs,
            new LookupRectDto(rect.x, rect.y, rect.width, rect.height),
        ));
    }

    sendLookupDismissRequested(): void {
        this._flutterChannelDataSource.send('onLookupDismissRequested');
    }

    sendReadingAidError(): void {
        this._flutterChannelDataSource.send('onReadingAidError');
    }
}
