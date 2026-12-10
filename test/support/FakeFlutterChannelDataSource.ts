import { FlutterChannelDataSource } from '@src/core/flutter/data/data_sources/FlutterChannelDataSource';

/**
 * The `FlutterChannelDataSource` a service under test is given: the real routing
 * (`register`, `receive`, `setChannel`), plus a `jest.fn` noting every `send`
 * and every `register`, so a test reads what the service told Flutter and
 * which routes it listens to. Nothing reaches `window.appApi` unless the test
 * calls `setChannel`.
 */
export class FakeFlutterChannelDataSource extends FlutterChannelDataSource {
    /** Called with the arguments of every `send`, exactly as the service passed them. */
    readonly sendMock = jest.fn();

    /** Called with the arguments of every `register`. */
    readonly registerMock = jest.fn();

    send(...args: [route: string, data?: unknown]): void {
        this.sendMock(...args);
        super.send(...args);
    }

    register(...args: [route: string, callback: (data: unknown) => void]): void {
        this.registerMock(...args);
        super.register(...args);
    }
}
