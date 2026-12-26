/** What Flutter asks of page navigation, and what it is told back. */
export interface PageNavigationHostRepository {
    /** Calls [onPrevPage] on each `prevPage`. */
    listenPrevPage(onPrevPage: () => Promise<void>): void;

    /** Calls [onNextPage] on each `nextPage`. */
    listenNextPage(onNextPage: () => Promise<void>): void;

    /** Hands [onGoto] the destination of each `goto` (a CFI, a fraction or an href). */
    listenGoto(onGoto: (destination: string) => Promise<void>): void;

    /** Hands [onGestureEnabled] each `setGestureEnabled` switch. */
    listenGestureEnabled(onGestureEnabled: (isEnabled: boolean) => void): void;

    /** Tells Flutter that the place it asked for could not be reached. */
    sendNavigationFailed(): void;

    /** Tells Flutter that a tapped link is taking the reader to another place. */
    sendLinkJumpStarted(): void;

    /** Tells Flutter that a jump, its own or a tapped link's, is over, wherever it ended. */
    sendJumpEnded(): void;
}
