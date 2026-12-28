/** `preloadedPageHidden {requestId}`: the page in view is drawn again, as [requestId] asked. */
export class PagePreloadHiddenDto {
    constructor(readonly requestId: string) {}
}
