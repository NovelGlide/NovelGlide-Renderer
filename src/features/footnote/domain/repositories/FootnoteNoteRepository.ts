import type { View } from '@foliate/view.js';

/**
 * Opens a footnote in a temporary view of the book and reads it there
 * (foliate's `FootnoteHandler`). The view shows the note's section alone, so
 * a fixed-layout book is opened a page at a time (gotcha #43).
 */
export interface FootnoteNoteRepository {
    /**
     * Calls [onBeforeRender] with the `before-render` event, before the temporary view lays out.
     */
    listenBeforeRender(onBeforeRender: (event: Event) => void): void;

    /** Calls [onRender] with the `render` event, once the note is laid out. */
    listenRender(onRender: (event: Event) => Promise<void>): void;

    /**
     * Opens the note the `link` event [linkEvent] of [book] leads to; null
     * when the link is no footnote, which then falls through to foliate's
     * own navigation.
     */
    openNote(book: View['book'], linkEvent: Event): Promise<void> | null;
}
