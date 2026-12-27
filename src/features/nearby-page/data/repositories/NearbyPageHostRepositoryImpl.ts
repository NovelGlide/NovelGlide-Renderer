import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';
import type { NearbyPageHostRepository } from '../../domain/repositories/NearbyPageHostRepository';
import { NearbyPageHiddenDto } from '../data_transfer_objects/NearbyPageHiddenDto';
import { NearbyPageShownDto } from '../data_transfer_objects/NearbyPageShownDto';
import { NearbyPageShowRequestDto } from '../data_transfer_objects/NearbyPageShowRequestDto';

/** The nearby pages' routes on Flutter's channel; a payload that cannot be read is dropped. */
export class NearbyPageHostRepositoryImpl implements NearbyPageHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenShowNearbyPage(onShow: (requestId: string, pageOffset: number) => Promise<void>): void {
        this._flutterChannelDataSource.register('showNearbyPage', async (data: unknown) => {
            const request = NearbyPageShowRequestDto.parse(data);
            if (request === null) {
                console.warn('showNearbyPage: malformed payload');
                return;
            }
            await onShow(request.requestId, request.pageOffset);
        });
    }

    listenHideNearbyPage(onHide: (requestId: string) => Promise<void>): void {
        this._flutterChannelDataSource.register('hideNearbyPage', async (data: unknown) => {
            const requestId = new FlutterPayloadDto(data).readNonEmptyStringAt('requestId');
            if (requestId === null) {
                console.warn('hideNearbyPage: malformed payload');
                return;
            }
            await onHide(requestId);
        });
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
