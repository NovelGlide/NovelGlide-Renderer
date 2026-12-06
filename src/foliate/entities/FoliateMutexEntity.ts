/**
 * A FIFO mutex providing single-holder serial execution — the renderer twin of
 * the host's mutex, for the same reason: an async critical section is
 * serialized with a named primitive, never a hand-rolled promise chain or an
 * ad-hoc `isRunning` flag.
 *
 * FIFO ordering across {@link lockAsync} callers prevents starvation — a
 * continuous stream of new lockers can never indefinitely preempt an earlier
 * waiter.
 *
 * **Not re-entrant:** locking from inside a held region deadlocks.
 *
 * Canonical usage — acquire, then `try` / `finally release()`, so a throw
 * inside the section cannot leak the lock:
 *
 *     await mutex.lockAsync();
 *     try {
 *         await doWork();
 *     } finally {
 *         mutex.release();
 *     }
 */
export class FoliateMutexEntity {
    /** Resolvers for callers queued behind the current holder, in arrival order. */
    private readonly _waiters: Array<() => void> = [];

    private _isLocked: boolean = false;

    get isLocked(): boolean {
        return this._isLocked;
    }

    /**
     * Acquires the lock, resolving once the caller is the sole holder. The caller
     * MUST {@link release} when done.
     */
    lockAsync(): Promise<void> {
        if (!this._isLocked) {
            this._isLocked = true;
            return Promise.resolve();
        }
        return new Promise<void>((resolve) => {
            this._waiters.push(resolve);
        });
    }

    /**
     * Releases the lock, handing off directly to the head waiter when one is
     * queued. Must be called by the current holder.
     */
    release(): void {
        const resumeNextWaiter = this._waiters.shift();
        if (resumeNextWaiter === undefined) {
            this._isLocked = false;
            return;
        }

        // `_isLocked` deliberately stays true: an atomic hand-off, so a
        // `lockAsync()` racing this release cannot jump ahead of the queue.
        resumeNextWaiter();
    }
}
