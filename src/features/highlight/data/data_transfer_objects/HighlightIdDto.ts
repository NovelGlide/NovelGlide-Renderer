import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/** `removeHighlight {id}` and `pickHighlight {id}`: the highlight Dart means by its [id]. */
export class HighlightIdDto {
    constructor(readonly id: string) {}

    /** The request [data] holds; null when it is no object or its `id` is no string. */
    static parse(data: unknown): HighlightIdDto | null {
        const id = new FlutterPayloadDto(data).readStringAt('id');
        return id === null ? null : new HighlightIdDto(id);
    }
}
