/**
 * `loadDone {isFixedLayout}`: the book is open. [isFixedLayout] is whether it
 * is a fixed-layout one, shown a page at a time as the book drew it. It has no
 * text columns, so the font settings, the column layout and the reading aid
 * do nothing on it; the highlights, the read-aloud and the word lookup work as
 * on a reflowable book (CLAUDE.md gotcha #43). The host decides what to show.
 */
export class BookOpenLoadDoneDto {
    constructor(readonly isFixedLayout: boolean) {}
}
