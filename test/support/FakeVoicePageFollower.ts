import type { FoliateGoToTargetEntity } from '@src/core/foliate/domain/entities/FoliateGoToTargetEntity';
import { FoliateMutexEntity } from '@src/core/foliate/domain/entities/FoliateMutexEntity';
import type { FoliateVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateVoiceMoveEntity';
import { FoliateVoicePageMoveError } from '@src/core/foliate/domain/exceptions/FoliateVoicePageMoveError';

/** The page moves of a fake reader a voice's move is made of. */
export interface FakeVoicePageMover {
    readonly isPageMoving: boolean;
    gotoAsync(target: FoliateGoToTargetEntity): Promise<void>;
}

/**
 * A fake reader's `followVoiceAsync`, `stopFollowingVoice` and
 * `isViewSettled`, as `FoliateReaderRepositoryImpl` keeps them: one move at a
 * time, a later move taking over from an earlier one, a move ended only by
 * its own voice's stop, over the page moves of [_mover].
 */
export class FakeVoicePageFollower {
    private _wanted: FoliateVoiceMoveEntity | null = null;

    private readonly _mutex = new FoliateMutexEntity();

    constructor(private readonly _mover: FakeVoicePageMover) {}

    get isSettled(): boolean {
        return this._wanted === null && !this._mover.isPageMoving;
    }

    async followAsync(move: FoliateVoiceMoveEntity): Promise<boolean> {
        this._wanted = move;
        await this._mutex.lockAsync();
        try {
            if (this._wanted !== move) {
                return false;
            }
            await this._mover.gotoAsync(move.target);
            if (this._wanted !== move) {
                return false;
            }
            if (!this._mover.isPageMoving) {
                this._wanted = null;
                return true;
            }
        } catch (e: unknown) {
            if (this._wanted === move) {
                this._wanted = null;
            }
            throw new FoliateVoicePageMoveError(e);
        } finally {
            this._mutex.release();
        }
        return this.followAsync(move);
    }

    stop(voice: object): void {
        if (this._wanted?.voice === voice) {
            this._wanted = null;
        }
    }
}
