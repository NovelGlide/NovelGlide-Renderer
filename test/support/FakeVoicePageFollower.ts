import type { FoliateGoToTargetEntity } from '@src/core/foliate/domain/entities/FoliateGoToTargetEntity';
import { FoliateMutexEntity } from '@src/core/foliate/domain/entities/FoliateMutexEntity';
import { FoliateQueuedVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateQueuedVoiceMoveEntity';
import type { FoliateVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateVoiceMoveEntity';
import { FoliateVoicePageMoveError } from '@src/core/foliate/domain/exceptions/FoliateVoicePageMoveError';

/** The page moves of a fake reader a voice's move is made of. */
export interface FakeVoicePageMover {
    readonly isPageMoving: boolean;
    turnPageForwardAsync(): Promise<void>;
    goToSectionAsync(target: FoliateGoToTargetEntity): Promise<void>;
}

/**
 * A fake reader's `followVoiceAsync`, `stopFollowingVoice` and
 * `isViewSettled`, as `FoliateReaderRepositoryImpl` keeps them: one move at a
 * time, a later move taking over from an earlier one, a move ended only by
 * its own voice's stop, over the page moves of [_mover].
 */
export class FakeVoicePageFollower {
    private _wanted: FoliateQueuedVoiceMoveEntity | null = null;

    private readonly _mutex = new FoliateMutexEntity();

    constructor(private readonly _mover: FakeVoicePageMover) {}

    get isSettled(): boolean {
        return this._wanted === null && !this._mover.isPageMoving;
    }

    followAsync(move: FoliateVoiceMoveEntity): Promise<boolean> {
        const wanted = this._wanted;
        if (wanted !== null && wanted.key === move.key) {
            return wanted.promise;
        }
        const entry: FoliateQueuedVoiceMoveEntity = new FoliateQueuedVoiceMoveEntity(
            move.voice,
            move.key,
            this._moveAsync(() => entry, move),
        );
        this._wanted = entry;
        return entry.promise;
    }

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
                    await this._mover.turnPageForwardAsync();
                } else {
                    await this._turnToAsync(move);
                }
                while (this._wanted === entry && this._mover.isPageMoving) {
                    await this._turnToAsync(move);
                }
            } catch (e: unknown) {
                if (this._wanted === entry) {
                    this._wanted = null;
                }
                throw new FoliateVoicePageMoveError(e);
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

    private async _turnToAsync(move: FoliateVoiceMoveEntity): Promise<void> {
        await this._mover.goToSectionAsync(move.target);
        for (let page = 0; page < move.pagesOn; page += 1) {
            await this._mover.turnPageForwardAsync();
        }
    }
}
