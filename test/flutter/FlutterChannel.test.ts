import { FlutterChannel } from '@src/flutter/FlutterChannel';
import { FakeAppApi } from '../support/FakeAppApi';

describe('FlutterChannel', () => {
    let flutterChannel: FlutterChannel;

    beforeEach(() => {
        flutterChannel = new FlutterChannel();
    });

    describe('send', () => {
        it('should post JSON message when channel is set', () => {
            const appApi = new FakeAppApi();
            flutterChannel.setChannel(appApi);

            flutterChannel.send('testRoute', { key: 'value' });

            expect(appApi.postMessage).toHaveBeenCalledWith(
                JSON.stringify({ route: 'testRoute', data: { key: 'value' } })
            );
        });

        it('should use empty string as default data', () => {
            const appApi = new FakeAppApi();
            flutterChannel.setChannel(appApi);

            flutterChannel.send('testRoute');

            expect(appApi.postMessage).toHaveBeenCalledWith(
                JSON.stringify({ route: 'testRoute', data: '' })
            );
        });

        it('drops the message without calling console.log when no channel is set', () => {
            const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

            try {
                expect(() => flutterChannel.send('testRoute', 'testData')).not.toThrow();

                expect(consoleSpy).not.toHaveBeenCalled();
            } finally {
                consoleSpy.mockRestore();
            }
        });

        it('a message sent before the channel is set is not replayed once it is', () => {
            const appApi = new FakeAppApi();

            flutterChannel.send('early', 'lost');
            flutterChannel.setChannel(appApi);
            flutterChannel.send('late', 'kept');

            expect(appApi.postMessage.mock.calls).toEqual([
                [JSON.stringify({ route: 'channelReady', data: '' })],
                [JSON.stringify({ route: 'late', data: 'kept' })],
            ]);
        });
    });

    describe('setChannel', () => {
        it('should announce channelReady the moment the channel is set', () => {
            const appApi = new FakeAppApi();

            flutterChannel.setChannel(appApi);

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

            flutterChannel.connect();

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
            flutterChannel.connect();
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
            flutterChannel.connect();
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
            flutterChannel.register('myRoute', callback);

            flutterChannel.receive('myRoute', { payload: 123 });

            expect(callback).toHaveBeenCalledWith({ payload: 123 });
        });

        it('should not throw for unregistered route', () => {
            expect(() => flutterChannel.receive('unknown', {})).not.toThrow();
        });
    });

    describe('register', () => {
        it('should overwrite previous callback for same route', () => {
            const first = jest.fn();
            const second = jest.fn();
            flutterChannel.register('route', first);
            flutterChannel.register('route', second);

            flutterChannel.receive('route', 'data');

            expect(first).not.toHaveBeenCalled();
            expect(second).toHaveBeenCalledWith('data');
        });
    });

    describe('no static access', () => {
        it.each(['getInstance', 'send', 'register'])('has no static %s: every caller is given the instance', (name) => {
            expect(Object.getOwnPropertyNames(FlutterChannel)).not.toContain(name);
        });
    });
});
