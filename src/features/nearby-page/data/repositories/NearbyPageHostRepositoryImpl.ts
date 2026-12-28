import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';
import type { NearbyPageHostRepository } from '../../domain/repositories/NearbyPageHostRepository';
import { NearbyPageHiddenDto } from '../data_transfer_objects/NearbyPageHiddenDto';
import { NearbyPageShownDto } from '../data_transfer_objects/NearbyPageShownDto';
import { NearbyPageShowRequestDto } from '../data_transfer_objects/NearbyPageShowRequestDto';

/** The nearby pages' routes on Flutter's channel. */
export class NearbyPageHostRepositoryImpl implements NearbyPageHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenShowNearbyPage(onShow: (requestId: string, pageOffset: number) => Promise<void>): void {
        this._flutterChannelDataSource.registerParsed(
            'showNearbyPage',
            (data) => NearbyPageShowRequestDto.parse(data),
            (request) => onShow(request.requestId, request.pageOffset),
        );
    }

    listenHideNearbyPage(onHide: (requestId: string) => Promise<void>): void {
        this._flutterChannelDataSource.registerParsed(
            'hideNearbyPage',
            (data) => new FlutterPayloadDto(data).readNonEmptyStringAt('requestId'),
            (requestId) => onHide(requestId),
        );
    }

    sendNearbyPageShown(requestId: string, cfi: string, chapterCurrentPage: number): void {
        this._flutterChannelDataSource
            .send('nearbyPageShown', new NearbyPageShownDto(requestId, cfi, chapterCurrentPage));
    }

    sendNearbyPageMissing(requestId: string): void {
        this._flutterChannelDataSource
            .send('nearbyPageShown', new NearbyPageShownDto(requestId, null, null));
    }

    sendNearbyPageHidden(requestId: string): void {
        this._flutterChannelDataSource
            .send('nearbyPageHidden', new NearbyPageHiddenDto(requestId));
    }
}
