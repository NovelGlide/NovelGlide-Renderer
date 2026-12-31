import type { FoliateViewportSizeEntity } from '../../../../core/foliate/domain/entities/FoliateViewportSizeEntity';
import type { ReadingPositionStateEntity } from '../entities/ReadingPositionStateEntity';

/** What Flutter is told of where the reader is. */
export interface ReadingPositionHostRepository {
    /** Tells Flutter whether the book reads in vertical-rl. */
    sendWritingMode(isVerticalRl: boolean): void;

    /** Tells Flutter where the view in viewport is. */
    sendState(state: ReadingPositionStateEntity): void;

    /** Tells Flutter a navigation is over, with the page at [cfi] in view. */
    sendNavigationLanded(cfi: string): void;

    /** Tells Flutter a re-layout for a window of [viewportSize] settled. */
    sendLayoutSettled(viewportSize: FoliateViewportSizeEntity): void;
}
