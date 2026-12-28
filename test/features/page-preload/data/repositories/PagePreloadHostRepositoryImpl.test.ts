import { PagePreloadHostRepositoryImpl } from '@src/features/page-preload/data/repositories/PagePreloadHostRepositoryImpl';

import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';

/** The preloaded pages' messages, both ways: `showPreloadedPage` and `hidePreloadedPage` in, `preloadedPageShown` and `preloadedPageHidden` out. */
describe('PagePreloadHostRepositoryImpl', () => {
    let channel: FakeFlutterChannelDataSource;
    let repository: PagePreloadHostRepositoryImpl;
    let warn: jest.SpyInstance;

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        channel = new FakeFlutterChannelDataSource();
        repository = new PagePreloadHostRepositoryImpl(channel);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it.each([1, -3])('showPreloadedPage hands over the request id and an offset of %i', (pageOffset) => {
        const onShow = jest.fn().mockResolvedValue(undefined);
        repository.listenShowPreloadedPage(onShow);

        channel.receive('showPreloadedPage', { requestId: 'r1', pageOffset });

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
    ])('showPreloadedPage with %s is warned of and dropped', (_name, payload) => {
        const onShow = jest.fn();
        repository.listenShowPreloadedPage(onShow);

        channel.receive('showPreloadedPage', payload);

        expect(onShow).not.toHaveBeenCalled();
        expect(warn.mock.calls).toEqual([['showPreloadedPage: malformed payload']]);
    });

    it('hidePreloadedPage hands over the request id', () => {
        const onHide = jest.fn().mockResolvedValue(undefined);
        repository.listenHidePreloadedPage(onHide);

        channel.receive('hidePreloadedPage', { requestId: 'r2' });

        expect(onHide.mock.calls).toEqual([['r2']]);
        expect(warn).not.toHaveBeenCalled();
    });

    it.each([undefined, {}, { requestId: '' }])('hidePreloadedPage with %p is warned of and dropped', (payload) => {
        const onHide = jest.fn();
        repository.listenHidePreloadedPage(onHide);

        channel.receive('hidePreloadedPage', payload);

        expect(onHide).not.toHaveBeenCalled();
        expect(warn.mock.calls).toEqual([['hidePreloadedPage: malformed payload']]);
    });

    it('answers a request with the page shown, with none, and with the page put away', () => {
        repository.sendPreloadedPageShown('r1', 'epubcfi(/6/4)', 3);
        repository.sendPreloadedPageMissing('r2');
        repository.sendPreloadedPageHidden('r3');

        expect(channel.sendMock.mock.calls).toEqual([
            ['preloadedPageShown', { requestId: 'r1', sectionCfi: 'epubcfi(/6/4)', chapterCurrentPage: 3 }],
            ['preloadedPageShown', { requestId: 'r2', sectionCfi: null, chapterCurrentPage: null }],
            ['preloadedPageHidden', { requestId: 'r3' }],
        ]);
    });
});
