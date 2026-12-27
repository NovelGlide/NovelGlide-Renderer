import { NearbyPageHostRepositoryImpl } from '@src/features/nearby-page/data/repositories/NearbyPageHostRepositoryImpl';

import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';

/** The nearby pages' messages, both ways: `showNearbyPage` and `hideNearbyPage` in, `nearbyPageShown` and `nearbyPageHidden` out. */
describe('NearbyPageHostRepositoryImpl', () => {
    let channel: FakeFlutterChannelDataSource;
    let repository: NearbyPageHostRepositoryImpl;
    let warn: jest.SpyInstance;

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        channel = new FakeFlutterChannelDataSource();
        repository = new NearbyPageHostRepositoryImpl(channel);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it.each([1, -3])('showNearbyPage hands over the request id and an offset of %i', (pageOffset) => {
        const onShow = jest.fn().mockResolvedValue(undefined);
        repository.listenShowNearbyPage(onShow);

        channel.receive('showNearbyPage', { requestId: 'r1', pageOffset });

        expect(onShow.mock.calls).toEqual([['r1', pageOffset]]);
        expect(warn).not.toHaveBeenCalled();
    });

    it.each([
        ['nothing', undefined],
        ['no request id', { pageOffset: 1 }],
        ['an empty request id', { requestId: '', pageOffset: 1 }],
        ['no offset', { requestId: 'r1' }],
        ['an offset that is no number', { requestId: 'r1', pageOffset: '1' }],
        ['an offset that is no whole number', { requestId: 'r1', pageOffset: 1.5 }],
        ['the page in view itself', { requestId: 'r1', pageOffset: 0 }],
    ])('showNearbyPage with %s is warned of and dropped', (_name, payload) => {
        const onShow = jest.fn();
        repository.listenShowNearbyPage(onShow);

        channel.receive('showNearbyPage', payload);

        expect(onShow).not.toHaveBeenCalled();
        expect(warn.mock.calls).toEqual([['showNearbyPage: malformed payload']]);
    });

    it('hideNearbyPage hands over the request id', () => {
        const onHide = jest.fn().mockResolvedValue(undefined);
        repository.listenHideNearbyPage(onHide);

        channel.receive('hideNearbyPage', { requestId: 'r2' });

        expect(onHide.mock.calls).toEqual([['r2']]);
        expect(warn).not.toHaveBeenCalled();
    });

    it.each([undefined, {}, { requestId: '' }])('hideNearbyPage with %p is warned of and dropped', (payload) => {
        const onHide = jest.fn();
        repository.listenHideNearbyPage(onHide);

        channel.receive('hideNearbyPage', payload);

        expect(onHide).not.toHaveBeenCalled();
        expect(warn.mock.calls).toEqual([['hideNearbyPage: malformed payload']]);
    });

    it('answers a request with the page shown, with none, and with the page put away', () => {
        repository.sendNearbyPageShown('r1', 'epubcfi(/6/4)', 3);
        repository.sendNearbyPageMissing('r2');
        repository.sendNearbyPageHidden('r3');

        expect(channel.sendMock.mock.calls).toEqual([
            ['nearbyPageShown', { requestId: 'r1', sectionCfi: 'epubcfi(/6/4)', chapterCurrentPage: 3 }],
            ['nearbyPageShown', { requestId: 'r2', sectionCfi: null, chapterCurrentPage: null }],
            ['nearbyPageHidden', { requestId: 'r3' }],
        ]);
    });
});
