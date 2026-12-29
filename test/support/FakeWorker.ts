/** A worker that notes what it is sent and answers when the test says so. */
export class FakeWorker {
    /** Every worker started since {@link install}, in order. */
    static started: FakeWorker[] = [];

    private readonly _listeners: [string, (event: Event) => void][] = [];

    readonly postMessage = jest.fn();

    readonly terminate = jest.fn();

    constructor(readonly path: string) {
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

    addEventListener(type: string, listener: (event: Event) => void): void {
        this._listeners.push([type, listener]);
    }

    /** What a listener throws reaches the test, where an `EventTarget` would keep it. */
    private _dispatch(event: Event): void {
        this._listeners.filter(([type]) => type === event.type).forEach(([, listener]) => listener(event));
    }

    /** The worker posts [data] to the page. */
    reply(data: unknown): void {
        this._dispatch(new MessageEvent('message', { data }));
    }

    /** The worker's script could not be loaded, or threw. */
    fail(message: string): void {
        this._dispatch(new ErrorEvent('error', { message }));
    }
}
