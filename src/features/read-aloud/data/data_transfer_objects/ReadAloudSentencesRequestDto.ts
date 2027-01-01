import { ReadAloudSentencesRequestEntity } from '../../domain/entities/ReadAloudSentencesRequestEntity';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * `readAloudSentences {requestId, sectionHref, cfi, count, withReadings}`: Dart asks for up
 * to [count] sentences of the section [sectionHref] names, from the first read
 * character not before [cfi], or from its first sentence when [cfi] is null;
 * [withReadings] when a voice that can be told readings reads them, which a
 * message without it does not ask for.
 */
export class ReadAloudSentencesRequestDto {
    constructor(
        readonly requestId: string,
        readonly sectionHref: string,
        readonly cfi: string | null,
        readonly count: number,
        readonly withReadings: boolean,
    ) {}

    /** The request [data] holds; null when it is malformed. */
    static parse(data: unknown): ReadAloudSentencesRequestDto | null {
        const payload = new FlutterPayloadDto(data);
        const requestId = payload.readNonEmptyStringAt('requestId');
        const sectionHref = payload.readNonEmptyStringAt('sectionHref');
        const cfi = payload.readNonEmptyStringAt('cfi');
        const count = payload.readPositiveIntegerAt('count');
        if (requestId === null || sectionHref === null || count === null
            || (cfi === null && !payload.isNullAt('cfi'))) {
            return null;
        }
        return new ReadAloudSentencesRequestDto(
            requestId,
            sectionHref,
            cfi,
            count,
            payload.isTrueAt('withReadings'),
        );
    }

    /** The request as the domain reads it. */
    toEntity(): ReadAloudSentencesRequestEntity {
        return new ReadAloudSentencesRequestEntity(
            this.requestId,
            this.sectionHref,
            this.cfi,
            this.count,
            this.withReadings,
        );
    }
}
