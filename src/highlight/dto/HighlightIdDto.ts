import { FlutterPayloadReader } from '../../flutter/runners/FlutterPayloadReader';

/** `removeHighlight {id}`: Dart asks for the highlight [id] names to be removed. */
export class HighlightIdDto {
    constructor(readonly id: string) {}

    /** The request [data] holds; null when it is no object or its `id` is no string. */
    static parse(data: unknown): HighlightIdDto | null {
        const id = new FlutterPayloadReader(data).readStringAt('id');
        return id === null ? null : new HighlightIdDto(id);
    }
}
