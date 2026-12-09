import type { FoliateGoToTargetEntity } from '../../domain/entities/FoliateGoToTargetEntity';
import { FoliateMutexEntity } from '../../domain/entities/FoliateMutexEntity';
import { FoliateQueuedVoiceMoveEntity } from '../../domain/entities/FoliateQueuedVoiceMoveEntity';
import type { FoliateVoiceMoveEntity } from '../../domain/entities/FoliateVoiceMoveEntity';
import { FoliateVoicePageMoveException } from '../../domain/exceptions/FoliateVoicePageMoveException';

/**
 * The page moves a voice's move is made of: `FoliateReaderRepositoryImpl`'s, each queued behind
 * every page move already asked for (gotcha 30).
 */
export interface FoliateVoicePageMover {
    /** Whether a page move asked for has not landed yet. */
    readonly isPageMoving: boolean;
    turnPageForwardAsync(): Promise<void>;
    goToSectionAsync(target: FoliateGoToTargetEntity): Promise<void>;
}

/**
 * Moves the view on a voice's behalf:
 * one move at a time, a later move taking over from an earlier one. Every
 * move a voice makes to follow what it reads goes through here. A voice's
 * other page moves — turning to where a playback starts, turning on once a
 * page is read — run in its playback's own order, never beside one of these.
 * The voices hand over to one another, so the stop of the voice that handed
 * over can arrive after the next voice has started following; a move is
 * therefore named by its voice, and only that voice's own stop ends it.
 */
export class FoliateVoicePageDataSource {
    private readonly _voicePageMover: FoliateVoicePageMover;

    /**
     * The move the voice wants now; null when it wants none. Its identity is
     * whether a move is still wanted: one no longer wanted was taken over by a
     * later one, or the voice stopped. A promise cannot be cancelled, nor
     * foliate's `#display` reached, so a move taken over while on its way still
     * lands; it is only never asked for again.
     */
    private _wanted: FoliateQueuedVoiceMoveEntity | null = null;

    /** The voice's moves, one at a time: one taken over while it waits never starts. */
    private readonly _mutex: FoliateMutexEntity = new FoliateMutexEntity();

    constructor(voicePageMover: FoliateVoicePageMover) {
        this._voicePageMover = voicePageMover;
    }

    /** Whether no page move, the reader's or a voice's, is waiting or on its way. */
    get isSettled(): boolean {
        return this._wanted === null && !this._voicePageMover.isPageMoving;
    }

    /**
     * Moves the view as [move] says, once the voice's earlier moves are done.
     * Resolves to whether it arrived: false when a later move took over from
     * it or the voice stopped first. Rejects with a {@link FoliateVoicePageMoveException}
     * when a page move fails.
     */
    followAsync(move: FoliateVoiceMoveEntity): Promise<boolean> {
        const wanted = this._wanted;
        if (wanted !== null && wanted.key === move.key) {
            return wanted.promise;
        }
        // The move names its entry only after it has waited for the lock,
        // when this one is built.
        const entry: FoliateQueuedVoiceMoveEntity = new FoliateQueuedVoiceMoveEntity(
            move.voice,
            move.key,
            this._moveAsync(() => entry, move),
        );
        this._wanted = entry;
        return entry.promise;
    }

    /**
     * [voice] stopped: a move of its waiting never starts, and one on its
     * way is not asked for again.
     */
    stop(voice: object): void {
        if (this._wanted?.voice === voice) {
            this._wanted = null;
        }
    }

    private async _moveAsync(
        findQueuedEntry: () => FoliateQueuedVoiceMoveEntity,
        move: FoliateVoiceMoveEntity,
    ): Promise<boolean> {
        await this._mutex.lockAsync();
        const entry = findQueuedEntry();
        try {
            if (this._wanted !== entry) {
                return false;
            }
            try {
                if (move.isNextPage) {
                    await this._voicePageMover.turnPageForwardAsync();
                } else {
                    await this._turnToAsync(move);
                }
                await this._turnBackAsync(entry, move);
            } catch (e: unknown) {
                if (this._wanted === entry) {
                    this._wanted = null;
                }
                throw new FoliateVoicePageMoveException(e);
            }
            if (this._wanted !== entry) {
                return false;
            }
            this._wanted = null;
            move.arrive();
            return true;
        } finally {
            this._mutex.release();
        }
    }

    /**
     * Turns to [move]'s target again while [entry] is still wanted and a page
     * move has not landed. The voice holds the lock, so that move is the
     * reader's: page moves land in the order asked for, so one the reader
     * asked for while the voice's was on its way lands after it.
     */
    private async _turnBackAsync(
        entry: FoliateQueuedVoiceMoveEntity,
        move: FoliateVoiceMoveEntity,
    ): Promise<void> {
        if (this._wanted === entry && this._voicePageMover.isPageMoving) {
            await this._turnToAsync(move);
            await this._turnBackAsync(entry, move);
        }
    }

    /**
     * Turns to [move]'s target, then its pages on. Settles with the last page
     * move itself, not a step later: a page move the reader asks for meanwhile
     * is only seen while it has not landed.
     */
    private async _turnToAsync(move: FoliateVoiceMoveEntity): Promise<void> {
        await this._voicePageMover.goToSectionAsync(move.target);
        await this._readOnAsync(move.pagesOn);
    }

    /** Turns [pages] pages on, one after the last one has landed. */
    private async _readOnAsync(pages: number): Promise<void> {
        if (pages > 0) {
            await this._voicePageMover.turnPageForwardAsync();
            await this._readOnAsync(pages - 1);
        }
    }
}
