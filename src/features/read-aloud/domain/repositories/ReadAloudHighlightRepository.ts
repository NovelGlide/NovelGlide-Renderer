import type { ReadAloudHighlightEntity } from '../entities/ReadAloudHighlightEntity';
import type { ReadAloudPageTurnsEntity } from '../entities/ReadAloudPageTurnsEntity';

/**
 * What a read-aloud voice reads, on the page: the mark over it (the
 * read-aloud layer of `TextMarkService`), the page brought to it, and where
 * it goes on to a later page.
 */
export interface ReadAloudHighlightRepository {
    /**
     * Marks [highlight] and brings the page to it. Resolves to where it turns
     * a page once the page moved; to null when it was replaced or cleared
     * meanwhile, or is unreadable.
     */
    highlightAsync(highlight: ReadAloudHighlightEntity): Promise<ReadAloudPageTurnsEntity | null>;

    /**
     * The layout settled: brings the page back to the highlighted sentence
     * and measures where it turns a page now; null once it is settled that
     * none is wanted.
     */
    remeasureAsync(): Promise<ReadAloudPageTurnsEntity | null>;

    /** Read-aloud ended: removes the mark and lets the voice sections go (gotcha #41). */
    clearHighlight(): void;

    /** Shows [cfi]'s first character, navigating only when it is not on the page in view. */
    followCfiAsync(cfi: string): Promise<void>;

    /** Drops the page move still waiting, so a fresh book never carries the prior one's. */
    stopFollowing(): void;
}
