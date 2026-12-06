import type { FoliateNavigationTarget } from './FoliateNavigationTarget';

/** What the paginator's `goTo` takes: a navigation target, and whether to select it. */
export interface FoliateGoToOptions extends FoliateNavigationTarget {
    select?: boolean;
}
