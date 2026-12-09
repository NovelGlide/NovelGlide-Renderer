import type { RelocateDetail } from '@foliate/view.js';

/** Where the view in viewport is, as foliate's `relocate` and the paginator say. */
export class FoliatePositionEntity {
    constructor(
        readonly detail: RelocateDetail,
        readonly chapterCurrentPage: number,
        readonly chapterTotalPage: number,
        readonly isAtStart: boolean,
        readonly isAtEnd: boolean,
    ) {}
}
