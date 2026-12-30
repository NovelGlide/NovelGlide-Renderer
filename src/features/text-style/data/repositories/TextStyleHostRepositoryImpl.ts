import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { TextStyleHostRepository } from '../../domain/repositories/TextStyleHostRepository';
import { TextStyleFontColorDto } from '../data_transfer_objects/TextStyleFontColorDto';
import { TextStyleFontSizeDto } from '../data_transfer_objects/TextStyleFontSizeDto';
import { TextStyleJustifiedDto } from '../data_transfer_objects/TextStyleJustifiedDto';
import { TextStyleMinLineHeightScaleDto } from '../data_transfer_objects/TextStyleMinLineHeightScaleDto';
import { TextStyleLineHeightScaleDto } from '../data_transfer_objects/TextStyleLineHeightScaleDto';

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

    listenLineHeightScale(onLineHeightScale: (lineHeightScale: number) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setLineHeightScale',
            (data) => TextStyleLineHeightScaleDto.parse(data),
            (message) => onLineHeightScale(message.lineHeightScale),
        );
    }

    listenJustified(onJustified: (isJustified: boolean) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setJustified',
            (data) => TextStyleJustifiedDto.parse(data),
            (message) => onJustified(message.isJustified),
        );
    }

    sendMinLineHeightScale(minLineHeightScale: number): void {
        this._flutterChannelDataSource.send(
            'setMinLineHeightScale', new TextStyleMinLineHeightScaleDto(minLineHeightScale),
        );
    }
}
