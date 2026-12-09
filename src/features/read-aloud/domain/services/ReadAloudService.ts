import type { BookTextReadableService } from '../../../../core/book-text/domain/services/BookTextReadableService';
import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { FoliateReaderRepositoryImpl } from '../../../../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import type { TextMarkService } from '../../../text-mark/domain/services/TextMarkService';
import { ReadAloudElementRangesRequestDto } from '../../data/data_transfer_objects/ReadAloudElementRangesRequestDto';
import { ReadAloudFollowCfiDto } from '../../data/data_transfer_objects/ReadAloudFollowCfiDto';
import { ReadAloudHighlightDto } from '../../data/data_transfer_objects/ReadAloudHighlightDto';
import { ReadAloudOffsetInRangeRequestDto } from '../../data/data_transfer_objects/ReadAloudOffsetInRangeRequestDto';
import type { ReadAloudPageTurnsDto } from '../../data/data_transfer_objects/ReadAloudPageTurnsDto';
import type { ReadAloudReplyDto } from '../../data/data_transfer_objects/ReadAloudReplyDto';
import { ReadAloudSentenceBeforeRequestDto } from '../../data/data_transfer_objects/ReadAloudSentenceBeforeRequestDto';
import { ReadAloudSentencesFailedDto } from '../../data/data_transfer_objects/ReadAloudSentencesFailedDto';
import { ReadAloudSentencesRequestDto } from '../../data/data_transfer_objects/ReadAloudSentencesRequestDto';
import { ReadAloudBookReporter } from './ReadAloudBookReporter';
import { ReadAloudHighlightPainter } from './ReadAloudHighlightPainter';
import { ReadAloudPageFollower } from './ReadAloudPageFollower';
import { ReadAloudSentenceFinder } from './ReadAloudSentenceFinder';

/** What the container hands a `ReadAloudService`. */
export interface ReadAloudServiceDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
    readonly foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
    readonly textMarkService: TextMarkService;
    readonly bookTextReadableService: BookTextReadableService;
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
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    private readonly _readAloudSentenceFinder: ReadAloudSentenceFinder;
    private readonly _readAloudHighlightPainter: ReadAloudHighlightPainter;
    private readonly _readAloudBookReporter: ReadAloudBookReporter;
    private readonly _readAloudPageFollower: ReadAloudPageFollower;

    constructor({
        flutterChannelDataSource,
        foliateReaderRepositoryImpl,
        textMarkService,
        bookTextReadableService,
    }: ReadAloudServiceDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
        this._readAloudSentenceFinder = new ReadAloudSentenceFinder(
            foliateReaderRepositoryImpl,
            bookTextReadableService,
        );
        this._readAloudPageFollower = new ReadAloudPageFollower(foliateReaderRepositoryImpl);
        this._readAloudHighlightPainter = new ReadAloudHighlightPainter(
            foliateReaderRepositoryImpl,
            textMarkService,
            this._readAloudPageFollower,
            bookTextReadableService,
        );
        this._readAloudBookReporter = new ReadAloudBookReporter(foliateReaderRepositoryImpl);

        this._flutterChannelDataSource.register('readAloudSentences', this._onSentencesRequest.bind(this));
        this._flutterChannelDataSource.register('readAloudSentenceBefore', this._onSentenceBeforeRequest.bind(this));
        this._flutterChannelDataSource.register('readAloudElementRanges', this._onElementRangesRequest.bind(this));
        this._flutterChannelDataSource.register('readAloudOffsetInRange', this._onOffsetInRangeRequest.bind(this));
        this._flutterChannelDataSource.register('readAloudHighlight', this._onHighlight.bind(this));
        this._flutterChannelDataSource.register('readAloudClearHighlight', this._onClearHighlight.bind(this));
        this._flutterChannelDataSource.register('readAloudSpine', this._onSpine.bind(this));
        this._flutterChannelDataSource.register('narrationFollowCfi', this._onFollowCfi.bind(this));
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
        this._flutterChannelDataSource.send('narrationToc', this._readAloudBookReporter.buildToc());
    }

    /**
     * Sends the active spine section's href when it changes. Called by
     * `ReaderPageChangedService` on every active-view `relocate`, so only a real
     * section change reaches Flutter.
     */
    reportCurrentSection(): void {
        const section = this._readAloudBookReporter.buildCurrentSection();
        if (section !== null) {
            this._flutterChannelDataSource.send('narrationCurrentSection', section);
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
     * error rejects, and `console.error` hands it to `FlutterLogDataSource`,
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
        this._flutterChannelDataSource.send(
            built instanceof ReadAloudSentencesFailedDto ? 'readAloudSentencesFailed' : route,
            built,
        );
    }

    private _onHighlight(data: unknown): void {
        const highlight = ReadAloudHighlightDto.parse(data);
        if (highlight === null) {
            console.warn('readAloudHighlight: malformed payload');
            return;
        }
        // Not awaited: the answer is the `readAloudPageTurns` message, which a
        // later highlight or a clear withholds. Only a programming error
        // rejects, and `console.error` hands it to `FlutterLogDataSource`, which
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
            this._flutterChannelDataSource.send('readAloudPageTurns', measured);
        }
    }

    private _onSpine(): void {
        this._flutterChannelDataSource.send('readAloudSpine', this._readAloudBookReporter.buildSpine());
    }

    private _onFollowCfi(data: unknown): void {
        const follow = ReadAloudFollowCfiDto.parse(data);
        if (follow === null) {
            console.warn('narrationFollowCfi: malformed payload');
            return;
        }
        // The try/catch sees only the synchronous throw of an unresolvable CFI. The
        // returned promise is not awaited: a programming error rejecting it goes
        // to `console.error`, which `FlutterLogDataSource` reports with its stack.
        try {
            this._readAloudPageFollower.followCfiAsync(follow.cfi)
                .catch((error: unknown) => console.error(error));
        } catch (e: unknown) {
            console.warn('[Narration] follow cfi failed', e);
        }
    }
}
