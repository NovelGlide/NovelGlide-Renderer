/**
 * `setState {startCfi, breadcrumb, chapterIdentifier, chapterCurrentPage,
 * chapterTotalPage, atStart, atEnd, actualColumnCount, canSpread,
 * bookFraction, pageCfis, isFixedLayout, isRtl}`: where the view in viewport
 * is. [chapterIdentifier] is the TOC entry's file name, the form Dart names
 * chapters by; [actualColumnCount] the rendered column count, so Flutter can
 * tell when the container falls back from spread to single; [canSpread]
 * whether the container could fit two columns whatever the spread-mode
 * setting, null while `canRenderSpread` is null (before the first
 * navigation); [bookFraction] the book-level fraction (0..1) of foliate's
 * `relocate`; [pageCfis] the CFI of each page a fixed-layout spread shows, in
 * reading order, so a host can tell a bookmark on the second page of a pair
 * is in view, empty for a reflowed file; [isFixedLayout] whether the file in
 * view is laid out as pages (a book may mix the two); [isRtl] whether the next
 * page is on the left of the page in view, which can change with the file. The
 * renderer turns pages in reading order and never by it: the host tells left
 * and right apart with it.
 */
export class ReadingPositionStateDto {
    constructor(
        readonly startCfi: string,
        readonly breadcrumb: string | null,
        readonly chapterIdentifier: string,
        readonly chapterCurrentPage: number,
        readonly chapterTotalPage: number,
        readonly atStart: boolean,
        readonly atEnd: boolean,
        readonly actualColumnCount: number,
        readonly canSpread: boolean | null,
        readonly bookFraction: number,
        readonly pageCfis: string[],
        readonly isFixedLayout: boolean,
        readonly isRtl: boolean,
    ) {}
}
