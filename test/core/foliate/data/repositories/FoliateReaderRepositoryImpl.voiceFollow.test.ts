import { FoliateGoToTargetEntity } from '@src/core/foliate/domain/entities/FoliateGoToTargetEntity';
import { FoliateVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateVoiceMoveEntity';
import { FoliateReaderRepositoryImpl } from '@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { FoliateVoicePageMoveError } from '@src/core/foliate/domain/exceptions/FoliateVoicePageMoveError';

/** Lets every queued microtask and timer callback run. */
async function settleAsync(): Promise<void> {
    for (let i = 0; i < 5; i++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

/** A page move that has not landed yet: what lands it, and what fails it. */
class PageMoveOnItsWay {
    constructor(
        readonly land: () => void,
        readonly fail: (reason: unknown) => void,
    ) {}
}

/**
 * The page moves a voice's follow is made of, standing in for the
 * repository's own: each one stays on its way until the test lands it, and
 * the targets it was asked to turn to are kept in order.
 */
class PageMoverFake {
    /** The section of each target turned to, in order. */
    readonly turnedTo: number[] = [];

    private readonly _onItsWay: PageMoveOnItsWay[] = [];

    private _moving = 0;

    get isPageMoving(): boolean {
        return this._moving > 0;
    }

    turnPageForwardAsync(): Promise<void> {
        return this._moveAsync();
    }

    gotoAsync(target: FoliateGoToTargetEntity): Promise<void> {
        this.turnedTo.push(target.index);
        return this._moveAsync();
    }

    /** The oldest page move on its way lands. */
    land(): void {
        this._onItsWay.shift()!.land();
    }

    /** The oldest page move on its way fails. */
    fail(reason: unknown): void {
        this._onItsWay.shift()!.fail(reason);
    }

    private async _moveAsync(): Promise<void> {
        this._moving += 1;
        try {
            await new Promise<void>((land, fail) => {
                this._onItsWay.push(new PageMoveOnItsWay(land, fail));
            });
        } finally {
            this._moving -= 1;
        }
    }
}

/** A repository whose page moves are [mover]'s, so only its voice follow is real. */
class VoiceFollowingRepository extends FoliateReaderRepositoryImpl {
    constructor(private readonly _mover: PageMoverFake) {
        super({ broadcastStyles: jest.fn() } as never, null as never, null as never, null as never, null as never);
    }

    override get isPageMoving(): boolean {
        return this._mover.isPageMoving;
    }

    override turnPageForwardAsync(): Promise<void> {
        return this._mover.turnPageForwardAsync();
    }

    override async gotoAsync(target: FoliateGoToTargetEntity): Promise<boolean> {
        await this._mover.gotoAsync(target);
        return true;
    }
}

describe('FoliateReaderRepositoryImpl voice follow', () => {
    const voice = {};

    let mover: PageMoverFake;
    let follower: VoiceFollowingRepository;

    function moveOf(index: number): FoliateVoiceMoveEntity {
        return new FoliateVoiceMoveEntity(voice, new FoliateGoToTargetEntity(index, () => document.createRange()));
    }

    beforeEach(() => {
        mover = new PageMoverFake();
        follower = new VoiceFollowingRepository(mover);
    });

    it('a move that lands resolves true once the view is there, and not before', async () => {
        const onArrival = jest.fn();
        const move = follower.followVoiceAsync(moveOf(1));
        move.then(onArrival).catch(() => undefined);
        await settleAsync();
        expect(onArrival).not.toHaveBeenCalled();

        mover.land();

        await expect(move).resolves.toBe(true);
        expect(follower.isViewSettled).toBe(true);
    });

    it('a later move takes over from one on its way: the earlier one still lands but resolves false, the later one resolves true', async () => {
        const earlier = follower.followVoiceAsync(moveOf(1));
        await settleAsync();
        const later = follower.followVoiceAsync(moveOf(2));
        await settleAsync();

        mover.land();
        await settleAsync();
        mover.land();

        await expect(earlier).resolves.toBe(false);
        await expect(later).resolves.toBe(true);
        expect(mover.turnedTo).toEqual([1, 2]);
    });

    it('a later move takes over from one still waiting behind another: the waiting one never turns the view and resolves false', async () => {
        const first = follower.followVoiceAsync(moveOf(1));
        await settleAsync();
        const skipped = follower.followVoiceAsync(moveOf(2));
        const last = follower.followVoiceAsync(moveOf(3));
        await settleAsync();

        mover.land();
        await settleAsync();
        mover.land();

        await expect(first).resolves.toBe(false);
        await expect(skipped).resolves.toBe(false);
        await expect(last).resolves.toBe(true);
        expect(mover.turnedTo).toEqual([1, 3]);
    });

    it('a move to the same place asked for again while the first is on its way takes over from it: the view goes there again', async () => {
        const asked = follower.followVoiceAsync(moveOf(1));
        await settleAsync();
        const askedAgain = follower.followVoiceAsync(moveOf(1));
        await settleAsync();
        expect(mover.turnedTo).toEqual([1]);

        mover.land();
        await settleAsync();
        mover.land();

        await expect(asked).resolves.toBe(false);
        await expect(askedAgain).resolves.toBe(true);
        expect(mover.turnedTo).toEqual([1, 1]);
        expect(follower.isViewSettled).toBe(true);
    });

    it('the voice stops while a move of its is on its way: the move resolves false, and the view is settled once it lands', async () => {
        const move = follower.followVoiceAsync(moveOf(1));
        await settleAsync();

        follower.stopFollowingVoice(voice);
        mover.land();

        await expect(move).resolves.toBe(false);
        expect(follower.isViewSettled).toBe(true);
    });

    it('another voice stops: a move of this voice goes on and arrives', async () => {
        const move = follower.followVoiceAsync(moveOf(1));
        await settleAsync();

        follower.stopFollowingVoice({});
        mover.land();

        await expect(move).resolves.toBe(true);
    });

    it('the view is not settled while a move is wanted or a page move is on its way', async () => {
        expect(follower.isViewSettled).toBe(true);
        const move = follower.followVoiceAsync(moveOf(1));
        await settleAsync();
        expect(follower.isViewSettled).toBe(false);

        mover.land();
        await move;
        expect(follower.isViewSettled).toBe(true);

        const readerMove = mover.turnPageForwardAsync();
        expect(follower.isViewSettled).toBe(false);
        mover.land();
        await readerMove;
        expect(follower.isViewSettled).toBe(true);
    });

    it('a page move that fails rejects the move with a FoliateVoicePageMoveError carrying the failure, and leaves the view settled for the next move', async () => {
        const failure = new Error('goTo failed');
        const move = follower.followVoiceAsync(moveOf(1));
        const rejection = expect(move).rejects.toMatchObject({
            name: 'FoliateVoicePageMoveError',
            cause: failure,
        });
        await settleAsync();

        mover.fail(failure);

        await rejection;
        await expect(move).rejects.toBeInstanceOf(FoliateVoicePageMoveError);
        expect(follower.isViewSettled).toBe(true);
        const next = follower.followVoiceAsync(moveOf(2));
        await settleAsync();
        mover.land();
        await expect(next).resolves.toBe(true);
    });

    it('the reader turns a page while the voice\'s own page move is on its way: the voice turns back to its target once the reader\'s page lands, and the move resolves true', async () => {
        const move = follower.followVoiceAsync(moveOf(1));
        await settleAsync();
        const readerMove = mover.turnPageForwardAsync();

        mover.land();
        await settleAsync();
        mover.land();
        await settleAsync();
        mover.land();

        await expect(move).resolves.toBe(true);
        await readerMove;
        expect(mover.turnedTo).toEqual([1, 1]);
        expect(follower.isViewSettled).toBe(true);
    });

    it('the reader turns a page again while the voice turns back: the voice turns back once more, after the reader\'s last page has landed', async () => {
        const move = follower.followVoiceAsync(moveOf(1));
        await settleAsync();
        const readerMove = mover.turnPageForwardAsync();
        mover.land();
        await settleAsync();
        const readerMoveAgain = mover.turnPageForwardAsync();
        // The reader's first page, then the voice's second move.
        mover.land();
        await settleAsync();
        mover.land();
        await settleAsync();
        expect(mover.turnedTo).toEqual([1, 1, 1]);
        expect(follower.isViewSettled).toBe(false);

        // The reader's second page, then the voice's third move.
        mover.land();
        await settleAsync();
        mover.land();

        await expect(move).resolves.toBe(true);
        await readerMove;
        await readerMoveAgain;
        expect(mover.turnedTo).toEqual([1, 1, 1]);
        expect(follower.isViewSettled).toBe(true);
    });

    it('the voice stops while the reader\'s page move lands after its own: it does not turn back', async () => {
        const move = follower.followVoiceAsync(moveOf(1));
        await settleAsync();
        const readerMove = mover.turnPageForwardAsync();

        follower.stopFollowingVoice(voice);
        mover.land();
        await settleAsync();
        mover.land();

        await expect(move).resolves.toBe(false);
        await readerMove;
        expect(mover.turnedTo).toEqual([1]);
        expect(follower.isViewSettled).toBe(true);
    });

    it('the reader\'s page lands before the voice\'s own page move: the voice turns to its target once and does not turn back', async () => {
        const readerMove = mover.turnPageForwardAsync();
        const move = follower.followVoiceAsync(moveOf(1));
        await settleAsync();

        mover.land();
        await readerMove;
        await settleAsync();
        mover.land();

        await expect(move).resolves.toBe(true);
        expect(mover.turnedTo).toEqual([1]);
        expect(follower.isViewSettled).toBe(true);
    });

    it('a move taken over while its page move is on its way does not turn back to its own target, though the reader\'s page move is also on its way', async () => {
        const earlier = follower.followVoiceAsync(moveOf(1));
        await settleAsync();
        const readerMove = mover.turnPageForwardAsync();
        const later = follower.followVoiceAsync(moveOf(2));
        await settleAsync();

        mover.land();
        await settleAsync();

        expect(mover.turnedTo).toEqual([1, 2]);
        mover.land();
        await settleAsync();
        mover.land();
        await settleAsync();
        await expect(earlier).resolves.toBe(false);
        await expect(later).resolves.toBe(true);
        await readerMove;
    });

    it('a move asked for is not settled before it has started: it is wanted though no page move is on its way yet', () => {
        follower.followVoiceAsync(moveOf(1)).catch(() => undefined);

        expect(mover.isPageMoving).toBe(false);
        expect(follower.isViewSettled).toBe(false);
    });

    it('a move whose page move fails after a later move took over leaves the later one wanted: it turns and arrives', async () => {
        const failure = new Error('goTo failed');
        const earlier = follower.followVoiceAsync(moveOf(1));
        const rejection = expect(earlier).rejects.toBeInstanceOf(FoliateVoicePageMoveError);
        await settleAsync();
        const later = follower.followVoiceAsync(moveOf(2));
        await settleAsync();

        mover.fail(failure);
        await rejection;
        await settleAsync();

        expect(mover.turnedTo).toEqual([1, 2]);
        mover.land();
        await expect(later).resolves.toBe(true);
    });
});
