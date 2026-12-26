import type { FoliateGoToTargetEntity } from '@src/core/foliate/domain/entities/FoliateGoToTargetEntity';
import type { FoliateVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateVoiceMoveEntity';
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

    turnedForward = 0;

    private readonly _onItsWay: PageMoveOnItsWay[] = [];

    private _moving = 0;

    get isPageMoving(): boolean {
        return this._moving > 0;
    }

    turnPageForwardAsync(): Promise<void> {
        this.turnedForward += 1;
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

    function moveOf(key: string, index: number, arrive: () => void = () => undefined): FoliateVoiceMoveEntity {
        return {
            voice,
            key,
            target: { index, anchor: () => document.createRange() },
            pagesOn: 0,
            isNextPage: false,
            arrive,
        };
    }

    beforeEach(() => {
        mover = new PageMoverFake();
        follower = new VoiceFollowingRepository(mover);
    });

    it('a move that lands resolves true, running arrive once the view is there and not before', async () => {
        const arrive = jest.fn();
        const move = follower.followVoiceAsync(moveOf('a', 1, arrive));
        await settleAsync();
        expect(arrive).not.toHaveBeenCalled();

        mover.land();

        await expect(move).resolves.toBe(true);
        expect(arrive).toHaveBeenCalledTimes(1);
        expect(follower.isViewSettled).toBe(true);
    });

    it('a later move takes over from one on its way: the earlier one still lands but resolves false and does not arrive, the later one arrives', async () => {
        const arriveEarlier = jest.fn();
        const arriveLater = jest.fn();
        const earlier = follower.followVoiceAsync(moveOf('a', 1, arriveEarlier));
        await settleAsync();
        const later = follower.followVoiceAsync(moveOf('b', 2, arriveLater));
        await settleAsync();

        mover.land();
        await settleAsync();
        mover.land();

        await expect(earlier).resolves.toBe(false);
        await expect(later).resolves.toBe(true);
        expect(mover.turnedTo).toEqual([1, 2]);
        expect(arriveEarlier).not.toHaveBeenCalled();
        expect(arriveLater).toHaveBeenCalledTimes(1);
    });

    it('a later move takes over from one still waiting behind another: the waiting one never turns the view and resolves false', async () => {
        const arriveSkipped = jest.fn();
        const first = follower.followVoiceAsync(moveOf('a', 1));
        await settleAsync();
        const skipped = follower.followVoiceAsync(moveOf('b', 2, arriveSkipped));
        const last = follower.followVoiceAsync(moveOf('c', 3));
        await settleAsync();

        mover.land();
        await settleAsync();
        mover.land();

        await expect(first).resolves.toBe(false);
        await expect(skipped).resolves.toBe(false);
        await expect(last).resolves.toBe(true);
        expect(mover.turnedTo).toEqual([1, 3]);
        expect(arriveSkipped).not.toHaveBeenCalled();
    });

    it('a move asked for again while on its way is joined: it turns the view once and both callers get its result', async () => {
        const arrive = jest.fn();
        const asked = follower.followVoiceAsync(moveOf('a', 1, arrive));
        const askedAgain = follower.followVoiceAsync(moveOf('a', 1, arrive));
        await settleAsync();

        mover.land();

        await expect(asked).resolves.toBe(true);
        await expect(askedAgain).resolves.toBe(true);
        expect(mover.turnedTo).toEqual([1]);
        expect(arrive).toHaveBeenCalledTimes(1);
    });

    it('the voice stops while a move of its is on its way: the move resolves false and does not arrive, and the view is settled once it lands', async () => {
        const arrive = jest.fn();
        const move = follower.followVoiceAsync(moveOf('a', 1, arrive));
        await settleAsync();

        follower.stopFollowingVoice(voice);
        mover.land();

        await expect(move).resolves.toBe(false);
        expect(arrive).not.toHaveBeenCalled();
        expect(follower.isViewSettled).toBe(true);
    });

    it('another voice stops: a move of this voice goes on and arrives', async () => {
        const arrive = jest.fn();
        const move = follower.followVoiceAsync(moveOf('a', 1, arrive));
        await settleAsync();

        follower.stopFollowingVoice({});
        mover.land();

        await expect(move).resolves.toBe(true);
        expect(arrive).toHaveBeenCalledTimes(1);
    });

    it('the view is not settled while a move is wanted or a page move is on its way', async () => {
        expect(follower.isViewSettled).toBe(true);
        const move = follower.followVoiceAsync(moveOf('a', 1));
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
        const arrive = jest.fn();
        const move = follower.followVoiceAsync(moveOf('a', 1, arrive));
        const rejection = expect(move).rejects.toMatchObject({
            name: 'FoliateVoicePageMoveError',
            cause: failure,
        });
        await settleAsync();

        mover.fail(failure);

        await rejection;
        await expect(move).rejects.toBeInstanceOf(FoliateVoicePageMoveError);
        expect(arrive).not.toHaveBeenCalled();
        expect(follower.isViewSettled).toBe(true);
        const next = follower.followVoiceAsync(moveOf('b', 2));
        await settleAsync();
        mover.land();
        await expect(next).resolves.toBe(true);
    });

    it('the reader turns a page while the voice\'s own page move is on its way: the voice turns back to its target once the reader\'s page lands, and the move resolves true', async () => {
        const arrive = jest.fn();
        const move = follower.followVoiceAsync(moveOf('a', 1, arrive));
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
        expect(arrive).toHaveBeenCalledTimes(1);
        expect(follower.isViewSettled).toBe(true);
    });

    it('the reader\'s page lands before the voice\'s own page move: the voice turns to its target once and does not turn back', async () => {
        const readerMove = mover.turnPageForwardAsync();
        const move = follower.followVoiceAsync(moveOf('a', 1));
        await settleAsync();

        mover.land();
        await readerMove;
        await settleAsync();
        mover.land();

        await expect(move).resolves.toBe(true);
        expect(mover.turnedTo).toEqual([1]);
        expect(follower.isViewSettled).toBe(true);
    });

    it('a move with pages on turns to its target, then turns exactly that many pages, one after the last has landed', async () => {
        const arrive = jest.fn();
        const move = follower.followVoiceAsync({ ...moveOf('a', 1, arrive), pagesOn: 2 });
        await settleAsync();
        expect(mover.turnedForward).toBe(0);

        mover.land();
        await settleAsync();
        expect(mover.turnedForward).toBe(1);

        mover.land();
        await settleAsync();
        expect(mover.turnedForward).toBe(2);

        mover.land();
        await settleAsync();
        expect(mover.turnedForward).toBe(2);
        await expect(move).resolves.toBe(true);
        expect(arrive).toHaveBeenCalledTimes(1);
    });

    it('a move taken over while its page move is on its way does not turn back to its own target, though the reader\'s page move is also on its way', async () => {
        const earlier = follower.followVoiceAsync(moveOf('a', 1));
        await settleAsync();
        const readerMove = mover.turnPageForwardAsync();
        const later = follower.followVoiceAsync(moveOf('b', 2));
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
        follower.followVoiceAsync(moveOf('a', 1)).catch(() => undefined);

        expect(mover.isPageMoving).toBe(false);
        expect(follower.isViewSettled).toBe(false);
    });

    it('a move to the next page turns one page forward and turns to no target', async () => {
        const arrive = jest.fn();
        const move = follower.followVoiceAsync({ ...moveOf('a', 1, arrive), isNextPage: true });
        await settleAsync();

        expect([mover.turnedForward, mover.turnedTo]).toEqual([1, []]);
        mover.land();
        await expect(move).resolves.toBe(true);
        expect(arrive).toHaveBeenCalledTimes(1);
    });

    it('a move whose page move fails after a later move took over leaves the later one wanted: it turns and arrives', async () => {
        const failure = new Error('goTo failed');
        const earlier = follower.followVoiceAsync(moveOf('a', 1));
        const rejection = expect(earlier).rejects.toBeInstanceOf(FoliateVoicePageMoveError);
        await settleAsync();
        const arriveLater = jest.fn();
        const later = follower.followVoiceAsync(moveOf('b', 2, arriveLater));
        await settleAsync();

        mover.fail(failure);
        await rejection;
        await settleAsync();

        expect(mover.turnedTo).toEqual([1, 2]);
        mover.land();
        await expect(later).resolves.toBe(true);
        expect(arriveLater).toHaveBeenCalledTimes(1);
    });
});
