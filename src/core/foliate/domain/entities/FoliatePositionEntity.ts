import type { RelocateDetail } from '@foliate/view.js';

/**
 * Where the view in viewport is, as foliate's `relocate` and the paginator
 * say. [pageCfis] is the CFI of each page a fixed-layout spread shows, in
 * reading order; empty for a reflowed book, whose page is a range of
 * [detail]'s CFI.
 */
export class FoliatePositionEntity {
    constructor(
        readonly detail: RelocateDetail,
        readonly chapterCurrentPage: number,
        readonly chapterTotalPage: number,
        readonly isAtStart: boolean,
        readonly isAtEnd: boolean,
        readonly pageCfis: string[],
    ) {}
}
