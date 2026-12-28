import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { ReadingAidFuriganaRunEntity } from '../../../reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import type { FootnoteHostRepository } from '../../domain/repositories/FootnoteHostRepository';
import { FootnoteClickDto } from '../data_transfer_objects/FootnoteClickDto';
import { FootnoteContentDto } from '../data_transfer_objects/FootnoteContentDto';
import { FootnoteContentFailedDto } from '../data_transfer_objects/FootnoteContentFailedDto';

/** The footnote sheet's messages on Flutter's channel. */
export class FootnoteHostRepositoryImpl implements FootnoteHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    sendFootnoteClick(href: string): void {
        this._flutterChannelDataSource.send('footnoteClick', new FootnoteClickDto(href));
    }

    sendFootnoteContent(
        href: string,
        runs: readonly ReadingAidFuriganaRunEntity[],
        isTargetOnPage: boolean,
    ): void {
        this._flutterChannelDataSource.send('footnoteContent', new FootnoteContentDto(href, runs, isTargetOnPage));
    }

    sendFootnoteContentFailed(href: string): void {
        this._flutterChannelDataSource.send('footnoteContentFailed', new FootnoteContentFailedDto(href));
    }
}
