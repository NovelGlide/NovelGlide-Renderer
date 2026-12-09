import type { FoliatePositionEntity } from '../entities/FoliatePositionEntity';

/** Hears that the view in viewport relocated. */
export interface FoliatePositionListener {
    /** The view in viewport relocated, before the stale column width is repaired. */
    onPositionChanged(position: FoliatePositionEntity): void;
}
