import type { FlutterAppApi } from '../../types/flutter-app-api';

export class FlutterChannelDataSource {
    private _appApi: FlutterAppApi | null = null;
    private _keyMap: Map<string, (data: unknown) => void> = new Map();

    // Deadline (performance.now() ms) by which window.appApi must appear,
    // latched on the first connect() attempt. Past it, connect() gives up.
    private _connectDeadline: number | null = null;

    // Max wait for Flutter's channel injection, well under the Dart-side 20s
    // render timeout.
    private static readonly _connectDeadlineMs = 2000;

    /**
     * Connect the Dart-registered message channel + announce readiness. Call
     * as the FINAL bootstrap step (after every route is registered), so the
     * `channelReady` sent by [setChannel] provably follows route registration.
     *
     * `window.appApi` is injected by Flutter's `addJavaScriptChannel`; on some
     * WebViews (Chrome 150+) that injection lands a tick AFTER this module's
     * script runs, so poll for it rather than assume it. Stays renderer-driven
     * (gotcha #26): Flutter must NOT drive this off `onPageFinished`, which
     * mis-fires for the iOS initial `about:blank`.
     */
    connect(): void {
        // Deadline latch: bound the wait on the first attempt only.
        this._connectDeadline ??= performance.now() + FlutterChannelDataSource._connectDeadlineMs;

        // Channel ready → connect + announce (setChannel sends `channelReady`).
        if (window.appApi) {
            this.setChannel(window.appApi);
            return;
        }

        // Give-up check: appApi never injected within the window. There is no
        // channel, so this error reaches only the device's native console, not
        // Flutter; the Dart render timeout surfaces the failure.
        if (performance.now() > this._connectDeadline) {
            console.error('[bootstrap] window.appApi never injected — renderer cannot reach Flutter');
            return;
        }

        // Retry next frame: Chrome-150 injects appApi shortly after the module runs.
        requestAnimationFrame(this.connect.bind(this));
    }

    /**
     * Set the channel for communication + announce readiness to the dart.
     * Sending `channelReady` from inside setChannel keeps connect + announce
     * atomic — the channel is provably live when the message posts, so it can
     * never be dropped for want of a channel.
     */
    setChannel(channel: FlutterAppApi) {
        this._appApi = channel;
        this.send('channelReady');
    }

    /**
     * Send a message to the dart. Before a channel is set there is nowhere to
     * send it, so it is dropped — never logged: FlutterLogDataSource turns `console.*`
     * into `send`, so logging here would recurse until the stack overflows.
     */
    send(route: string, data: unknown = ''): void {
        this._appApi?.postMessage(JSON.stringify({
            route,
            data,
        }));
    }

    /**
     * Receive a message from the dart.
     * Called by the dart.
     */
    receive(route: string, data: unknown): void {
        if (this._keyMap.has(route)) {
            this._keyMap.get(route)(data);
        }
    }

    /**
     * Register a listener for a route.
     */
    register(route: string, onRoute: (data: unknown) => void): void {
        this._keyMap.set(route, onRoute);
    }

    /**
     * Registers [route], handing [onValue] what [parse] reads. A payload [parse]
     * reads as null is warned of, without its content, and dropped; [onMalformed]
     * then answers a Dart that is waiting for the route to end. What [onValue]
     * returns is handed back, as {@link register}'s callback does.
     */
    registerParsed<T>(
        route: string,
        parse: (data: unknown) => T | null,
        onValue: (value: T) => void | Promise<void>,
        onMalformed?: () => void,
    ): void {
        this.register(route, (data: unknown) => {
            const value = parse(data);
            if (value === null) {
                console.warn(`${route}: malformed payload`);
                onMalformed?.();
                return undefined;
            }
            return onValue(value);
        });
    }
}
