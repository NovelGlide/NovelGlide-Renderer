import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import { LookupHighlightExtentEntity } from '../../domain/entities/LookupHighlightExtentEntity';
import type { LookupRectEntity } from '../../domain/entities/LookupRectEntity';
import type { LookupSentenceEntity } from '../../domain/entities/LookupSentenceEntity';
import type { LookupTappedWordEntity } from '../../domain/entities/LookupTappedWordEntity';
import type { LookupHostRepository } from '../../domain/repositories/LookupHostRepository';
import { LookupHighlightExtentDto } from '../data_transfer_objects/LookupHighlightExtentDto';
import { LookupRectDto } from '../data_transfer_objects/LookupRectDto';
import { LookupSentenceDto } from '../data_transfer_objects/LookupSentenceDto';
import { LookupWordTappedDto } from '../data_transfer_objects/LookupWordTappedDto';

/** The lookup's routes on Flutter's channel. Each payload is handed on as Flutter sent it. */
export class LookupHostRepositoryImpl implements LookupHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenClearLookupHighlight(onClear: () => void): void {
        this._flutterChannelDataSource.register('clearLookupHighlight', () => onClear());
    }

    listenLookupHighlightColor(onColor: (color: string) => void): void {
        this._flutterChannelDataSource.register('setLookupHighlightColor', (data: unknown) => onColor(data as string));
    }

    listenLookupHighlightExtent(onExtent: (extent: LookupHighlightExtentEntity) => void): void {
        this._flutterChannelDataSource.register('setLookupHighlightExtent', (data: unknown) => {
            const extent = LookupHighlightExtentDto.parse(data);
            if (extent === null) {
                console.warn('setLookupHighlightExtent: malformed payload');
                return;
            }
            onExtent(new LookupHighlightExtentEntity(
                extent.cfi,
                extent.wordsBefore,
                extent.wordsAfter,
                extent.isCompound,
            ));
        });
    }

    /**
     * The word, its readings and runs, and its sentence are the only
     * EPUB-derived strings sent: text the reader sees in and beside the
     * popover.
     */
    sendWordTapped(word: LookupTappedWordEntity, cfi: string, rect: LookupRectEntity): void {
        this._flutterChannelDataSource.send('onWordTapped', new LookupWordTappedDto(
            word.surface,
            cfi,
            word.language,
            word.reading,
            word.readingPerChar,
            word.runs,
            new LookupRectDto(rect.x, rect.y, rect.width, rect.height),
            word.compound,
            word.wordsBefore,
            word.wordsAfter,
            this._toSentenceDto(word.sentence),
        ));
    }

    sendLookupDismissRequested(): void {
        this._flutterChannelDataSource.send('onLookupDismissRequested');
    }

    sendReadingAidError(): void {
        this._flutterChannelDataSource.send('onReadingAidError');
    }

    private _toSentenceDto(sentence: LookupSentenceEntity | null): LookupSentenceDto | null {
        return sentence
            && new LookupSentenceDto(sentence.text, sentence.wordStart, sentence.wordLength);
    }
}
