import type { View } from '@foliate/view.js';
import type { FoliateSlotLoadEntity } from './FoliateSlotLoadEntity';
import { FoliateSlotStateEnum } from './FoliateSlotStateEnum';

/**
 * A coordinator-owned `<foliate-view>` instance plus its lifecycle state.
 *
 * [load] is a new {@link FoliateSlotLoadEntity} for each load the coordinator
 * starts in this slot; `null` in a slot it started none in (the view in
 * viewport, a temporary view) and once the slot loses its role (TOC jump,
 * layout change, swap). A load holds on to its `FoliateSlotLoadEntity`; when
 * the slot no longer holds that same object as the work resolves, the result
 * is discarded — preventing a stale preload from transitioning a slot to
 * `READY` after the user has navigated elsewhere.
 */
export class FoliatePreloadSlotEntity {
    constructor(
        public view: View,
        public state: FoliateSlotStateEnum,
        public sectionIndex: number | null,
        public load: FoliateSlotLoadEntity | null,
    ) {}
}
