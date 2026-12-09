import { ReadAloudOffsetInRangeRequestEntity } from '../../domain/entities/ReadAloudOffsetInRangeRequestEntity';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * `readAloudOffsetInRange {requestId, sectionHref, startCfi, endCfi, cfi}`:
 * Dart asks how many read characters of the section [sectionHref] names lie
 * from [startCfi] up to [cfi], counting none past [endCfi].
 */
export class ReadAloudOffsetInRangeRequestDto {
    constructor(
        readonly requestId: string,
        readonly sectionHref: string,
        readonly startCfi: string,
        readonly endCfi: string,
        readonly cfi: string,
    ) {}

    /** The request [data] holds; null when it is malformed. */
    static parse(data: unknown): ReadAloudOffsetInRangeRequestDto | null {
        const payload = new FlutterPayloadDto(data);
        const requestId = payload.readNonEmptyStringAt('requestId');
        const sectionHref = payload.readNonEmptyStringAt('sectionHref');
        const startCfi = payload.readNonEmptyStringAt('startCfi');
        const endCfi = payload.readNonEmptyStringAt('endCfi');
        const cfi = payload.readNonEmptyStringAt('cfi');
        if (requestId === null || sectionHref === null
            || startCfi === null || endCfi === null || cfi === null) {
            return null;
        }
        return new ReadAloudOffsetInRangeRequestDto(requestId, sectionHref, startCfi, endCfi, cfi);
    }

    /** The request as the domain reads it. */
    toEntity(): ReadAloudOffsetInRangeRequestEntity {
        return new ReadAloudOffsetInRangeRequestEntity(
            this.requestId,
            this.sectionHref,
            this.startCfi,
            this.endCfi,
            this.cfi,
        );
    }
}
