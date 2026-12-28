import { FlutterChannelDataSource } from '@src/core/flutter/data/data_sources/FlutterChannelDataSource';
import { FakeAppApi } from '../../../../support/FakeAppApi';

describe('FlutterChannelDataSource', () => {
    let flutterChannelDataSource: FlutterChannelDataSource;

    beforeEach(() => {
        flutterChannelDataSource = new FlutterChannelDataSource();
    });

    describe('send', () => {
        it('should post JSON message when channel is set', () => {
            const appApi = new FakeAppApi();
            flutterChannelDataSource.setChannel(appApi);

            flutterChannelDataSource.send('testRoute', { key: 'value' });

            expect(appApi.postMessage).toHaveBeenCalledWith(
                JSON.stringify({ route: 'testRoute', data: { key: 'value' } })
            );
        });

        it('should use empty string as default data', () => {
            const appApi = new FakeAppApi();
            flutterChannelDataSource.setChannel(appApi);

            flutterChannelDataSource.send('testRoute');

            expect(appApi.postMessage).toHaveBeenCalledWith(
                JSON.stringify({ route: 'testRoute', data: '' })
            );
        });

        it('drops the message without calling console.log when no channel is set', () => {
            const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

            try {
                expect(() => flutterChannelDataSource.send('testRoute', 'testData')).not.toThrow();

                expect(consoleSpy).not.toHaveBeenCalled();
            } finally {
                consoleSpy.mockRestore();
            }
        });

        it('a message sent before the channel is set is not replayed once it is', () => {
            const appApi = new FakeAppApi();

            flutterChannelDataSource.send('early', 'lost');
            flutterChannelDataSource.setChannel(appApi);
            flutterChannelDataSource.send('late', 'kept');

            expect(appApi.postMessage.mock.calls).toEqual([
                [JSON.stringify({ route: 'channelReady', data: '' })],
                [JSON.stringify({ route: 'late', data: 'kept' })],
            ]);
        });
    });

    describe('registerParsed', () => {
        const readNumber = (data: unknown): number | null => (typeof data === 'number' ? data : null);

        it('hands on what the payload was read as, falsy or not, with no warning', () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            const onValue = jest.fn();
            const onMalformed = jest.fn();
            flutterChannelDataSource.registerParsed('testRoute', readNumber, onValue, onMalformed);

            flutterChannelDataSource.receive('testRoute', 7);
            flutterChannelDataSource.receive('testRoute', 0);

            expect(onValue.mock.calls).toEqual([[7], [0]]);
            expect(onMalformed).not.toHaveBeenCalled();
            expect(warn).not.toHaveBeenCalled();
            warn.mockRestore();
        });

        it('drops a payload read as null: one warning names the route and not the payload, then onMalformed', () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            const onValue = jest.fn();
            const onMalformed = jest.fn();
            flutterChannelDataSource.registerParsed('testRoute', readNumber, onValue, onMalformed);

            flutterChannelDataSource.receive('testRoute', 'book text');

            expect(onValue).not.toHaveBeenCalled();
            expect(onMalformed).toHaveBeenCalledTimes(1);
            expect(warn.mock.calls).toEqual([['testRoute: malformed payload']]);
            warn.mockRestore();
        });

        it('a route nobody waits on needs no onMalformed', () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            flutterChannelDataSource.registerParsed('testRoute', readNumber, jest.fn());

            expect(() => flutterChannelDataSource.receive('testRoute', null)).not.toThrow();
            warn.mockRestore();
        });
    });

    describe('setChannel', () => {
        it('should announce channelReady the moment the channel is set', () => {
            const appApi = new FakeAppApi();

            flutterChannelDataSource.setChannel(appApi);

            expect(appApi.postMessage).toHaveBeenCalledWith(
                JSON.stringify({ route: 'channelReady', data: '' })
            );
        });
    });

    describe('connect', () => {
        afterEach(() => {
            (window as any).appApi = undefined;
            jest.restoreAllMocks();
        });

        it('connects + announces channelReady immediately when window.appApi is already present', () => {
            const appApi = new FakeAppApi();
            (window as any).appApi = appApi;

            flutterChannelDataSource.connect();

            expect(appApi.postMessage).toHaveBeenCalledWith(
                JSON.stringify({ route: 'channelReady', data: '' })
            );
        });

        it('polls via requestAnimationFrame until window.appApi is injected, then connects (Chrome-150 late injection)', () => {
            const frames: FrameRequestCallback[] = [];
            jest.spyOn(window, 'requestAnimationFrame').mockImplementation(
                (cb: FrameRequestCallback) => frames.push(cb)
            );
            const appApi = new FakeAppApi();

            // appApi absent on the first attempt — nothing posted, a frame is queued.
            flutterChannelDataSource.connect();
            expect(appApi.postMessage).not.toHaveBeenCalled();
            expect(frames).toHaveLength(1);

            // Flutter injects the channel a tick later; the queued frame connects.
            (window as any).appApi = appApi;
            frames.shift()!(0);

            expect(appApi.postMessage).toHaveBeenCalledWith(
                JSON.stringify({ route: 'channelReady', data: '' })
            );
        });

        it('gives up with a console.error once the deadline passes without window.appApi', () => {
            const frames: FrameRequestCallback[] = [];
            jest.spyOn(window, 'requestAnimationFrame').mockImplementation(
                (cb: FrameRequestCallback) => frames.push(cb)
            );
            const nowSpy = jest.spyOn(performance, 'now').mockReturnValue(0);
            const errSpy = jest.spyOn(console, 'error').mockImplementation();

            // First attempt latches the deadline (now 0 → 2000) and queues a frame.
            flutterChannelDataSource.connect();
            expect(errSpy).not.toHaveBeenCalled();

            // Clock advances past the 2s deadline; the queued frame gives up.
            nowSpy.mockReturnValue(2001);
            frames.shift()!(0);

            expect(errSpy).toHaveBeenCalledWith(
                expect.stringContaining('window.appApi never injected')
            );
        });
    });

    describe('receive', () => {
        it('should call registered callback with data', () => {
            const callback = jest.fn();
            flutterChannelDataSource.register('myRoute', callback);

            flutterChannelDataSource.receive('myRoute', { payload: 123 });

            expect(callback).toHaveBeenCalledWith({ payload: 123 });
        });

        it('should not throw for unregistered route', () => {
            expect(() => flutterChannelDataSource.receive('unknown', {})).not.toThrow();
        });
    });

    describe('register', () => {
        it('should overwrite previous callback for same route', () => {
            const first = jest.fn();
            const second = jest.fn();
            flutterChannelDataSource.register('route', first);
            flutterChannelDataSource.register('route', second);

            flutterChannelDataSource.receive('route', 'data');

            expect(first).not.toHaveBeenCalled();
            expect(second).toHaveBeenCalledWith('data');
        });
    });

    describe('no static access', () => {
        it.each(['getInstance', 'send', 'register'])('has no static %s: every caller is given the instance', (name) => {
            expect(Object.getOwnPropertyNames(FlutterChannelDataSource)).not.toContain(name);
        });
    });
});
