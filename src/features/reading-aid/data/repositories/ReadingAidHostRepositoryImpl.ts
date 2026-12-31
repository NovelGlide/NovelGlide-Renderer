import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { ReadingAidBookScriptEnum } from '../../domain/entities/ReadingAidBookScriptEnum';
import type { ReadingAidNotationEnum } from '../../domain/entities/ReadingAidNotationEnum';
import { ReadingAidSettingsEntity } from '../../domain/entities/ReadingAidSettingsEntity';
import type { ReadingAidHostRepository } from '../../domain/repositories/ReadingAidHostRepository';
import { ReadingAidBookScriptDto } from '../data_transfer_objects/ReadingAidBookScriptDto';
import { ReadingAidDataDto } from '../data_transfer_objects/ReadingAidDataDto';
import { ReadingAidSettingsDto } from '../data_transfer_objects/ReadingAidSettingsDto';
import { ReadingAidWordListDto } from '../data_transfer_objects/ReadingAidWordListDto';

/** The reading aid's routes on Flutter's channel. */
export class ReadingAidHostRepositoryImpl implements ReadingAidHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenReadingAid(onSettings: (settings: ReadingAidSettingsEntity) => void): void {
        this._flutterChannelDataSource.register('setReadingAid', (data: unknown) => {
            const settings = ReadingAidSettingsDto.parse(data);
            onSettings(new ReadingAidSettingsEntity(
                settings.isEnabled,
                settings.zhReadingMode,
                settings.language,
                settings.isToneSandhiOn,
            ));
        });
    }

    listenReadingData(onNotation: (notation: ReadingAidNotationEnum) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setReadingData',
            (data) => ReadingAidDataDto.parse(data),
            (message) => onNotation(message.notation),
        );
    }

    listenWordList(onScript: (script: ReadingAidBookScriptEnum) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setWordList',
            (data) => ReadingAidWordListDto.parse(data),
            (message) => onScript(message.script),
        );
    }

    sendBookScript(script: ReadingAidBookScriptEnum): void {
        this._flutterChannelDataSource.send('setBookScript', new ReadingAidBookScriptDto(script));
    }

    /**
     * The content-free error signal: only the route, never a token, a reading or the book's text.
     */
    sendReadingAidError(): void {
        this._flutterChannelDataSource.send('onReadingAidError');
    }

    sendPageMarksRepainted(): void {
        this._flutterChannelDataSource.send('pageMarksRepainted');
    }
}
