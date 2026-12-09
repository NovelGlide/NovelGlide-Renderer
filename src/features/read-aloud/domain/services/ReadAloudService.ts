import type { ReadAloudElementRangesRequestEntity } from '../entities/ReadAloudElementRangesRequestEntity';
import type { ReadAloudHighlightEntity } from '../entities/ReadAloudHighlightEntity';
import type { ReadAloudOffsetInRangeRequestEntity } from '../entities/ReadAloudOffsetInRangeRequestEntity';
import type { ReadAloudReplyEntity } from '../entities/ReadAloudReplyEntity';
import type { ReadAloudSentenceBeforeRequestEntity } from '../entities/ReadAloudSentenceBeforeRequestEntity';
import type { ReadAloudSentencesRequestEntity } from '../entities/ReadAloudSentencesRequestEntity';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import { TextMarkLayerEnum } from '../../../text-mark/domain/entities/TextMarkLayerEnum';
import { TextMarkStyleEnum } from '../../../text-mark/domain/entities/TextMarkStyleEnum';
import type { TextMarkService } from '../../../text-mark/domain/services/TextMarkService';
import type { ReadAloudHighlightedSentenceEntity } from '../entities/ReadAloudHighlightedSentenceEntity';
import { ReadAloudPageTurnsEntity } from '../entities/ReadAloudPageTurnsEntity';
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
    readonly foliateReaderRepository: FoliateReaderRepository;
    readonly textMarkService: TextMarkService;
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
    private readonly _foliateReaderRepository: FoliateReaderRepository;
    private readonly _textMarkService: TextMarkService;

    /** The sentence marked now; null when none is. */
    private _sentence: ReadAloudHighlightedSentenceEntity | null = null;

    /**
     * The latest page move bringing what {@link _sentence} marks into view;
     * resolved once it has landed. A highlight marking the same thing waits
     * for it rather than moving the page again.
     */
    private _markArrival: Promise<void> = Promise.resolve();

    constructor({
        readAloudHostRepository,
        readAloudTextRepository,
        readAloudHighlightRepository,
        readAloudBookRepository,
        foliateReaderRepository,
        textMarkService,
    }: ReadAloudServiceDependencies) {
        this._foliateReaderRepository = foliateReaderRepository;
        this._textMarkService = textMarkService;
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
        await this._sendPageTurnsAsync(this._remeasureAsync());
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
        this._sendPageTurnsAsync(this._highlightAsync(highlight))
            .catch((error: unknown) => console.error(error));
    }

    /**
     * Read-aloud ended: Dart asks for this when it stops, never when it
     * pauses. The clear before each new highlight is no end, so it is not
     * this; only an end lets the voice sections go (gotcha #41).
     */
    private _onClearHighlight(): void {
        this._clearMark();
        this._foliateReaderRepository.releaseVoiceSections();
    }

    /**
     * Marks [highlight] and brings the page to it: a sentence, or the
     * element the recorded voice reads, marked as the read-aloud layer of
     * `TextMarkService`. Resolves to where it turns a page, once the page
     * moved; to null when it was replaced or cleared meanwhile, or is
     * unreadable. One that names the element marked already leaves the mark
     * and the page as they are and is only answered; a sentence sent again
     * is marked and followed again, which brings the page back to its start.
     * Each one marked anew tells the preload coordinator the section the
     * voice reads, which it keeps laid out (gotcha #41).
     */
    private async _highlightAsync(
        highlight: ReadAloudHighlightEntity,
    ): Promise<ReadAloudPageTurnsEntity | null> {
        const sentence = this._readAloudHighlightRepository.resolveSentence(highlight);
        if (sentence !== null && this._isElementMarkedAlready(sentence)) {
            this._sentence = sentence;
            return this._answerOnArrivalAsync(sentence);
        }
        this._clearMark();
        if (sentence === null) {
            console.warn('readAloudHighlight: unreadable position');
            return null;
        }
        this._sentence = sentence;
        this._foliateReaderRepository.followVoiceSection(sentence.range.sectionIndex);
        this._textMarkService.setLayerRanges(
            TextMarkLayerEnum.ReadAloud,
            [this._readAloudHighlightRepository.findMarkedRange(sentence)],
            TextMarkStyleEnum.Negative,
        );
        this._markArrival = this._readAloudHighlightRepository.followSentenceAsync(sentence);
        return this._answerOnArrivalAsync(sentence);
    }

    /**
     * The layout settled: the mark moves with it by itself, but the pages
     * the text spans do not. Brings the page back to the marked sentence and
     * measures where it turns a page now; null once it is settled that none
     * is wanted, or when it was not brought back into view (Dart keeps the
     * turns it was given, which an answer of no turns would wipe out).
     */
    private async _remeasureAsync(): Promise<ReadAloudPageTurnsEntity | null> {
        const sentence = this._sentence;
        if (sentence === null) {
            return null;
        }
        this._markArrival = this._readAloudHighlightRepository.followSentenceAsync(sentence);
        await this._markArrival;
        return this._measureIfCurrentAsync(sentence);
    }

    /**
     * Once the page moved to [sentence], where it turns a page: length 0
     * and no turns when the page in view holds no document of its section;
     * null when [sentence] was replaced or cleared.
     */
    private async _answerOnArrivalAsync(
        sentence: ReadAloudHighlightedSentenceEntity,
    ): Promise<ReadAloudPageTurnsEntity | null> {
        await this._markArrival;
        if (!this._isCurrentSentence(sentence)) {
            return null;
        }
        const pageTurns = await this._measureIfCurrentAsync(sentence);
        if (pageTurns !== null || !this._isCurrentSentence(sentence)) {
            return pageTurns;
        }
        const { startCfi, endCfi } = sentence.highlight;
        return new ReadAloudPageTurnsEntity(startCfi, endCfi, 0, []);
    }

    /** [sentence] measured, unless it was replaced or cleared before or while it was. */
    private async _measureIfCurrentAsync(
        sentence: ReadAloudHighlightedSentenceEntity,
    ): Promise<ReadAloudPageTurnsEntity | null> {
        if (!this._isCurrentSentence(sentence)) {
            return null;
        }
        const pageTurns = await this._readAloudHighlightRepository.measurePageTurnsAsync(sentence);
        return this._isCurrentSentence(sentence) ? pageTurns : null;
    }

    /**
     * Whether [sentence] names the element marked now, in the same section.
     * A sentence without an element never is: sent again, it brings the page
     * back to its start.
     */
    private _isElementMarkedAlready(sentence: ReadAloudHighlightedSentenceEntity): boolean {
        const current = this._sentence;
        return current !== null
            && sentence.highlight.elementId !== null
            && current.highlight.elementId === sentence.highlight.elementId
            && current.range.sectionIndex === sentence.range.sectionIndex;
    }

    private _isCurrentSentence(sentence: ReadAloudHighlightedSentenceEntity): boolean {
        return this._sentence === sentence;
    }

    private _clearMark(): void {
        this._sentence = null;
        this._textMarkService.clearLayer(TextMarkLayerEnum.ReadAloud);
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
