import type { BookTextReadableFinder } from '../book-text/BookTextReadableFinder';
import type { FlutterChannel } from '../flutter/FlutterChannel';
import type { FoliateBridge } from '../foliate/FoliateBridge';
import type { TextMarkService } from '../text-mark/TextMarkService';
import { ReadAloudElementRangesRequestDto } from './dto/ReadAloudElementRangesRequestDto';
import { ReadAloudFollowCfiDto } from './dto/ReadAloudFollowCfiDto';
import { ReadAloudHighlightDto } from './dto/ReadAloudHighlightDto';
import { ReadAloudOffsetInRangeRequestDto } from './dto/ReadAloudOffsetInRangeRequestDto';
import type { ReadAloudPageTurnsDto } from './dto/ReadAloudPageTurnsDto';
import type { ReadAloudReplyDto } from './dto/ReadAloudReplyDto';
import { ReadAloudSentenceBeforeRequestDto } from './dto/ReadAloudSentenceBeforeRequestDto';
import { ReadAloudSentencesFailedDto } from './dto/ReadAloudSentencesFailedDto';
import { ReadAloudSentencesRequestDto } from './dto/ReadAloudSentencesRequestDto';
import { ReadAloudBookReporter } from './runners/ReadAloudBookReporter';
import { ReadAloudHighlightPainter } from './runners/ReadAloudHighlightPainter';
import { ReadAloudPageFollower } from './runners/ReadAloudPageFollower';
import { ReadAloudSentenceFinder } from './runners/ReadAloudSentenceFinder';

/** What the container hands a `ReadAloudService`. */
export interface ReadAloudServiceDependencies {
    readonly flutterChannel: FlutterChannel;
    readonly foliateBridge: FoliateBridge;
    readonly textMarkService: TextMarkService;
    readonly bookTextReadableFinder: BookTextReadableFinder;
}

/**
 * Read-aloud's one entrance for Flutter: it takes the 8 routes and sends the
 * 5 messages, and its runners work out what each carries.
 *
 * Inbound (Flutter → renderer):
 * - `readAloudSentences`, `readAloudSentenceBefore`, `readAloudElementRanges`,
 *   `readAloudOffsetInRange` — answered by `ReadAloudSentenceFinder` under the
 *   request's own `requestId`, whatever else is in flight; `readAloudSentencesFailed`
 *   when the section cannot be read, and not at all when malformed.
 * - `readAloudHighlight`, `readAloudClearHighlight` — `ReadAloudHighlightPainter`
 *   marks and clears; `readAloudPageTurns` answers a highlight, unless it was
 *   replaced or cleared first.
 * - `readAloudSpine` — answered with `readAloudSpine {sections}`.
 * - `narrationFollowCfi {cfi}` — `ReadAloudPageFollower` shows `cfi` when it is
 *   not on screen already.
 *
 * Outbound (renderer → Flutter): `readAloudSentencesFailed`,
 * `readAloudPageTurns`, `readAloudSpine`, `narrationToc` (once per book open)
 * and `narrationCurrentSection` (when the section in view changes), the
 * last two from {@link reportToc} and {@link reportCurrentSection}.
 */
export class ReadAloudService {
    private readonly _flutterChannel: FlutterChannel;
    private readonly _foliateBridge: FoliateBridge;

    private readonly _readAloudSentenceFinder: ReadAloudSentenceFinder;
    private readonly _readAloudHighlightPainter: ReadAloudHighlightPainter;
    private readonly _readAloudBookReporter: ReadAloudBookReporter;
    private readonly _readAloudPageFollower: ReadAloudPageFollower;

    constructor({
        flutterChannel,
        foliateBridge,
        textMarkService,
        bookTextReadableFinder,
    }: ReadAloudServiceDependencies) {
        this._flutterChannel = flutterChannel;
        this._foliateBridge = foliateBridge;
        this._readAloudSentenceFinder = new ReadAloudSentenceFinder(
            foliateBridge,
            bookTextReadableFinder,
        );
        this._readAloudPageFollower = new ReadAloudPageFollower(foliateBridge);
        this._readAloudHighlightPainter = new ReadAloudHighlightPainter(
            foliateBridge,
            textMarkService,
            this._readAloudPageFollower,
            bookTextReadableFinder,
        );
        this._readAloudBookReporter = new ReadAloudBookReporter(foliateBridge);

        this._flutterChannel.register('readAloudSentences', this._onSentencesRequest.bind(this));
        this._flutterChannel.register('readAloudSentenceBefore', this._onSentenceBeforeRequest.bind(this));
        this._flutterChannel.register('readAloudElementRanges', this._onElementRangesRequest.bind(this));
        this._flutterChannel.register('readAloudOffsetInRange', this._onOffsetInRangeRequest.bind(this));
        this._flutterChannel.register('readAloudHighlight', this._onHighlight.bind(this));
        this._flutterChannel.register('readAloudClearHighlight', this._onClearHighlight.bind(this));
        this._flutterChannel.register('readAloudSpine', this._onSpine.bind(this));
        this._flutterChannel.register('narrationFollowCfi', this._onFollowCfi.bind(this));
    }

    /**
     * Reset per-book state. Called by `BookOpenService` right after
     * `view.open()` so a fresh book never carries the prior book's page
     * following or reported section.
     */
    handleBookOpened(): void {
        this._readAloudPageFollower.stopFollowing();
        this._readAloudBookReporter.resetBook();
    }

    /**
     * Sends the book's TOC chapter titles, once per book open; the host
     * caches them for the lock-screen label.
     */
    reportToc(): void {
        this._flutterChannel.send('narrationToc', this._readAloudBookReporter.buildToc());
    }

    /**
     * Sends the active spine section's href when it changes. Called by
     * `ReaderPageChangedRunner` on every active-view `relocate`, so only a real
     * section change reaches Flutter.
     */
    reportCurrentSection(): void {
        const section = this._readAloudBookReporter.buildCurrentSection();
        if (section !== null) {
            this._flutterChannel.send('narrationCurrentSection', section);
        }
    }

    /**
     * The layout settled: measures the highlighted sentence again and sends
     * where it turns a page now. Resolves once that is sent, or once it is
     * settled that none is.
     */
    async remeasureAsync(): Promise<void> {
        await this._sendPageTurnsAsync(this._readAloudHighlightPainter.remeasureAsync());
    }

    private _onSentencesRequest(data: unknown): void {
        const request = ReadAloudSentencesRequestDto.parse(data);
        if (request === null) {
            console.warn('readAloudSentences: malformed payload');
            return;
        }
        this._sendReplyAsync(
            'readAloudSentences',
            this._readAloudSentenceFinder.findSentencesAsync(request),
        );
    }

    private _onSentenceBeforeRequest(data: unknown): void {
        const request = ReadAloudSentenceBeforeRequestDto.parse(data);
        if (request === null) {
            console.warn('readAloudSentenceBefore: malformed payload');
            return;
        }
        this._sendReplyAsync(
            'readAloudSentenceBefore',
            this._readAloudSentenceFinder.findSentenceBeforeAsync(request),
        );
    }

    private _onElementRangesRequest(data: unknown): void {
        const request = ReadAloudElementRangesRequestDto.parse(data);
        if (request === null) {
            console.warn('readAloudElementRanges: malformed payload');
            return;
        }
        this._sendReplyAsync(
            'readAloudElementRanges',
            this._readAloudSentenceFinder.findElementRangesAsync(request),
        );
    }

    private _onOffsetInRangeRequest(data: unknown): void {
        const request = ReadAloudOffsetInRangeRequestDto.parse(data);
        if (request === null) {
            console.warn('readAloudOffsetInRange: malformed payload');
            return;
        }
        this._sendReplyAsync(
            'readAloudOffsetInRange',
            this._readAloudSentenceFinder.findOffsetInRangeAsync(request),
        );
    }

    /**
     * Sends [reply] on [route] once it is built, on `readAloudSentencesFailed`
     * when the section could not be read. Not awaited: only a programming
     * error rejects, and `console.error` hands it to `FlutterLogForwarder`,
     * which reports it with its stack.
     */
    private _sendReplyAsync(
        route: string,
        reply: Promise<ReadAloudReplyDto>,
    ): void {
        this._sendBuiltReplyAsync(route, reply)
            .catch((error: unknown) => console.error(error));
    }

    private async _sendBuiltReplyAsync(
        route: string,
        reply: Promise<ReadAloudReplyDto>,
    ): Promise<void> {
        const built = await reply;
        this._flutterChannel.send(
            built instanceof ReadAloudSentencesFailedDto ? 'readAloudSentencesFailed' : route,
            built,
        );
    }

    private _onHighlight(data: unknown): void {
        // A fixed-layout book has no sentence to mark: Dart is told it has none
        // to read (`readAloudSentencesFailed`) and never sends one (gotcha #43).
        if (this._foliateBridge.isFixedLayout) {
            return;
        }
        const highlight = ReadAloudHighlightDto.parse(data);
        if (highlight === null) {
            console.warn('readAloudHighlight: malformed payload');
            return;
        }
        // Not awaited: the answer is the `readAloudPageTurns` message, which a
        // later highlight or a clear withholds. Only a programming error
        // rejects, and `console.error` hands it to `FlutterLogForwarder`, which
        // reports it with its stack.
        this._sendPageTurnsAsync(this._readAloudHighlightPainter.highlightAsync(highlight))
            .catch((error: unknown) => console.error(error));
    }

    private _onClearHighlight(): void {
        this._readAloudHighlightPainter.clearHighlight();
    }

    /** Sends [pageTurns] once measured, unless it came to nothing. */
    private async _sendPageTurnsAsync(
        pageTurns: Promise<ReadAloudPageTurnsDto | null>,
    ): Promise<void> {
        const measured = await pageTurns;
        if (measured !== null) {
            this._flutterChannel.send('readAloudPageTurns', measured);
        }
    }

    private _onSpine(): void {
        this._flutterChannel.send('readAloudSpine', this._readAloudBookReporter.buildSpine());
    }

    private _onFollowCfi(data: unknown): void {
        if (this._foliateBridge.isFixedLayout) {
            return;
        }
        const follow = ReadAloudFollowCfiDto.parse(data);
        if (follow === null) {
            console.warn('narrationFollowCfi: malformed payload');
            return;
        }
        // The try/catch sees only the synchronous throw of an unresolvable CFI. The
        // returned promise is not awaited: a programming error rejecting it goes
        // to `console.error`, which `FlutterLogForwarder` reports with its stack.
        try {
            this._readAloudPageFollower.followCfiAsync(follow.cfi)
                .catch((error: unknown) => console.error(error));
        } catch (e: unknown) {
            console.warn('[Narration] follow cfi failed', e);
        }
    }
}
