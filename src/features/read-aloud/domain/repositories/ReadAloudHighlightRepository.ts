import type { TextMarkRangeEntity } from '../../../text-mark/domain/entities/TextMarkRangeEntity';
import type { ReadAloudHighlightEntity } from '../entities/ReadAloudHighlightEntity';
import type { ReadAloudHighlightedSentenceEntity } from '../entities/ReadAloudHighlightedSentenceEntity';
import type { ReadAloudMarkedPagesEntity } from '../entities/ReadAloudMarkedPagesEntity';
import type { ReadAloudPageTurnsEntity } from '../entities/ReadAloudPageTurnsEntity';

/**
 * The page side of what a read-aloud voice reads. It keeps no state: the
 * Service decides what is marked, and when the page moves.
 */
export interface ReadAloudHighlightRepository {
    /**
     * [highlight] resolved in the book; null when foliate cannot read either
     * position, or when they name two sections.
     */
    resolveSentence(highlight: ReadAloudHighlightEntity): ReadAloudHighlightedSentenceEntity | null;

    /** What [sentence] marks and is measured over: the element it names, else itself. */
    findMarkedRange(sentence: ReadAloudHighlightedSentenceEntity): TextMarkRangeEntity;

    /**
     * The pages [sentence]'s mark is on; null when that isn't known, as no
     * document of its section is laid out in pages that can be counted.
     */
    findMarkedPages(
        sentence: ReadAloudHighlightedSentenceEntity,
    ): ReadAloudMarkedPagesEntity | null;

    /**
     * Brings the page to [voiceCfi], the place in [sentence] the voice is at,
     * or, when it is null, to the first character of what is marked, one
     * navigation at a time (gotcha #30). Resolves once it landed, or once the
     * move failed (warned of): the sentence is then measured on the page in view.
     */
    followSentenceAsync(
        sentence: ReadAloudHighlightedSentenceEntity,
        voiceCfi: string | null,
    ): Promise<void>;

    /**
     * Where what [sentence] marks turns a page, in the active view's
     * document of its section: the read characters from the first not
     * before its start to the first not before its end. Null when the
     * active view holds no document of that section (a pair holds two).
     */
    measurePageTurnsAsync(
        sentence: ReadAloudHighlightedSentenceEntity,
    ): Promise<ReadAloudPageTurnsEntity | null>;

    /** Shows [cfi]'s first character, navigating only when it is not on the page in view. */
    followCfiAsync(cfi: string): Promise<void>;

    /** Drops the page move still waiting, so a fresh book never carries the prior one's. */
    stopFollowing(): void;
}
