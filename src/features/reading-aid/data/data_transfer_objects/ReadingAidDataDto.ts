import { ReadingAidNotationEnum } from '../../domain/entities/ReadingAidNotationEnum';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * `setReadingData {notation}`: the host serves the reading file of this notation
 * from now on, `'taiwanZhuyin'`, `'hanyuPinyin'` or `'furigana'`.
 */
export class ReadingAidDataDto {
    constructor(readonly notation: ReadingAidNotationEnum) {}

    /** Null for a code that names no notation. */
    static parse(data: unknown): ReadingAidDataDto | null {
        const code = new FlutterPayloadDto(data).readNonEmptyStringAt('notation');
        const notation = Object.values(ReadingAidNotationEnum).find((each) => each === code);
        return notation === undefined ? null : new ReadingAidDataDto(notation);
    }
}
