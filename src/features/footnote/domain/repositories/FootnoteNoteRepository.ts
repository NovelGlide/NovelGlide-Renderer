import type { View } from '@foliate/view.js';

import type { FoliateBook } from '../../../../core/foliate/types/FoliateBook';
import type { FootnoteNoteListener } from './FootnoteNoteListener';

/**
 * Opens a footnote in a temporary view of the book and reads it there
 * (foliate's `FootnoteHandler`). The view shows the note's section alone, so
 * a fixed-layout book is opened a page at a time (gotcha #43).
 */
export interface FootnoteNoteRepository {
    /** Calls [onLink] with each `link` event of [view]: a link tapped in its text. */
    listenLinks(view: View, onLink: (event: Event) => void): void;

    /**
     * Tells [listener] of each note laid out in the temporary view, read as
     * a page lays it out, and takes the view away afterwards.
     */
    listenNotes(listener: FootnoteNoteListener): void;

    /**
     * Opens the note the `link` event [linkEvent] of [book] leads to; null
     * when the link is no footnote, which then falls through to foliate's
     * own navigation.
     */
    openNote(book: FoliateBook, linkEvent: Event): Promise<void> | null;
}
