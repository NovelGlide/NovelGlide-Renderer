import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * One highlight: its [id], where it starts, [cfi], and ends, [endCfi], its
 * [color] and its [style]. Used by `addHighlight` and `updateHighlight`, and
 * by each entry of `loadHighlights`.
 */
export class HighlightDto {
    constructor(
        readonly id: string,
        readonly cfi: string,
        readonly endCfi: string,
        readonly color: string,
        readonly style: string,
    ) {}

    /**
     * The highlight [data] holds; null when it is no object or one of its five
     * fields is no string. Only the type is checked: an empty `id` is one.
     */
    static parse(data: unknown): HighlightDto | null {
        const payload = new FlutterPayloadDto(data);
        const id = payload.readStringAt('id');
        const cfi = payload.readStringAt('cfi');
        const endCfi = payload.readStringAt('endCfi');
        const color = payload.readStringAt('color');
        const style = payload.readStringAt('style');
        if (id === null || cfi === null || endCfi === null || color === null || style === null) {
            return null;
        }
        return new HighlightDto(id, cfi, endCfi, color, style);
    }
}
