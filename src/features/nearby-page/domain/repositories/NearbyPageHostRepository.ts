/** What Flutter asks of the pages near the one in view, and is answered. */
export interface NearbyPageHostRepository {
    /** Hands [onShow] the request id and page offset of each `showNearbyPage`. */
    listenShowNearbyPage(onShow: (requestId: string, pageOffset: number) => Promise<void>): void;

    /** Hands [onHide] the request id of each `hideNearbyPage`. */
    listenHideNearbyPage(onHide: (requestId: string) => Promise<void>): void;

    /** Answers [requestId]: the page of [chapterCurrentPage] in the section at [cfi] is shown. */
    sendNearbyPageShown(requestId: string, cfi: string, chapterCurrentPage: number): void;

    /** Answers [requestId]: there is no page to show, and none is. */
    sendNearbyPageMissing(requestId: string): void;

    /** Answers [requestId]: the page in view is the one drawn again. */
    sendNearbyPageHidden(requestId: string): void;
}
