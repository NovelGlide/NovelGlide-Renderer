/**
 * `preloadedPageShown {requestId, sectionCfi, chapterCurrentPage}`: the page
 * [requestId] asked for is shown, in the section at [sectionCfi] and the
 * [chapterCurrentPage]th of its chapter; both null when there is none.
 */
export class PagePreloadShownDto {
    constructor(
        readonly requestId: string,
        readonly sectionCfi: string | null,
        readonly chapterCurrentPage: number | null,
    ) {}
}
