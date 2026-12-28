import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { TextMarkHostRepository } from '../../domain/repositories/TextMarkHostRepository';
import { TextMarkColorDto } from '../data_transfer_objects/TextMarkColorDto';

/** The marks' routes on Flutter's channel. */
export class TextMarkHostRepositoryImpl implements TextMarkHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenPageColor(onPageColor: (color: string) => void): void {
        this._listenColor('setPageColor', onPageColor);
    }

    listenOutlineColor(onOutlineColor: (color: string) => void): void {
        this._listenColor('setMarkOutlineColor', onOutlineColor);
    }

    private _listenColor(route: string, onColor: (color: string) => void): void {
        this._flutterChannelDataSource.registerParsed(
            route,
            (data) => TextMarkColorDto.parse(data),
            (message) => onColor(message.color),
        );
    }
}
