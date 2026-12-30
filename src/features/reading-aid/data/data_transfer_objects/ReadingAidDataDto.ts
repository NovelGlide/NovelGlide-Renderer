import { ReadingAidNotationEnum } from '../../domain/entities/ReadingAidNotationEnum';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * `setReadingData {zhReadingMode}`: the host serves the reading file of this
 * Chinese notation from now on, `'taiwanZhuyin'` or `'hanyuPinyin'`.
 */
export class ReadingAidDataDto {
    constructor(readonly notation: ReadingAidNotationEnum) {}

    /** Null for a mode that has no reading file. */
    static parse(data: unknown): ReadingAidDataDto | null {
        const zhReadingMode = new FlutterPayloadDto(data).readNonEmptyStringAt('zhReadingMode');
        const notation = [ReadingAidNotationEnum.Zhuyin, ReadingAidNotationEnum.Pinyin]
            .find((each) => each === zhReadingMode);
        return notation === undefined ? null : new ReadingAidDataDto(notation);
    }
}
