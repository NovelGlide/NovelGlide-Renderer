import type { ColumnLayoutSpreadModeEnum } from '../entities/ColumnLayoutSpreadModeEnum';

/** What Flutter asks of the column layout. */
export interface ColumnLayoutHostRepository {
    /** Hands [onSpreadMode] each layout mode Flutter's `setSpreadMode` names. */
    listenSpreadMode(onSpreadMode: (mode: ColumnLayoutSpreadModeEnum) => void): void;

    /**
     * Hands [onMaxInlineSize] each column width limit Flutter's `setMaxInlineSize` sends, as sent.
     */
    listenMaxInlineSize(onMaxInlineSize: (pixels: number) => void): void;
}
