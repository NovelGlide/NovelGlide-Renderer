import type { FoliatePreloadDataSource } from '@src/core/foliate/data/data_sources/FoliatePreloadDataSource';
import type { FoliateSlotStateEnum } from '@src/core/foliate/domain/entities/FoliateSlotStateEnum';

// The page has no use for a slot's state outside the coordinator, so the tests
// read its private slots rather than have it offer them.

/** The state of the slot that holds the section after the one in view. */
export function readNextSlotState(coordinator: FoliatePreloadDataSource): FoliateSlotStateEnum {
    return coordinator['_nextSlot'].state;
}

/** The state of the slot that holds the section before the one in view. */
export function readPrevSlotState(coordinator: FoliatePreloadDataSource): FoliateSlotStateEnum {
    return coordinator['_prevSlot'].state;
}
