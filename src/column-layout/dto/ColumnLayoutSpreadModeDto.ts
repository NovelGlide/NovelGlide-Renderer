import { ColumnLayoutSpreadModeEnum } from '../entities/ColumnLayoutSpreadModeEnum';
import { FlutterPayloadReader } from '../../flutter/runners/FlutterPayloadReader';

/**
 * `setSpreadMode {mode}`: how many pages the reader shows side by side. Only
 * `'spread'` is Spread; any other mode is Single.
 */
export class ColumnLayoutSpreadModeDto {
    constructor(readonly mode: ColumnLayoutSpreadModeEnum) {}

    /** The request [data] holds; null when [data] is no object. */
    static parse(data: unknown): ColumnLayoutSpreadModeDto | null {
        const payload = new FlutterPayloadReader(data);
        if (!payload.isObject) {
            return null;
        }
        return new ColumnLayoutSpreadModeDto(
            payload.readStringAt('mode') === ColumnLayoutSpreadModeEnum.Spread
                ? ColumnLayoutSpreadModeEnum.Spread
                : ColumnLayoutSpreadModeEnum.Single,
        );
    }
}
