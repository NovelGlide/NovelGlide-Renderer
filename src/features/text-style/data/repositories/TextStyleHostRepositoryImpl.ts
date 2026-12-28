import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { TextStyleHostRepository } from '../../domain/repositories/TextStyleHostRepository';
import { TextStyleFontColorDto } from '../data_transfer_objects/TextStyleFontColorDto';
import { TextStyleFontSizeDto } from '../data_transfer_objects/TextStyleFontSizeDto';
import { TextStyleJustifiedDto } from '../data_transfer_objects/TextStyleJustifiedDto';
import { TextStyleLineHeightDto } from '../data_transfer_objects/TextStyleLineHeightDto';

/** The text style's routes on Flutter's channel. */
export class TextStyleHostRepositoryImpl implements TextStyleHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenFontColor(onFontColor: (color: string) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setFontColor',
            (data) => TextStyleFontColorDto.parse(data),
            (message) => onFontColor(message.color),
        );
    }

    listenFontSize(onFontSize: (fontSize: number) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setFontSize',
            (data) => TextStyleFontSizeDto.parse(data),
            (message) => onFontSize(message.fontSize),
        );
    }

    listenLineHeight(onLineHeight: (lineHeight: number) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setLineHeight',
            (data) => TextStyleLineHeightDto.parse(data),
            (message) => onLineHeight(message.lineHeight),
        );
    }

    listenJustified(onJustified: (isJustified: boolean) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setJustified',
            (data) => TextStyleJustifiedDto.parse(data),
            (message) => onJustified(message.isJustified),
        );
    }
}
