import { ColumnLayoutMaxInlineSizeDto } from './dto/ColumnLayoutMaxInlineSizeDto';
import { ColumnLayoutSpreadModeDto } from './dto/ColumnLayoutSpreadModeDto';
import { ColumnLayoutSpreadModeEnum } from './entities/ColumnLayoutSpreadModeEnum';
import type { FlutterChannel } from '../flutter/FlutterChannel';
import { SINGLE_COLUMN_COUNT, SPREAD_COLUMN_COUNT } from '../foliate/FoliateBridge';
import type { FoliateBridge } from '../foliate/FoliateBridge';

/** What the container hands a `ColumnLayoutService`. */
export interface ColumnLayoutServiceDependencies {
    readonly flutterChannel: FlutterChannel;
    readonly foliateBridge: FoliateBridge;
}

/**
 * The page's column layout: Flutter's `setSpreadMode` and `setMaxInlineSize`
 * routes. It keeps the layout mode and the column width limit last applied,
 * refuses a bad value and a repeated one, and hands the bridge a column count
 * and a pixel width.
 */
export class ColumnLayoutService {
    private readonly _flutterChannel: FlutterChannel;
    private readonly _foliateBridge: FoliateBridge;

    private _spreadMode: ColumnLayoutSpreadModeEnum = ColumnLayoutSpreadModeEnum.Single;

    /**
     * The pixel value last applied; null until the first one. The paginator
     * attribute is only its output.
     */
    private _maxInlineSize: number | null = null;

    constructor({ flutterChannel, foliateBridge }: ColumnLayoutServiceDependencies) {
        this._flutterChannel = flutterChannel;
        this._foliateBridge = foliateBridge;

        this._flutterChannel.register('setSpreadMode', this._onSetSpreadMode.bind(this));
        this._flutterChannel.register('setMaxInlineSize', this._onSetMaxInlineSize.bind(this));
    }

    /**
     * Switches between single-column and dual-column (spread) layout. The
     * paginator falls back to a single column when the container is narrower
     * than the column width limit, so `spread` is an upper-bound hint, not a
     * guarantee: Flutter must use the actual column count `setState` reports
     * for page progress arithmetic rather than trust the requested mode.
     */
    private _onSetSpreadMode(data: unknown): void {
        const request = ColumnLayoutSpreadModeDto.parse(data);
        if (request === null) {
            return;
        }
        const { mode } = request;
        if (mode === this._spreadMode) {
            return;
        }
        this._spreadMode = mode;
        const columnCount = mode === ColumnLayoutSpreadModeEnum.Spread
            ? SPREAD_COLUMN_COUNT
            : SINGLE_COLUMN_COUNT;
        console.log(`[SpreadMode] setting max-column-count=${columnCount}`);
        this._foliateBridge.setMaxColumnCount(columnCount);
    }

    /**
     * Pins the column width limit to a Flutter-owned pixel value. Flutter
     * sends it once at startup (before the first navigation) so the
     * `canSpread` capability bit in `setState` is computed against a known,
     * Flutter-controlled threshold rather than foliate's built-in default
     * (720 px). A repeated value does not re-lay out the page.
     */
    private _onSetMaxInlineSize(data: unknown): void {
        const request = ColumnLayoutMaxInlineSizeDto.parse(data);
        if (request === null) {
            return;
        }
        const { pixels } = request;
        if (!Number.isFinite(pixels) || pixels <= 0) {
            console.warn(`[MaxInlineSize] invalid pixels: ${pixels}`);
            return;
        }
        if (pixels === this._maxInlineSize) {
            return;
        }
        this._maxInlineSize = pixels;
        this._foliateBridge.setMaxInlineSize(pixels);
        console.log(`[MaxInlineSize] set max-inline-size=${pixels}`);
    }
}
