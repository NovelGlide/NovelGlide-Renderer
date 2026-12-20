import { FlutterLogDataSource } from '@src/core/flutter/data/data_sources/FlutterLogDataSource';
import { FakeFlutterChannelDataSource } from './FakeFlutterChannelDataSource';
import { FakeAppApi } from './FakeAppApi';

/** One `reportError` message as Flutter receives it from an `Error`. */
export class ReportedError {
    readonly message: string;

    readonly source: string | null = null;

    readonly line: number | null = null;

    readonly column: number | null = null;

    readonly stack: string | null;

    readonly name: string | null;

    constructor(message: string, stack: string | null, name: string | null) {
        this.message = message;
        this.stack = stack;
        this.name = name;
    }
}

/** A message the page posted to Flutter, as the channel's `postMessage` received it. */
interface SentMessage {
    readonly route: string;
    readonly data: ReportedError;
}

/**
 * What Flutter is told about the errors a service lets go unhandled: a
 * `FakeFlutterChannelDataSource` (see {@link flutterChannelDataSource}) whose channel `postMessage` is a `jest.fn`, and
 * the real `FlutterLogDataSource` installed, which is what turns a `console.error(error)`
 * into a `reportError {message, stack}` (as in `FlutterLogDataSource.test.ts`, "once the
 * channel is connected").
 *
 * Call {@link install} before the service under test is built, and
 * {@link uninstall} after each test.
 */
export class ReportedErrors {
    private readonly _originalLog = console.log;

    private readonly _originalWarn = console.warn;

    private readonly _originalError = console.error;

    private _postMessage: jest.Mock | null = null;

    private _flutterChannelDataSource: FakeFlutterChannelDataSource | null = null;

    install(): void {
        // A fresh channel per install, so no route of an earlier test is still registered.
        (window as any).appApi = undefined;
        // The native console the bridge keeps, silenced.
        console.warn = jest.fn();
        console.error = jest.fn();
        jest.spyOn(window, 'addEventListener').mockImplementation(() => undefined);
        this._flutterChannelDataSource = new FakeFlutterChannelDataSource();
        new FlutterLogDataSource(this._flutterChannelDataSource).install();
        const appApi = new FakeAppApi();
        this._postMessage = appApi.postMessage;
        this._flutterChannelDataSource.setChannel(appApi);
        this._postMessage.mockClear();
    }

    uninstall(): void {
        jest.restoreAllMocks();
        console.log = this._originalLog;
        console.warn = this._originalWarn;
        console.error = this._originalError;
        (window as any).appApi = undefined;
    }

    /** The channel the services under test are built with; set by [install]. */
    get flutterChannelDataSource(): FakeFlutterChannelDataSource {
        return this._flutterChannelDataSource as FakeFlutterChannelDataSource;
    }

    /** Every `reportError` Flutter was sent, in order. */
    get reports(): ReportedError[] {
        return (this._postMessage?.mock.calls ?? [])
            .map(([message]: [string]) => JSON.parse(message) as SentMessage)
            .filter((sent) => sent.route === 'reportError')
            .map((sent) => sent.data);
    }

    /** What Flutter is sent for [error]. */
    static reportOf(error: Error): ReportedError {
        return new ReportedError(error.message, error.stack ?? null, error.name);
    }

    /** Lets every pending promise settle. */
    async settleAsync(): Promise<void> {
        await new Promise((resolve) => { setTimeout(resolve, 0); });
    }
}
