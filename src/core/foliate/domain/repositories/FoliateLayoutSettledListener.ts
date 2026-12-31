import type { FoliateViewportSizeEntity } from '../entities/FoliateViewportSizeEntity';

/** Hears that a re-layout settled. */
export interface FoliateLayoutSettledListener {
    /**
     * The page is laid out again, for a window of [viewportSize]; resolves
     * once the listener is done.
     */
    onLayoutSettledAsync(viewportSize: FoliateViewportSizeEntity): Promise<void>;
}
