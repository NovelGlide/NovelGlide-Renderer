import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { ReadingAidBookScriptEnum } from '../../domain/entities/ReadingAidBookScriptEnum';
import { ReadingAidSettingsEntity } from '../../domain/entities/ReadingAidSettingsEntity';
import type { ReadingAidHostRepository } from '../../domain/repositories/ReadingAidHostRepository';
import { ReadingAidBookScriptDto } from '../data_transfer_objects/ReadingAidBookScriptDto';
import { ReadingAidSettingsDto } from '../data_transfer_objects/ReadingAidSettingsDto';

/** What the container hands a `ReadingAidHostRepositoryImpl`. */
export interface ReadingAidHostRepositoryImplDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
}

/** The reading aid's routes on Flutter's channel. */
export class ReadingAidHostRepositoryImpl implements ReadingAidHostRepository {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    constructor({ flutterChannelDataSource }: ReadingAidHostRepositoryImplDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
    }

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

    sendBookScript(script: ReadingAidBookScriptEnum): void {
        this._flutterChannelDataSource.send('setBookScript', new ReadingAidBookScriptDto(script));
    }

    /**
     * The content-free error signal: only the route, never a token, a reading or the book's text.
     */
    sendReadingAidError(): void {
        this._flutterChannelDataSource.send('onReadingAidError');
    }
}
