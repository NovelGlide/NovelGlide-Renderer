/**
 * Where the view in viewport is, as Flutter is told it: [chapterIdentifier]
 * is the TOC entry's file name, the form Dart names chapters by;
 * [actualColumnCount] the rendered column count; [canSpread] whether the
 * container could fit two columns, null before the first navigation;
 * [bookFraction] how far into the book the page is, 0 to 1; [pageCfis] the
 * CFI of each page a fixed-layout spread shows, in reading order, empty for
 * a reflowed book; [isFixedLayout] whether the file in view is laid out as
 * pages; [isRightToLeft] whether the pages turn from right to left.
 */
export class ReadingPositionStateEntity {
    constructor(
        readonly startCfi: string,
        readonly breadcrumb: string | null,
        readonly chapterIdentifier: string,
        readonly chapterCurrentPage: number,
        readonly chapterTotalPage: number,
        readonly isAtStart: boolean,
        readonly isAtEnd: boolean,
        readonly actualColumnCount: number,
        readonly canSpread: boolean | null,
        readonly bookFraction: number,
        readonly pageCfis: string[],
        readonly isFixedLayout: boolean,
        readonly isRightToLeft: boolean,
    ) {}
}
