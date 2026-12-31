import { ReadAloudHighlightEntity } from '../../domain/entities/ReadAloudHighlightEntity';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * `readAloudHighlight {startCfi, endCfi, elementId?, readFromCfi?}`: Dart asks for the
 * sentence from [startCfi], the position of its first character, to
 * [endCfi], the place after its last, to be highlighted. With [elementId]
 * the recorded voice reads it, and the whole element of that id in the
 * sentence's section is marked instead. With [readFromCfi] the voice starts
 * there rather than at the start of what is marked, so the page is brought
 * there.
 */
export class ReadAloudHighlightDto {
    constructor(
        readonly startCfi: string,
        readonly endCfi: string,
        readonly elementId: string | null,
        readonly readFromCfi: string | null,
    ) {}

    /**
     * The highlight [data] holds; null when it is malformed. An `elementId`
     * or a `readFromCfi` left out and one sent as null mean the same, that
     * there is none: Dart writes a nullable field either way.
     */
    static parse(data: unknown): ReadAloudHighlightDto | null {
        const payload = new FlutterPayloadDto(data);
        const startCfi = payload.readNonEmptyStringAt('startCfi');
        const endCfi = payload.readNonEmptyStringAt('endCfi');
        const elementId = payload.readNonEmptyStringAt('elementId');
        const readFromCfi = payload.readNonEmptyStringAt('readFromCfi');
        if (startCfi === null || endCfi === null) {
            return null;
        }
        if (elementId === null && !payload.isMissingOrNullAt('elementId')) {
            return null;
        }
        if (readFromCfi === null && !payload.isMissingOrNullAt('readFromCfi')) {
            return null;
        }
        return new ReadAloudHighlightDto(startCfi, endCfi, elementId, readFromCfi);
    }

    /** The request as the domain reads it. */
    toEntity(): ReadAloudHighlightEntity {
        return new ReadAloudHighlightEntity(
            this.startCfi,
            this.endCfi,
            this.elementId,
            this.readFromCfi,
        );
    }
}
