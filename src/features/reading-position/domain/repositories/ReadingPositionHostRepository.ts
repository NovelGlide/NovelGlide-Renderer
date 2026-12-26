import type { ReadingPositionStateEntity } from '../entities/ReadingPositionStateEntity';

/** What Flutter is told of where the reader is. */
export interface ReadingPositionHostRepository {
    /** Tells Flutter whether the book reads in vertical-rl. */
    sendWritingMode(isVerticalRl: boolean): void;

    /** Tells Flutter where the view in viewport is. */
    sendState(state: ReadingPositionStateEntity): void;

    /** Tells Flutter the navigation to [cfi] landed. */
    sendNavigationLanded(cfi: string): void;

    /** Tells Flutter a re-layout settled. */
    sendLayoutSettled(): void;
}
