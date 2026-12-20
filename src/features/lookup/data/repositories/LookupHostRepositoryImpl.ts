import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { ReadingAidWordEntity } from '../../../reading-aid/domain/entities/ReadingAidWordEntity';
import type { LookupEnglishWordEntity } from '../../domain/entities/LookupEnglishWordEntity';
import type { LookupRectEntity } from '../../domain/entities/LookupRectEntity';
import type { LookupHostRepository } from '../../domain/repositories/LookupHostRepository';
import { LookupRectDto } from '../data_transfer_objects/LookupRectDto';
import { LookupWordTappedDto } from '../data_transfer_objects/LookupWordTappedDto';

/** The `lang` an English word is sent with. */
const LOOKUP_ENGLISH_LANG = 'en';

/** The lookup's routes on Flutter's channel. Each payload is handed on as Flutter sent it. */
export class LookupHostRepositoryImpl implements LookupHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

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
            '',
            [],
            [],
        ));
    }

    /**
     * The tapped word and the words around it in its sentence are the only
     * EPUB-derived strings sent: text the reader sees beside the popover.
     */
    sendEnglishWordTapped(
        word: LookupEnglishWordEntity,
        cfi: string,
        rect: LookupRectEntity,
    ): void {
        this._flutterChannelDataSource.send('onWordTapped', new LookupWordTappedDto(
            word.surface,
            cfi,
            LOOKUP_ENGLISH_LANG,
            '',
            [],
            [],
            new LookupRectDto(rect.x, rect.y, rect.width, rect.height),
            word.compound,
            word.wordsBefore,
            word.wordsAfter,
        ));
    }

    sendLookupDismissRequested(): void {
        this._flutterChannelDataSource.send('onLookupDismissRequested');
    }

    sendReadingAidError(): void {
        this._flutterChannelDataSource.send('onReadingAidError');
    }
}
