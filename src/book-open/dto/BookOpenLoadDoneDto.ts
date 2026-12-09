/**
 * `loadDone {isFixedLayout}`: the book is open. [isFixedLayout] is whether it
 * is a fixed-layout one, shown a page at a time as the book drew it. It has no
 * text columns and no overlayer, so the font settings, the column layout, the
 * highlights, the read-aloud, the reading aid and the word lookup do nothing
 * on it (CLAUDE.md gotcha #43); the host decides what to show of them.
 */
export class BookOpenLoadDoneDto {
    constructor(readonly isFixedLayout: boolean) {}
}
