import type { ReadingAidFuriganaRunEntity } from '../../../reading-aid/domain/entities/ReadingAidFuriganaRunEntity';

/** Who is told of the notes foliate lays out in its temporary view. */
export interface FootnoteNoteListener {
    /** The note [href] names was laid out and reads as [runs] (none when it is empty). */
    onNoteReadAsync(href: string, runs: readonly ReadingAidFuriganaRunEntity[]): Promise<void>;

    /** The note [href] names could not be read from its temporary view: [error]. */
    onNoteReadFailed(href: string, error: unknown): void;
}
