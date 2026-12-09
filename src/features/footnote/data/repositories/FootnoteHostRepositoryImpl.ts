import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { FootnoteHostRepository } from '../../domain/repositories/FootnoteHostRepository';
import { FootnoteClickDto } from '../data_transfer_objects/FootnoteClickDto';
import { FootnoteContentDto } from '../data_transfer_objects/FootnoteContentDto';
import { FootnoteContentFailedDto } from '../data_transfer_objects/FootnoteContentFailedDto';

/** What the container hands a `FootnoteHostRepositoryImpl`. */
export interface FootnoteHostRepositoryImplDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
}

/** The footnote sheet's messages on Flutter's channel. */
export class FootnoteHostRepositoryImpl implements FootnoteHostRepository {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    constructor({ flutterChannelDataSource }: FootnoteHostRepositoryImplDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
    }

    sendFootnoteClick(href: string): void {
        this._flutterChannelDataSource.send('footnoteClick', new FootnoteClickDto(href));
    }

    sendFootnoteContent(href: string, text: string, isTargetOnPage: boolean): void {
        this._flutterChannelDataSource.send('footnoteContent', new FootnoteContentDto(href, text, isTargetOnPage));
    }

    sendFootnoteContentFailed(href: string): void {
        this._flutterChannelDataSource.send('footnoteContentFailed', new FootnoteContentFailedDto(href));
    }
}
