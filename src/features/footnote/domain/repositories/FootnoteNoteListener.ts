/** Who is told of the notes foliate lays out in its temporary view. */
export interface FootnoteNoteListener {
    /** The note [href] names was laid out and reads as [text] (possibly empty). */
    onNoteReadAsync(href: string, text: string): Promise<void>;

    /** The note [href] names could not be read from its temporary view: [error]. */
    onNoteReadFailed(href: string, error: unknown): void;
}
