import { FlutterPayloadDto } from '../../../../core/flutter/data/data_transfer_objects/FlutterPayloadDto';

/**
 * `setMaxInlineSize {pixels}`: the column width limit, in CSS pixels. Whether
 * [pixels] is a sensible width is for `ColumnLayoutService` to judge; 0, a
 * negative number and `NaN` are read as they are.
 */
export class ColumnLayoutMaxInlineSizeDto {
    constructor(readonly pixels: number) {}

    /** The request [data] holds; null when [data] has no number `pixels`. */
    static parse(data: unknown): ColumnLayoutMaxInlineSizeDto | null {
        const pixels = new FlutterPayloadDto(data).readNumberAt('pixels');
        return pixels === null ? null : new ColumnLayoutMaxInlineSizeDto(pixels);
    }
}
