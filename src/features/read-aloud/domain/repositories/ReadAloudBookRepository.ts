import type { ReadAloudCurrentSectionEntity } from '../entities/ReadAloudCurrentSectionEntity';
import type { ReadAloudSpineEntity } from '../entities/ReadAloudSpineEntity';
import type { ReadAloudTocEntity } from '../entities/ReadAloudTocEntity';

/**
 * What read-aloud tells the host of the open book: its chapters, its reading
 * order and the section in view.
 */
export interface ReadAloudBookRepository {
    /** Forgets the section reported last, so a fresh book reports its first. */
    resetBook(): void;

    /** The table of contents' chapter titles, keyed by section file name. */
    buildToc(): ReadAloudTocEntity;

    /** The section in view when it is not the one reported last; null otherwise. */
    buildCurrentSection(): ReadAloudCurrentSectionEntity | null;

    /** Every spine section in order, each marked linear or not. */
    buildSpine(): ReadAloudSpineEntity;
}
