/** How often {@link waitUntilAsync} looks again, in ms. */
const POLL_INTERVAL_MS = 5;

/** The longest {@link waitUntilAsync} waits, in ms: far past a slow runner, so only a real miss reaches it. */
const WAIT_LIMIT_MS = 2000;

/**
 * Resolves once [isDone] holds, looking every few ms, so a test waits for the
 * event it needs and not for a fixed time a slow runner could outlast. Rejects
 * with [what] in the message when [WAIT_LIMIT_MS] passes first.
 */
export async function waitUntilAsync(isDone: () => boolean, what: string): Promise<void> {
    const startedAt = Date.now();
    while (!isDone()) {
        if (Date.now() - startedAt > WAIT_LIMIT_MS) {
            throw new Error(`Gave up waiting for ${what} after ${WAIT_LIMIT_MS} ms`);
        }
        await new Promise<void>((resolve) => { setTimeout(resolve, POLL_INTERVAL_MS); });
    }
}
