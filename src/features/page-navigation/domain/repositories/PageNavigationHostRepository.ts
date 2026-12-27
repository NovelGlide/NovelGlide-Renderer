import type { PageNavigationHostListener } from './PageNavigationHostListener';

/**
 * What Flutter asks of page navigation, and what it is told back. `nextPage`
 * and `prevPage` are in reading order: Flutter works out which one a tap on
 * the left or the right means.
 */
export interface PageNavigationHostRepository {
    /** Tells [listener] each `prevPage`, `nextPage`, `goto` and `setGestureEnabled`. */
    listenPageNavigation(listener: PageNavigationHostListener): void;

    /** Tells Flutter that the place it asked for could not be reached. */
    sendNavigationFailed(): void;

    /** Tells Flutter that a tapped link is taking the reader to another place. */
    sendLinkJumpStarted(): void;

    /** Tells Flutter that a jump, its own or a tapped link's, is over, wherever it ended. */
    sendJumpEnded(): void;
}
