import { FlutterPayloadReader } from '../../flutter/runners/FlutterPayloadReader';

/**
 * `narrationFollowCfi {cfi}`: Dart asks for the position [cfi] to be brought
 * on screen.
 */
export class ReadAloudFollowCfiDto {
    constructor(readonly cfi: string) {}

    /** The follow request [data] holds; null when [data] has no non-empty `cfi` string. */
    static parse(data: unknown): ReadAloudFollowCfiDto | null {
        const cfi = new FlutterPayloadReader(data).readNonEmptyStringAt('cfi');
        return cfi === null ? null : new ReadAloudFollowCfiDto(cfi);
    }
}
