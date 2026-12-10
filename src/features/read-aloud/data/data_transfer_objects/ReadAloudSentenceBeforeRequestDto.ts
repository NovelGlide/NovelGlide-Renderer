import { ReadAloudSentenceBeforeRequestEntity } from '../../domain/entities/ReadAloudSentenceBeforeRequestEntity';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * `readAloudSentenceBefore {requestId, sectionHref, cfi}`: Dart asks for the
 * sentence of the section [sectionHref] names that comes before [cfi], or for
 * the section's last sentence when [cfi] is null.
 */
export class ReadAloudSentenceBeforeRequestDto {
    constructor(
        readonly requestId: string,
        readonly sectionHref: string,
        readonly cfi: string | null,
    ) {}

    /** The request [data] holds; null when it is malformed. */
    static parse(data: unknown): ReadAloudSentenceBeforeRequestDto | null {
        const payload = new FlutterPayloadDto(data);
        const requestId = payload.readNonEmptyStringAt('requestId');
        const sectionHref = payload.readNonEmptyStringAt('sectionHref');
        const cfi = payload.readNonEmptyStringAt('cfi');
        if (requestId === null || sectionHref === null || (cfi === null && !payload.isNullAt('cfi'))) {
            return null;
        }
        return new ReadAloudSentenceBeforeRequestDto(requestId, sectionHref, cfi);
    }

    /** The request as the domain reads it. */
    toEntity(): ReadAloudSentenceBeforeRequestEntity {
        return new ReadAloudSentenceBeforeRequestEntity(this.requestId, this.sectionHref, this.cfi);
    }
}
