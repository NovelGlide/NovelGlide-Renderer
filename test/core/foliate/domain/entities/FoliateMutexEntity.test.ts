import { FoliateMutexEntity } from '@src/core/foliate/domain/entities/FoliateMutexEntity';

describe('FoliateMutexEntity', () => {
    /** Drains the pending microtask queue. */
    async function flush(): Promise<void> {
        await new Promise((resolve) => { setTimeout(resolve, 0); });
    }

    it(
        '[Scenario]: an uncontended lock is granted immediately and '
            + 'reports itself held',
        async () => {
            const mutex = new FoliateMutexEntity();
            expect(mutex.isLocked).toBe(false);

            await mutex.lockAsync();

            expect(mutex.isLocked).toBe(true);
        },
    );

    it(
        '[State Transition]: a second locker WAITS until the holder '
            + 'releases — the whole point of the primitive',
        async () => {
            const mutex = new FoliateMutexEntity();
            await mutex.lockAsync();
            let secondGranted = false;
            async function lockAndMarkAsync(): Promise<void> {
                await mutex.lockAsync();
                secondGranted = true;
            }
            const second = lockAndMarkAsync();

            await flush();
            expect(secondGranted).toBe(false);

            mutex.release();
            await second;

            expect(secondGranted).toBe(true);
        },
    );

    it(
        '[Scenario]: releasing with no waiter leaves the mutex free',
        async () => {
            const mutex = new FoliateMutexEntity();
            await mutex.lockAsync();

            mutex.release();

            expect(mutex.isLocked).toBe(false);
        },
    );

    it(
        '[Scenario]: waiters are granted in ARRIVAL order — FIFO is what '
            + 'stops a continuous stream of new lockers starving an earlier waiter',
        async () => {
            const mutex = new FoliateMutexEntity();
            const order: number[] = [];
            await mutex.lockAsync();
            const waiters = [1, 2, 3].map(async (n) => {
                await mutex.lockAsync();
                order.push(n);
                mutex.release();
            });

            mutex.release();
            await Promise.all(waiters);

            expect(order).toEqual([1, 2, 3]);
        },
    );

    it(
        '[Concurrency / FMEA]: a lockAsync issued in the SAME task as a '
            + 'release does not enter alongside the waiter being handed off — '
            + 'without the atomic hand-off BOTH would believe they hold the lock',
        async () => {
            const mutex = new FoliateMutexEntity();
            let inside = 0;
            let maxInside = 0;
            async function runSectionAsync(): Promise<void> {
                try {
                    inside += 1;
                    maxInside = Math.max(maxInside, inside);
                    await flush();
                    inside -= 1;
                } finally {
                    mutex.release();
                }
            }

            async function lockAndRunSectionAsync(): Promise<void> {
                await mutex.lockAsync();
                await runSectionAsync();
            }

            await mutex.lockAsync();
            const early = lockAndRunSectionAsync();

            // Release and, in the SAME task, ask for the lock again. `release()`
            // only resolves the waiter's promise — its continuation is a microtask
            // that has not run yet — so a `release()` that cleared `_isLocked`
            // would grant this caller straight away, beside the handed-off waiter.
            mutex.release();
            const late = lockAndRunSectionAsync();

            await Promise.all([early, late]);

            expect(maxInside).toBe(1);
        },
    );

    it(
        '[Scenario]: the section is serial under contention — a second '
            + 'holder never enters while the first is still inside',
        async () => {
            const mutex = new FoliateMutexEntity();
            let inside = 0;
            let maxInside = 0;
            async function runSectionAsync(): Promise<void> {
                await mutex.lockAsync();
                try {
                    inside += 1;
                    maxInside = Math.max(maxInside, inside);
                    await flush();
                    inside -= 1;
                } finally {
                    mutex.release();
                }
            }

            await Promise.all([runSectionAsync(), runSectionAsync(), runSectionAsync()]);

            expect(maxInside).toBe(1);
        },
    );
});
