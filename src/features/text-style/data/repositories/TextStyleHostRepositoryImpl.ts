import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { TextStyleHostRepository } from '../../domain/repositories/TextStyleHostRepository';

/** The text style's routes on Flutter's channel. */
export class TextStyleHostRepositoryImpl implements TextStyleHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenFontColor(onFontColor: (color: string) => void): void {
        this._flutterChannelDataSource.register('setFontColor', (data: unknown) => onFontColor(data as string));
    }

    listenFontSize(onFontSize: (fontSize: number) => void): void {
        this._flutterChannelDataSource.register('setFontSize', (data: unknown) => onFontSize(data as number));
    }

    listenLineHeight(onLineHeight: (lineHeight: number) => void): void {
        this._flutterChannelDataSource.register('setLineHeight', (data: unknown) => onLineHeight(data as number));
    }

    listenJustified(onJustified: (isJustified: boolean) => void): void {
        this._flutterChannelDataSource.register('setJustified', (data: unknown) => onJustified(data as boolean));
    }
}
