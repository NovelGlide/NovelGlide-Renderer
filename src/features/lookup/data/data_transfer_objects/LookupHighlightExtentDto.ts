import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * `setLookupHighlightExtent {cfi, wordsBefore, wordsAfter, isCompound}`: how
 * many words around the one tapped at [cfi] its highlight covers, and whether
 * it covers the whole hyphenated word.
 */
export class LookupHighlightExtentDto {
    constructor(
        readonly cfi: string,
        readonly wordsBefore: number,
        readonly wordsAfter: number,
        readonly isCompound: boolean,
    ) {}

    /** The extent [data] holds; null when a field is missing or of another type. */
    static parse(data: unknown): LookupHighlightExtentDto | null {
        const payload = new FlutterPayloadDto(data);
        const cfi = payload.readStringAt('cfi');
        const wordsBefore = payload.readNumberAt('wordsBefore');
        const wordsAfter = payload.readNumberAt('wordsAfter');
        const isCompound = payload.isTrueAt('isCompound');
        if (cfi === null || wordsBefore === null || wordsAfter === null
            || (!isCompound && !payload.isFalseAt('isCompound'))) {
            return null;
        }
        return new LookupHighlightExtentDto(cfi, wordsBefore, wordsAfter, isCompound);
    }
}
