import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import { LookupHighlightExtentEntity } from '../../domain/entities/LookupHighlightExtentEntity';
import type { LookupRectEntity } from '../../domain/entities/LookupRectEntity';
import type { LookupSentenceEntity } from '../../domain/entities/LookupSentenceEntity';
import type { LookupTappedWordEntity } from '../../domain/entities/LookupTappedWordEntity';
import type { LookupHostRepository } from '../../domain/repositories/LookupHostRepository';
import { LookupBookWordDto } from '../data_transfer_objects/LookupBookWordDto';
import { LookupHighlightColorDto } from '../data_transfer_objects/LookupHighlightColorDto';
import { LookupHighlightExtentDto } from '../data_transfer_objects/LookupHighlightExtentDto';
import { LookupInnerWordDto } from '../data_transfer_objects/LookupInnerWordDto';
import { LookupRectDto } from '../data_transfer_objects/LookupRectDto';
import { LookupSentenceDto } from '../data_transfer_objects/LookupSentenceDto';
import { LookupWordTappedDto } from '../data_transfer_objects/LookupWordTappedDto';

/** The lookup's routes on Flutter's channel. */
export class LookupHostRepositoryImpl implements LookupHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenClearLookupHighlight(onClear: () => void): void {
        this._flutterChannelDataSource.register('clearLookupHighlight', () => onClear());
    }

    listenLookupHighlightColor(onColor: (color: string) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setLookupHighlightColor',
            (data) => LookupHighlightColorDto.parse(data),
            (message) => onColor(message.color),
        );
    }

    listenLookupHighlightExtent(onExtent: (extent: LookupHighlightExtentEntity) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setLookupHighlightExtent',
            (data) => LookupHighlightExtentDto.parse(data),
            (extent) => onExtent(new LookupHighlightExtentEntity(
                extent.cfi,
                extent.wordsBefore,
                extent.wordsAfter,
                extent.isCompound,
                extent.innerWordIndex,
            )),
        );
    }

    listenLookUpAgain(onLookUpAgain: () => void): void {
        this._flutterChannelDataSource.register('lookUpAgain', () => onLookUpAgain());
    }

    /**
     * The word, its readings and runs, the words beside it and its sentence are the only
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
            word.words.map((each) => new LookupBookWordDto(each.text, each.forms)),
            word.tappedIndex,
            this._toSentenceDto(word.sentence),
            word.standardForms,
            word.interchangeForms,
            word.innerWords.map((each) => new LookupInnerWordDto(
                each.start,
                each.text,
                each.forms,
                each.readingPerChar,
                each.interchangeForms,
            )),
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
