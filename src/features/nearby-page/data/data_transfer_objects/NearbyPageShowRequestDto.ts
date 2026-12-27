import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * `showNearbyPage {requestId, pageOffset}`: Dart asks for the page
 * [pageOffset] pages on from the one in view, negative for one before it.
 */
export class NearbyPageShowRequestDto {
    constructor(
        readonly requestId: string,
        readonly pageOffset: number,
    ) {}

    /** The request [data] holds; null when it is malformed. */
    static parse(data: unknown): NearbyPageShowRequestDto | null {
        const payload = new FlutterPayloadDto(data);
        const requestId = payload.readNonEmptyStringAt('requestId');
        const pageOffset = payload.readNumberAt('pageOffset') ?? 0;
        if (requestId === null || !Number.isInteger(pageOffset) || pageOffset === 0) {
            return null;
        }
        return new NearbyPageShowRequestDto(requestId, pageOffset);
    }
}
