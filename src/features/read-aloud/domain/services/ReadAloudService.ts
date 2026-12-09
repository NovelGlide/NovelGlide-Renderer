import type { ReadAloudElementRangesRequestEntity } from '../entities/ReadAloudElementRangesRequestEntity';
import type { ReadAloudHighlightEntity } from '../entities/ReadAloudHighlightEntity';
import type { ReadAloudOffsetInRangeRequestEntity } from '../entities/ReadAloudOffsetInRangeRequestEntity';
import type { ReadAloudPageTurnsEntity } from '../entities/ReadAloudPageTurnsEntity';
import type { ReadAloudReplyEntity } from '../entities/ReadAloudReplyEntity';
import type { ReadAloudSentenceBeforeRequestEntity } from '../entities/ReadAloudSentenceBeforeRequestEntity';
import type { ReadAloudSentencesRequestEntity } from '../entities/ReadAloudSentencesRequestEntity';
import type { ReadAloudBookRepository } from '../repositories/ReadAloudBookRepository';
import type { ReadAloudHighlightRepository } from '../repositories/ReadAloudHighlightRepository';
import type { ReadAloudHostRepository } from '../repositories/ReadAloudHostRepository';
import type { ReadAloudTextRepository } from '../repositories/ReadAloudTextRepository';

/** What the container hands a `ReadAloudService`. */
export interface ReadAloudServiceDependencies {
    readonly readAloudHostRepository: ReadAloudHostRepository;
    readonly readAloudTextRepository: ReadAloudTextRepository;
    readonly readAloudHighlightRepository: ReadAloudHighlightRepository;
    readonly readAloudBookRepository: ReadAloudBookRepository;
}

/**
 * Read-aloud's one entrance for Flutter: it takes the 8 routes and sends the
 * 5 messages, and its repositories work out what each carries.
 *
 * Inbound (Flutter → renderer):
 * - `readAloudSentences`, `readAloudSentenceBefore`, `readAloudElementRanges`,
 *   `readAloudOffsetInRange` — answered by `ReadAloudTextRepository` under the
 *   request's own `requestId`, whatever else is in flight; `readAloudSentencesFailed`
 *   when the section cannot be read, and not at all when malformed.
 * - `readAloudHighlight`, `readAloudClearHighlight` — `ReadAloudHighlightRepository`
 *   marks and clears; `readAloudPageTurns` answers a highlight, unless it was
 *   replaced or cleared first.
 * - `readAloudSpine` — answered with `readAloudSpine {sections}`.
 * - `narrationFollowCfi {cfi}` — `ReadAloudHighlightRepository` shows `cfi` when it is
 *   not on screen already.
 *
 * Outbound (renderer → Flutter): `readAloudSentencesFailed`,
 * `readAloudPageTurns`, `readAloudSpine`, `narrationToc` (once per book open)
 * and `narrationCurrentSection` (when the section in view changes), the
 * last two from {@link reportToc} and {@link reportCurrentSection}.
 */
export class ReadAloudService {
    private readonly _readAloudHostRepository: ReadAloudHostRepository;

    private readonly _readAloudTextRepository: ReadAloudTextRepository;
    private readonly _readAloudHighlightRepository: ReadAloudHighlightRepository;
    private readonly _readAloudBookRepository: ReadAloudBookRepository;

    constructor({
        readAloudHostRepository,
        readAloudTextRepository,
        readAloudHighlightRepository,
        readAloudBookRepository,
    }: ReadAloudServiceDependencies) {
        this._readAloudHostRepository = readAloudHostRepository;
        this._readAloudTextRepository = readAloudTextRepository;
        this._readAloudHighlightRepository = readAloudHighlightRepository;
        this._readAloudBookRepository = readAloudBookRepository;

        readAloudHostRepository.listenSentences(this._onSentencesRequest.bind(this));
        readAloudHostRepository.listenSentenceBefore(this._onSentenceBeforeRequest.bind(this));
        readAloudHostRepository.listenElementRanges(this._onElementRangesRequest.bind(this));
        readAloudHostRepository.listenOffsetInRange(this._onOffsetInRangeRequest.bind(this));
        readAloudHostRepository.listenHighlight(this._onHighlight.bind(this));
        readAloudHostRepository.listenClearHighlight(this._onClearHighlight.bind(this));
        readAloudHostRepository.listenSpine(this._onSpine.bind(this));
        readAloudHostRepository.listenFollowCfi(this._onFollowCfi.bind(this));
    }

    /**
     * Reset per-book state. Called by `BookOpenService` right after
     * `view.open()` so a fresh book never carries the prior book's page
     * following or reported section.
     */
    handleBookOpened(): void {
        this._readAloudHighlightRepository.stopFollowing();
        this._readAloudBookRepository.resetBook();
    }

    /**
     * Sends the book's TOC chapter titles, once per book open; the host
     * caches them for the lock-screen label.
     */
    reportToc(): void {
        this._readAloudHostRepository.sendToc(this._readAloudBookRepository.buildToc());
    }

    /**
     * Sends the active spine section's href when it changes. Called by
     * `ReaderPageChangedService` on every active-view `relocate`, so only a real
     * section change reaches Flutter.
     */
    reportCurrentSection(): void {
        const section = this._readAloudBookRepository.buildCurrentSection();
        if (section !== null) {
            this._readAloudHostRepository.sendCurrentSection(section);
        }
    }

    /**
     * The layout settled: measures the highlighted sentence again and sends
     * where it turns a page now. Resolves once that is sent, or once it is
     * settled that none is.
     */
    async remeasureAsync(): Promise<void> {
        await this._sendPageTurnsAsync(this._readAloudHighlightRepository.remeasureAsync());
    }

    private _onSentencesRequest(request: ReadAloudSentencesRequestEntity): void {
        this._sendReplyAsync(
            'readAloudSentences',
            this._readAloudTextRepository.findSentencesAsync(request),
        );
    }

    private _onSentenceBeforeRequest(request: ReadAloudSentenceBeforeRequestEntity): void {
        this._sendReplyAsync(
            'readAloudSentenceBefore',
            this._readAloudTextRepository.findSentenceBeforeAsync(request),
        );
    }

    private _onElementRangesRequest(request: ReadAloudElementRangesRequestEntity): void {
        this._sendReplyAsync(
            'readAloudElementRanges',
            this._readAloudTextRepository.findElementRangesAsync(request),
        );
    }

    private _onOffsetInRangeRequest(request: ReadAloudOffsetInRangeRequestEntity): void {
        this._sendReplyAsync(
            'readAloudOffsetInRange',
            this._readAloudTextRepository.findOffsetInRangeAsync(request),
        );
    }

    /**
     * Sends [reply] on [route] once it is built, on `readAloudSentencesFailed`
     * when the section could not be read. Not awaited: only a programming
     * error rejects, and `console.error` hands it to `FlutterLogDataSource`,
     * which reports it with its stack.
     */
    private _sendReplyAsync(
        route: string,
        reply: Promise<ReadAloudReplyEntity>,
    ): void {
        this._sendBuiltReplyAsync(route, reply)
            .catch((error: unknown) => console.error(error));
    }

    private async _sendBuiltReplyAsync(
        route: string,
        reply: Promise<ReadAloudReplyEntity>,
    ): Promise<void> {
        this._readAloudHostRepository.sendReply(route, await reply);
    }

    private _onHighlight(highlight: ReadAloudHighlightEntity): void {
        // Not awaited: the answer is the `readAloudPageTurns` message, which a
        // later highlight or a clear withholds. Only a programming error
        // rejects, and `console.error` hands it to `FlutterLogDataSource`, which
        // reports it with its stack.
        this._sendPageTurnsAsync(this._readAloudHighlightRepository.highlightAsync(highlight))
            .catch((error: unknown) => console.error(error));
    }

    private _onClearHighlight(): void {
        this._readAloudHighlightRepository.clearHighlight();
    }

    /** Sends [pageTurns] once measured, unless it came to nothing. */
    private async _sendPageTurnsAsync(
        pageTurns: Promise<ReadAloudPageTurnsEntity | null>,
    ): Promise<void> {
        const measured = await pageTurns;
        if (measured !== null) {
            this._readAloudHostRepository.sendPageTurns(measured);
        }
    }

    private _onSpine(): void {
        this._readAloudHostRepository.sendSpine(this._readAloudBookRepository.buildSpine());
    }

    private _onFollowCfi(cfi: string): void {
        // The try/catch sees only the synchronous throw of an unresolvable CFI. The
        // returned promise is not awaited: a programming error rejecting it goes
        // to `console.error`, which `FlutterLogDataSource` reports with its stack.
        try {
            this._readAloudHighlightRepository.followCfiAsync(cfi)
                .catch((error: unknown) => console.error(error));
        } catch (e: unknown) {
            console.warn('[Narration] follow cfi failed', e);
        }
    }
}
