import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';
import type { ScreenReaderPageEntity } from '../../domain/entities/ScreenReaderPageEntity';
import type { ScreenReaderHostRepository } from '../../domain/repositories/ScreenReaderHostRepository';
import { ScreenReaderPageDto } from '../data_transfer_objects/ScreenReaderPageDto';
import { ScreenReaderPagesDto } from '../data_transfer_objects/ScreenReaderPagesDto';

/** The screen reader's routes on Flutter's channel. */
export class ScreenReaderHostRepositoryImpl implements ScreenReaderHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenScreenReaderOn(onChanged: (isOn: boolean) => void): void {
        this._flutterChannelDataSource.register(
            'setScreenReaderOn',
            (data) => onChanged(new FlutterPayloadDto(data).isTrueAt('isOn')),
        );
    }

    listenPiecePress(onPressed: (key: string) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'pressScreenReaderPiece',
            (data) => new FlutterPayloadDto(data).readNonEmptyStringAt('key'),
            onPressed,
        );
    }

    sendPages(pages: readonly ScreenReaderPageEntity[]): void {
        this._flutterChannelDataSource.send('screenReaderPages', new ScreenReaderPagesDto(
            pages.map((page) => ScreenReaderPageDto.fromEntity(page)),
        ));
    }
}
