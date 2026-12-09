import { ReadAloudElementRangesRequestEntity } from '../../domain/entities/ReadAloudElementRangesRequestEntity';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * `readAloudElementRanges {requestId, sectionHref, elementIds}`: Dart asks
 * where the read text of each element [elementIds] names lies in the section
 * [sectionHref] names, the section on screen or not.
 */
export class ReadAloudElementRangesRequestDto {
    constructor(
        readonly requestId: string,
        readonly sectionHref: string,
        readonly elementIds: readonly string[],
    ) {}

    /** The request [data] holds; null when it is malformed. */
    static parse(data: unknown): ReadAloudElementRangesRequestDto | null {
        const payload = new FlutterPayloadDto(data);
        const requestId = payload.readNonEmptyStringAt('requestId');
        const sectionHref = payload.readNonEmptyStringAt('sectionHref');
        const elementIds = payload.readNonEmptyStringListAt('elementIds');
        if (requestId === null || sectionHref === null || elementIds === null) {
            return null;
        }
        return new ReadAloudElementRangesRequestDto(requestId, sectionHref, elementIds);
    }

    /** The request as the domain reads it. */
    toEntity(): ReadAloudElementRangesRequestEntity {
        return new ReadAloudElementRangesRequestEntity(
            this.requestId,
            this.sectionHref,
            this.elementIds,
        );
    }
}
