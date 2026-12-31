import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { PageNumberHostRepository } from '../../domain/repositories/PageNumberHostRepository';
import { PageNumberFontSizeDto } from '../data_transfer_objects/PageNumberFontSizeDto';

/** The page numbers' route on Flutter's channel. */
export class PageNumberHostRepositoryImpl implements PageNumberHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenFontSize(onFontSize: (fontSize: number) => void): void {
        this._flutterChannelDataSource.registerParsed(
            'setPageNumberFontSize',
            (data) => PageNumberFontSizeDto.parse(data),
            (request) => onFontSize(request.fontSize),
        );
    }
}
