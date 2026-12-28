/** What Flutter asks of the pages near the one in view, and is answered. */
export interface PagePreloadHostRepository {
    /** Hands [onShow] the request id and page offset of each `showPreloadedPage`. */
    listenShowPreloadedPage(onShow: (requestId: string, pageOffset: number) => Promise<void>): void;

    /** Hands [onHide] the request id of each `hidePreloadedPage`. */
    listenHidePreloadedPage(onHide: (requestId: string) => Promise<void>): void;

    /** Answers [requestId]: the page of [chapterCurrentPage] in the section at [cfi] is shown. */
    sendPreloadedPageShown(requestId: string, cfi: string, chapterCurrentPage: number): void;

    /** Answers [requestId]: there is no page to show, and none is. */
    sendPreloadedPageMissing(requestId: string): void;

    /** Answers [requestId]: the page in view is the one drawn again. */
    sendPreloadedPageHidden(requestId: string): void;
}
