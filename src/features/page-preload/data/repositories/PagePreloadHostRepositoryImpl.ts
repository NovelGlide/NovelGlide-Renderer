import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';
import type { PagePreloadHostRepository } from '../../domain/repositories/PagePreloadHostRepository';
import { PagePreloadHiddenDto } from '../data_transfer_objects/PagePreloadHiddenDto';
import { PagePreloadShownDto } from '../data_transfer_objects/PagePreloadShownDto';
import { PagePreloadShowRequestDto } from '../data_transfer_objects/PagePreloadShowRequestDto';

/** The preloaded pages' routes on Flutter's channel. */
export class PagePreloadHostRepositoryImpl implements PagePreloadHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenShowPreloadedPage(
        onShow: (requestId: string, pageOffset: number) => Promise<void>,
    ): void {
        this._flutterChannelDataSource.registerParsed(
            'showPreloadedPage',
            (data) => PagePreloadShowRequestDto.parse(data),
            (request) => onShow(request.requestId, request.pageOffset),
        );
    }

    listenHidePreloadedPage(onHide: (requestId: string) => Promise<void>): void {
        this._flutterChannelDataSource.registerParsed(
            'hidePreloadedPage',
            (data) => new FlutterPayloadDto(data).readNonEmptyStringAt('requestId'),
            (requestId) => onHide(requestId),
        );
    }

    sendPreloadedPageShown(requestId: string, cfi: string, chapterCurrentPage: number): void {
        this._flutterChannelDataSource
            .send('preloadedPageShown', new PagePreloadShownDto(requestId, cfi, chapterCurrentPage));
    }

    sendPreloadedPageMissing(requestId: string): void {
        this._flutterChannelDataSource
            .send('preloadedPageShown', new PagePreloadShownDto(requestId, null, null));
    }

    sendPreloadedPageHidden(requestId: string): void {
        this._flutterChannelDataSource
            .send('preloadedPageHidden', new PagePreloadHiddenDto(requestId));
    }
}
