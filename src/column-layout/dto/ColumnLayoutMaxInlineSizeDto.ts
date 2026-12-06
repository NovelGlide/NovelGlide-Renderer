import { FlutterPayloadReader } from '../../flutter/runners/FlutterPayloadReader';

/**
 * `setMaxInlineSize {pixels}`: the column width limit, in CSS pixels. Whether
 * [pixels] is a sensible width is for `ColumnLayoutService` to judge; 0, a
 * negative number and `NaN` are read as they are.
 */
export class ColumnLayoutMaxInlineSizeDto {
    constructor(readonly pixels: number) {}

    /** The request [data] holds; null when [data] has no number `pixels`. */
    static parse(data: unknown): ColumnLayoutMaxInlineSizeDto | null {
        const pixels = new FlutterPayloadReader(data).readNumberAt('pixels');
        return pixels === null ? null : new ColumnLayoutMaxInlineSizeDto(pixels);
    }
}
