import { FlutterLogDataSource } from '@src/core/flutter/data/data_sources/FlutterLogDataSource';
import { FlutterChannelDataSource } from '@src/core/flutter/data/data_sources/FlutterChannelDataSource';
import { FakeAppApi } from '../../../../support/FakeAppApi';

type Handler = (event: unknown) => void;

describe('FlutterLogDataSource before the channel is connected', () => {
    const originalLog = console.log;
    const originalWarn = console.warn;
    const originalError = console.error;
    let nativeWarn: jest.Mock;
    let nativeError: jest.Mock;
    let handlers: Record<string, Handler>;
    let flutterChannelDataSource: FlutterChannelDataSource;

    beforeEach(() => {
        flutterChannelDataSource = new FlutterChannelDataSource();
        // A fresh singleton: no channel set yet.
        (window as any).appApi = undefined;

        nativeWarn = jest.fn();
        nativeError = jest.fn();
        console.warn = nativeWarn;
        console.error = nativeError;

        // Capture the window listeners so a test calls them directly (jsdom
        // would swallow an exception thrown inside a dispatched listener).
        handlers = {};
        jest.spyOn(window, 'addEventListener').mockImplementation(
            (type: string, handler: any) => {
                handlers[type] = handler;
            }
        );
        new FlutterLogDataSource(flutterChannelDataSource).install();
    });

    afterEach(() => {
        jest.restoreAllMocks();
        console.log = originalLog;
        console.warn = originalWarn;
        console.error = originalError;
        (window as any).appApi = undefined;
    });

    it('console.log does not throw or recurse', () => {
        expect(() => console.log('hello', { a: 1 })).not.toThrow();
    });

    it('console.warn does not throw and reaches the native warn exactly once', () => {
        expect(() => console.warn('careful')).not.toThrow();
        expect(nativeWarn).toHaveBeenCalledTimes(1);
        expect(nativeWarn).toHaveBeenCalledWith('careful');
    });

    it('console.error with a string does not throw and reaches the native error exactly once', () => {
        expect(() => console.error('bad thing')).not.toThrow();
        expect(nativeError).toHaveBeenCalledTimes(1);
        expect(nativeError).toHaveBeenCalledWith('bad thing');
    });

    it('console.error with an Error does not throw and reaches the native error exactly once', () => {
        const error = new Error('boom');

        expect(() => console.error(error)).not.toThrow();
        expect(nativeError).toHaveBeenCalledTimes(1);
        expect(nativeError).toHaveBeenCalledWith(error);
    });

    it('an uncaught window error does not throw or recurse', () => {
        const event = { message: 'oops', filename: 'a.js', lineno: 1, colno: 2, error: new Error('oops') };

        expect(() => handlers['error'](event)).not.toThrow();
    });

    it('an unhandled rejection does not throw or recurse', () => {
        expect(() => handlers['unhandledrejection']({ reason: new Error('nope') })).not.toThrow();
        expect(() => handlers['unhandledrejection']({ reason: 'plain' })).not.toThrow();
    });

    it('connect() giving up after the deadline does not throw and the native error gets the fixed message', () => {
        const frames: FrameRequestCallback[] = [];
        jest.spyOn(window, 'requestAnimationFrame').mockImplementation(
            (cb: FrameRequestCallback) => frames.push(cb)
        );
        const nowSpy = jest.spyOn(performance, 'now').mockReturnValue(0);

        flutterChannelDataSource.connect();
        nowSpy.mockReturnValue(2001);

        expect(() => frames.shift()!(0)).not.toThrow();
        expect(nativeError).toHaveBeenCalledTimes(1);
        expect(nativeError).toHaveBeenCalledWith(
            '[bootstrap] window.appApi never injected — renderer cannot reach Flutter'
        );
    });

    it('a ResizeObserver loop error is ignored and posts nothing once connected', () => {
        const appApi = new FakeAppApi();
        flutterChannelDataSource.setChannel(appApi);
        appApi.postMessage.mockClear();

        handlers['error']({ message: 'ResizeObserver loop limit exceeded' });

        expect(appApi.postMessage).not.toHaveBeenCalled();
    });

    it('once connected, console.log posts infoLog to the channel', () => {
        const appApi = new FakeAppApi();
        flutterChannelDataSource.setChannel(appApi);

        console.log('hi', 3);

        expect(appApi.postMessage).toHaveBeenLastCalledWith(
            JSON.stringify({ route: 'infoLog', data: { message: 'hi 3' } })
        );
    });
});

describe('FlutterLogDataSource once the channel is connected', () => {
    const originalLog = console.log;
    const originalWarn = console.warn;
    const originalError = console.error;
    let appApi: jest.Mocked<Parameters<FlutterChannelDataSource['setChannel']>[0]>;
    let handlers: Record<string, Handler>;
    let flutterChannelDataSource: FlutterChannelDataSource;

    beforeEach(() => {
        flutterChannelDataSource = new FlutterChannelDataSource();
        (window as any).appApi = undefined;
        console.warn = jest.fn();
        console.error = jest.fn();
        handlers = {};
        jest.spyOn(window, 'addEventListener').mockImplementation(
            (type: string, handler: any) => {
                handlers[type] = handler;
            }
        );
        new FlutterLogDataSource(flutterChannelDataSource).install();
        appApi = new FakeAppApi();
        flutterChannelDataSource.setChannel(appApi);
        appApi.postMessage.mockClear();
    });

    afterEach(() => {
        jest.restoreAllMocks();
        console.log = originalLog;
        console.warn = originalWarn;
        console.error = originalError;
        (window as any).appApi = undefined;
    });

    it('an uncaught window error posts reportError with its message, place and stack', () => {
        const error = new Error('oops');
        handlers['error']({ message: 'oops', filename: 'a.js', lineno: 1, colno: 2, error });

        expect(appApi.postMessage).toHaveBeenLastCalledWith(JSON.stringify({
            route: 'reportError',
            data: { message: 'oops', source: 'a.js', line: 1, column: 2, stack: error.stack, name: 'Error' },
        }));
    });

    it('an unhandled rejection posts reportError with the reason\'s message and stack', () => {
        const reason = new Error('nope');
        handlers['unhandledrejection']({ reason });

        expect(appApi.postMessage).toHaveBeenLastCalledWith(JSON.stringify({
            route: 'reportError',
            data: { message: 'nope', source: null, line: null, column: null, stack: reason.stack, name: 'Error' },
        }));
    });

    it('console.warn posts warningLog with its arguments joined', () => {
        console.warn('careful', { a: 1 }, 3);

        expect(appApi.postMessage).toHaveBeenLastCalledWith(JSON.stringify({
            route: 'warningLog',
            data: { message: 'careful {"a":1} 3' },
        }));
    });

    it('console.error with an Error posts reportError with its message and stack', () => {
        const error = new Error('boom');

        console.error(error);

        expect(appApi.postMessage).toHaveBeenLastCalledWith(JSON.stringify({
            route: 'reportError',
            data: { message: 'boom', source: null, line: null, column: null, stack: error.stack, name: 'Error' },
        }));
    });

    it('console.error with a message and an Error posts the Error\'s class name', () => {
        const error = new TypeError('x is not a function');

        console.error('Could not load the section', error);

        expect(appApi.postMessage).toHaveBeenLastCalledWith(JSON.stringify({
            route: 'reportError',
            data: {
                message: 'Could not load the section TypeError: x is not a function',
                source: null,
                line: null,
                column: null,
                stack: null,
                name: 'TypeError',
            },
        }));
    });

    it('console.error with other arguments posts reportError with them joined by spaces', () => {
        console.error('failed', 3);

        expect(appApi.postMessage).toHaveBeenLastCalledWith(JSON.stringify({
            route: 'reportError',
            data: { message: 'failed 3', source: null, line: null, column: null, stack: null, name: null },
        }));
    });

    it('an uncaught window error that carries no error object posts a null stack and no name', () => {
        handlers['error']({ message: 'oops', filename: 'a.js', lineno: 1, colno: 2 });

        expect(appApi.postMessage).toHaveBeenLastCalledWith(JSON.stringify({
            route: 'reportError',
            data: { message: 'oops', source: 'a.js', line: 1, column: 2, stack: null, name: null },
        }));
    });

    it.each([
        ['null', null, 'null'],
        ['undefined', undefined, 'undefined'],
        ['a string', 'plain', 'plain'],
    ])('an unhandled rejection with %s as its reason posts its text, a null stack and no name', (_label, reason, message) => {
        handlers['unhandledrejection']({ reason });

        expect(appApi.postMessage).toHaveBeenLastCalledWith(JSON.stringify({
            route: 'reportError',
            data: { message, source: null, line: null, column: null, stack: null, name: null },
        }));
    });
});
