import { ReadingAidBookScriptEnum } from '../../domain/entities/ReadingAidBookScriptEnum';
import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * `setWordList {script}`: the host serves the Chinese word list of this script
 * from now on, `'hant'` or `'hans'`.
 */
export class ReadingAidWordListDto {
    constructor(readonly script: ReadingAidBookScriptEnum) {}

    /** Null for a code that names no script with a word list. */
    static parse(data: unknown): ReadingAidWordListDto | null {
        const code = new FlutterPayloadDto(data).readNonEmptyStringAt('script');
        const script = [ReadingAidBookScriptEnum.Hant, ReadingAidBookScriptEnum.Hans]
            .find((each) => each === code);
        return script === undefined ? null : new ReadingAidWordListDto(script);
    }
}
