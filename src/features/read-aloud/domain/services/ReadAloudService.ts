import type { ReadAloudElementRangesRequestEntity } from '../entities/ReadAloudElementRangesRequestEntity';
import type { ReadAloudHighlightEntity } from '../entities/ReadAloudHighlightEntity';
import type { ReadAloudOffsetInRangeRequestEntity } from '../entities/ReadAloudOffsetInRangeRequestEntity';
import type { ReadAloudReplyEntity } from '../entities/ReadAloudReplyEntity';
import type { ReadAloudSentenceBeforeRequestEntity } from '../entities/ReadAloudSentenceBeforeRequestEntity';
import type { ReadAloudSentencesEntity } from '../entities/ReadAloudSentencesEntity';
import { ReadAloudSentencesFailedEntity } from '../entities/ReadAloudSentencesFailedEntity';
import type { ReadAloudSentencesRequestEntity } from '../entities/ReadAloudSentencesRequestEntity';
import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import { TextMarkLayerEnum } from '../../../text-mark/domain/entities/TextMarkLayerEnum';
import { TextMarkStyleEnum } from '../../../text-mark/domain/entities/TextMarkStyleEnum';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { TextMarkService } from '../../../text-mark/domain/services/TextMarkService';
import type { ReadAloudHighlightedSentenceEntity } from '../entities/ReadAloudHighlightedSentenceEntity';
import { ReadAloudMarkedPagesEntity } from '../entities/ReadAloudMarkedPagesEntity';
import { ReadAloudPageTurnsEntity } from '../entities/ReadAloudPageTurnsEntity';
import type { ReadAloudBookRepository } from '../repositories/ReadAloudBookRepository';
import type { ReadAloudHighlightRepository } from '../repositories/ReadAloudHighlightRepository';
import type { ReadAloudHostRepository } from '../repositories/ReadAloudHostRepository';
import type { ReadAloudTextRepository } from '../repositories/ReadAloudTextRepository';

/**
 * Read-aloud's one entrance for Flutter: it takes the 10 routes and sends the
 * 6 messages, and its repositories work out what each carries.
 *
 * Inbound (Flutter → renderer):
 * - `readAloudSentences`, `readAloudSentenceBefore`, `readAloudElementRanges`,
 *   `readAloudOffsetInRange` — answered by `ReadAloudTextRepository` under the
 *   request's own `requestId`, whatever else is in flight; `readAloudSentencesFailed`
 *   when the section cannot be read, and not at all when malformed.
 *   Sentences asked for with readings carry those a voice must be told.
 * - `readAloudHighlight`, `readAloudClearHighlight` — `ReadAloudHighlightRepository`
 *   marks and clears; `readAloudPageTurns` answers a highlight, unless it was
 *   replaced or cleared first.
 * - `readAloudSpine` — answered with `readAloudSpine {sections}`.
 * - `narrationFollowCfi {cfi}` — `ReadAloudHighlightRepository` shows `cfi` when it is
 *   not on screen already.
 * - `pageTurnStarted`, `pageTurnEnded`: the reader is turning a page. Until the
 *   turn is over the voice moves no page; the mark still moves.
 *
 * Outbound (renderer → Flutter): `readAloudSentencesFailed`,
 * `readAloudPageTurns`, `pageMarksRepainted` (the mark moved or went, and on
 * which pages), `readAloudSpine`, `narrationToc` (once per book open)
 * and `narrationCurrentSection` (when the section in view changes), the
 * last two from {@link reportToc} and {@link reportCurrentSection}.
 */
export class ReadAloudService {
    /** The sentence marked now; null when none is. */
    private _sentence: ReadAloudHighlightedSentenceEntity | null = null;

    /**
     * The place in what {@link _sentence} marks that the voice was last known
     * to have reached; null while that is its start.
     */
    private _voiceCfi: string | null = null;

    /**
     * The latest page move bringing what {@link _sentence} marks into view;
     * resolved once it has landed. A highlight marking the same thing waits
     * for it rather than moving the page again.
     */
    private _markArrival: Promise<void> = Promise.resolve();

    /**
     * Whether the reader is turning a page, held by a finger or still
     * animating. The page the turn leads to would be swapped under it, so the
     * voice brings the page back only at the next sentence or page break after
     * the turn.
     */
    private _isPageTurning = false;

    constructor(
        private readonly _readAloudHostRepository: ReadAloudHostRepository,
        private readonly _readAloudTextRepository: ReadAloudTextRepository,
        private readonly _readAloudHighlightRepository: ReadAloudHighlightRepository,
        private readonly _readAloudBookRepository: ReadAloudBookRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _textMarkService: TextMarkService,
        private readonly _readingAidService: ReadingAidService,
    ) {
        const host = this._readAloudHostRepository;
        host.listenSentences(this._answerSentencesRequest.bind(this));
        host.listenSentenceBefore(this._answerSentenceBeforeRequest.bind(this));
        host.listenElementRanges(this._answerElementRangesRequest.bind(this));
        host.listenOffsetInRange(this._answerOffsetInRangeRequest.bind(this));
        host.listenHighlight(this._handleHighlight.bind(this));
        host.listenClearHighlight(this._handleClearHighlight.bind(this));
        host.listenSpine(this._sendSpine.bind(this));
        host.listenFollowCfi(this._followCfi.bind(this));
        host.listenPageTurn(
            this._handlePageTurnStarted.bind(this),
            this._handlePageTurnEnded.bind(this),
        );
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

    private _answerSentencesRequest(request: ReadAloudSentencesRequestEntity): void {
        this._sendReplyAsync(
            'readAloudSentences',
            request.withReadings
                ? this._findSentencesWithReadingsAsync(request)
                : this._readAloudTextRepository.findSentencesAsync(request),
        );
    }

    /**
     * The sentences [request] asks for, each with the readings a voice must be
     * told, which `ReadingAidService` judges from the book's own ruby and the
     * data the page's readings are drawn from.
     */
    private async _findSentencesWithReadingsAsync(
        request: ReadAloudSentencesRequestEntity,
    ): Promise<ReadAloudSentencesEntity | ReadAloudSentencesFailedEntity> {
        const reply = await this._readAloudTextRepository.findSentencesAsync(request);
        if (reply instanceof ReadAloudSentencesFailedEntity) {
            return reply;
        }
        return reply.replaceSentences(await Promise.all(reply.sentences.map(
            async (sentence) => sentence.replaceReadings(
                await this._readingAidService
                    .findSpokenReadingsAsync(sentence.text, sentence.readings),
            ),
        )));
    }

    private _answerSentenceBeforeRequest(request: ReadAloudSentenceBeforeRequestEntity): void {
        this._sendReplyAsync(
            'readAloudSentenceBefore',
            this._readAloudTextRepository.findSentenceBeforeAsync(request),
        );
    }

    private _answerElementRangesRequest(request: ReadAloudElementRangesRequestEntity): void {
        this._sendReplyAsync(
            'readAloudElementRanges',
            this._readAloudTextRepository.findElementRangesAsync(request),
        );
    }

    private _answerOffsetInRangeRequest(request: ReadAloudOffsetInRangeRequestEntity): void {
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

    private _handleHighlight(highlight: ReadAloudHighlightEntity): void {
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
    private _handleClearHighlight(): void {
        const clearedPages = this._listMarkedPages();
        this._clearMark();
        this._sendPageMarksRepainted(clearedPages);
        this._foliateReaderRepository.releaseVoiceSections();
    }

    /**
     * Drops the voice's move that still waits, or would be asked for again: it
     * would land under the turn. One already on its way lands before the turn.
     */
    private _handlePageTurnStarted(): void {
        this._isPageTurning = true;
        this._readAloudHighlightRepository.stopFollowing();
    }

    private _handlePageTurnEnded(): void {
        this._isPageTurning = false;
    }

    /**
     * Marks [highlight] and brings the page to where the voice starts in it:
     * its start, unless it reads only the rest. While the reader turns a page,
     * it only marks. It marks a sentence, or the
     * element the recorded voice reads, marked as the read-aloud layer of
     * `TextMarkService`. Resolves to where it turns a page, once the page
     * moved; to null when it was replaced or cleared meanwhile, or is
     * unreadable. One that names the element marked already leaves the mark
     * and the page as they are and is only answered, but the voice is where
     * the new one says; a sentence sent again
     * is marked and followed again, which brings the page back to there.
     * Each one marked anew tells the preload coordinator the section the
     * voice reads, which it keeps laid out (gotcha #41).
     */
    private async _highlightAsync(
        highlight: ReadAloudHighlightEntity,
    ): Promise<ReadAloudPageTurnsEntity | null> {
        const sentence = this._readAloudHighlightRepository.resolveSentence(highlight);
        if (sentence !== null && this._isElementMarkedAlready(sentence)) {
            this._sentence = sentence;
            this._voiceCfi = highlight.readFromCfi;
            return this._answerOnArrivalAsync(sentence);
        }
        const clearedPages = this._listMarkedPages();
        this._clearMark();
        if (sentence === null) {
            this._sendPageMarksRepainted(clearedPages);
            console.warn('readAloudHighlight: unreadable position');
            return null;
        }
        this._sentence = sentence;
        this._voiceCfi = highlight.readFromCfi;
        this._foliateReaderRepository.followVoiceSection(sentence.range.sectionIndex);
        this._textMarkService.setLayerRanges(
            TextMarkLayerEnum.ReadAloud,
            [this._readAloudHighlightRepository.findMarkedRange(sentence)],
            TextMarkStyleEnum.Negative,
        );
        this._sendPageMarksRepainted([...clearedPages, ...this._listMarkedPages()]);
        if (!this._isPageTurning) {
            this._markArrival = this._readAloudHighlightRepository
                .followSentenceAsync(sentence, this._voiceCfi);
        }
        return this._answerOnArrivalAsync(sentence);
    }

    /**
     * The layout settled: the mark moves with it by itself, but the pages
     * the text spans do not. Brings the page back to where the voice is in the
     * marked sentence, never by way of its start on an earlier page, and
     * measures where it turns a page now; null once it is settled that none
     * is wanted, or when it was not brought back into view (Dart keeps the
     * turns it was given, which an answer of no turns would wipe out).
     */
    private async _remeasureAsync(): Promise<ReadAloudPageTurnsEntity | null> {
        const sentence = this._sentence;
        if (sentence === null) {
            return null;
        }
        this._markArrival = this._readAloudHighlightRepository
            .followSentenceAsync(sentence, this._voiceCfi);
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
     * back to where the voice starts in it.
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
        this._voiceCfi = null;
        this._textMarkService.clearLayer(TextMarkLayerEnum.ReadAloud);
    }

    /**
     * The pages of the mark shown now: none without a mark, one entry with
     * one, which is null when its pages aren't known.
     */
    private _listMarkedPages(): (ReadAloudMarkedPagesEntity | null)[] {
        return this._sentence === null
            ? []
            : [this._readAloudHighlightRepository.findMarkedPages(this._sentence)];
    }

    /**
     * Tells Flutter which pages look different now: those a mark went from and
     * those it came to, [markedPages]. It keeps pictures of the pages for the
     * page-turn animation, which would go on showing the old mark. Names the
     * pages so that the others keep their pictures, as the mark moves with
     * every sentence; no page is named when some aren't known, or when the
     * mark went to another section.
     */
    private _sendPageMarksRepainted(
        markedPages: readonly (ReadAloudMarkedPagesEntity | null)[],
    ): void {
        if (markedPages.length === 0) {
            return;
        }
        const known = markedPages.filter((marked) => marked !== null);
        const [first] = known;
        if (known.length < markedPages.length
            || known.some((marked) => marked.sectionCfi !== first.sectionCfi)) {
            this._readAloudHostRepository.sendPageMarksRepainted(null);
            return;
        }
        const pages = new Set(known.flatMap((marked) => marked.pages));
        this._readAloudHostRepository.sendPageMarksRepainted(
            new ReadAloudMarkedPagesEntity(first.sectionCfi, [...pages]),
        );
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

    private _sendSpine(): void {
        this._readAloudHostRepository.sendSpine(this._readAloudBookRepository.buildSpine());
    }

    /**
     * The voice reached [cfi]: shows it, unless the reader is turning a page, and
     * keeps it for the next re-layout.
     */
    private _followCfi(cfi: string): void {
        this._voiceCfi = cfi;
        if (this._isPageTurning) {
            return;
        }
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
