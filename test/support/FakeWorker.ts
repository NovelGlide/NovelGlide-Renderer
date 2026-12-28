/** A worker that notes what it is sent and answers when the test says so. */
export class FakeWorker extends EventTarget {
    /** Every worker started since {@link install}, in order. */
    static started: FakeWorker[] = [];

    readonly postMessage = jest.fn();

    readonly terminate = jest.fn();

    constructor(readonly path: string) {
        super();
        FakeWorker.started.push(this);
    }

    /** Puts it in the place of `Worker`, which jsdom lacks. */
    static install(): void {
        FakeWorker.started = [];
        Object.assign(globalThis, { Worker: FakeWorker });
    }

    static uninstall(): void {
        Reflect.deleteProperty(globalThis, 'Worker');
    }

    /** The worker posts [data] to the page. */
    reply(data: unknown): void {
        this.dispatchEvent(new MessageEvent('message', { data }));
    }

    /** The worker's script could not be loaded, or threw. */
    fail(message: string): void {
        this.dispatchEvent(new ErrorEvent('error', { message }));
    }
}
