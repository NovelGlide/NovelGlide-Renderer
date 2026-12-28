import type { View } from '@foliate/view.js';

/**
 * A page near the one the reader is on, raised over it to be photographed:
 * the [view] it is shown in, the [cfi] of its section and which page of the
 * chapter it is, counted as the reader's own page is.
 */
export class FoliatePreloadedPageEntity {
    constructor(
        readonly view: View,
        readonly cfi: string,
        readonly chapterCurrentPage: number,
    ) {}
}
