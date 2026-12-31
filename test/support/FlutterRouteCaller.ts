import type { FakeFlutterChannelDataSource } from './FakeFlutterChannelDataSource';

/**
 * Flutter sending to the page: calls the callback a service registered for a
 * route, the way `window.communicationService.receive` does, and hands back
 * what the callback returns so a test can await a route that works
 * asynchronously (`main`, `goto`, `prevPage`, `nextPage`). Every route method
 * is `send` and the route name Flutter sends (`sendMainAsync`, `sendSetFontSize`),
 * so a test names the route, never the service that holds it.
 */
export class FlutterRouteCaller {
    constructor(private readonly _flutterChannelDataSource: FakeFlutterChannelDataSource) {}

    /** The route Flutter opens a book with; [data] is what Flutter sends, `{}` for none. */
    sendMainAsync(data: unknown = {}): Promise<void> {
        return this._callAsync('main', data);
    }

    /** The `main` route sent with no data at all. */
    sendMainWithoutDataAsync(): Promise<void> {
        return this._callAsync('main', undefined);
    }

    sendGotoAsync(destination: string): Promise<void> {
        return this._callAsync('goto', destination);
    }

    sendPrevPageAsync(): Promise<void> {
        return this._callAsync('prevPage', undefined);
    }

    sendNextPageAsync(): Promise<void> {
        return this._callAsync('nextPage', undefined);
    }

    sendSetFontColor(color: string): void {
        this._call('setFontColor', color);
    }

    sendSetPageColor(color: string): void {
        this._call('setPageColor', color);
    }

    sendSetFontSize(size: number): void {
        this._call('setFontSize', size);
    }

    sendSetLineHeightScale(lineHeightScale: number): void {
        this._call('setLineHeightScale', lineHeightScale);
    }

    sendSetJustified(value: boolean): void {
        this._call('setJustified', value);
    }

    sendSetSpreadMode(data: unknown): void {
        this._call('setSpreadMode', data);
    }

    sendSetMaxInlineSize(data: unknown): void {
        this._call('setMaxInlineSize', data);
    }

    /** The routes registered on the channel, each once, in the order they were first registered. */
    listRegisteredRoutes(): string[] {
        return [...new Set(this._flutterChannelDataSource.registerMock.mock.calls.map((call: unknown[]) => call[0] as string))];
    }

    private _call(route: string, data: unknown): unknown {
        const calls = this._flutterChannelDataSource.registerMock.mock.calls
            .filter((call: unknown[]) => call[0] === route);
        if (calls.length === 0) {
            throw new Error(`no service registered the route ${route}`);
        }
        const callback = calls[calls.length - 1][1] as (data: unknown) => unknown;
        return callback(data);
    }

    private async _callAsync(route: string, data: unknown): Promise<void> {
        await this._call(route, data);
    }
}
