/**
 * `setState {startCfi, breadcrumb, chapterIdentifier, chapterCurrentPage,
 * chapterTotalPage, atStart, atEnd, actualColumnCount, canSpread,
 * bookFraction}`: where the view in viewport is. [chapterIdentifier] is the
 * TOC entry's file name, the form Dart names chapters by; [actualColumnCount]
 * the rendered column count, so Flutter can tell when the container falls back
 * from spread to single; [canSpread] whether the container could fit two
 * columns whatever the spread-mode setting, null while `canRenderSpread` is
 * null (before the first navigation); [bookFraction] the book-level
 * fraction (0..1) of foliate's `relocate`.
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
    ) {}
}
