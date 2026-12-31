import type { ReadAloudCurrentSectionEntity } from '../entities/ReadAloudCurrentSectionEntity';
import type { ReadAloudElementRangesRequestEntity } from '../entities/ReadAloudElementRangesRequestEntity';
import type { ReadAloudHighlightEntity } from '../entities/ReadAloudHighlightEntity';
import type { ReadAloudMarkedPagesEntity } from '../entities/ReadAloudMarkedPagesEntity';
import type { ReadAloudOffsetInRangeRequestEntity } from '../entities/ReadAloudOffsetInRangeRequestEntity';
import type { ReadAloudPageTurnsEntity } from '../entities/ReadAloudPageTurnsEntity';
import type { ReadAloudReplyEntity } from '../entities/ReadAloudReplyEntity';
import type { ReadAloudSentenceBeforeRequestEntity } from '../entities/ReadAloudSentenceBeforeRequestEntity';
import type { ReadAloudSentencesRequestEntity } from '../entities/ReadAloudSentencesRequestEntity';
import type { ReadAloudSpineEntity } from '../entities/ReadAloudSpineEntity';
import type { ReadAloudTocEntity } from '../entities/ReadAloudTocEntity';

/**
 * What Flutter's voice asks of the page, and what it is told back. A request
 * that is malformed reaches no listener (the repository warns on the device).
 * Each reply is sent as the entity holds it: its fields are the message.
 */
export interface ReadAloudHostRepository {
    /** Hands [onRequest] each `readAloudSentences` request. */
    listenSentences(onRequest: (request: ReadAloudSentencesRequestEntity) => void): void;

    /** Hands [onRequest] each `readAloudSentenceBefore` request. */
    listenSentenceBefore(onRequest: (request: ReadAloudSentenceBeforeRequestEntity) => void): void;

    /** Hands [onRequest] each `readAloudElementRanges` request. */
    listenElementRanges(onRequest: (request: ReadAloudElementRangesRequestEntity) => void): void;

    /** Hands [onRequest] each `readAloudOffsetInRange` request. */
    listenOffsetInRange(onRequest: (request: ReadAloudOffsetInRangeRequestEntity) => void): void;

    /** Hands [onHighlight] the sentence each `readAloudHighlight` names. */
    listenHighlight(onHighlight: (highlight: ReadAloudHighlightEntity) => void): void;

    /** Calls [onClear] on each `readAloudClearHighlight`. */
    listenClearHighlight(onClear: () => void): void;

    /** Calls [onSpine] on each `readAloudSpine`. */
    listenSpine(onSpine: () => void): void;

    /** Hands [onFollow] the CFI of each `narrationFollowCfi`. */
    listenFollowCfi(onFollow: (cfi: string) => void): void;

    /**
     * Calls [onStart] on each `pageTurnStarted`, when the reader begins to turn
     * a page, and [onEnd] on each `pageTurnEnded`, when no page is turning any
     * more.
     */
    listenPageTurn(onStart: () => void, onEnd: () => void): void;

    /**
     * Answers a request on [route], the route it came on; a reply that says
     * the section could not be read goes on `readAloudSentencesFailed`.
     */
    sendReply(route: string, reply: ReadAloudReplyEntity): void;

    /** Tells Flutter where the highlighted sentence turns a page. */
    sendPageTurns(pageTurns: ReadAloudPageTurnsEntity): void;

    /**
     * Tells Flutter the marks on [repaintedPages] changed, so its pictures of
     * them are stale; null when any page may have changed.
     */
    sendPageMarksRepainted(repaintedPages: ReadAloudMarkedPagesEntity | null): void;

    /** Tells Flutter the book's spine. */
    sendSpine(spine: ReadAloudSpineEntity): void;

    /** Tells Flutter the book's chapter titles. */
    sendToc(toc: ReadAloudTocEntity): void;

    /** Tells Flutter which section is in view. */
    sendCurrentSection(section: ReadAloudCurrentSectionEntity): void;
}
