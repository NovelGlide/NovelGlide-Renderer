jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { PageNavigationHostRepositoryImpl } from '@src/features/page-navigation/data/repositories/PageNavigationHostRepositoryImpl';
import { PageNavigationService } from '@src/features/page-navigation/domain/services/PageNavigationService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * `PageNavigationService`: Flutter's `prevPage`, `nextPage` and `goto` routes,
 * and the messages `navigationFailed`, `linkJumpStarted` and `jumpEnded`,
 * which nothing else sends. Written from the service's design.
 */
describe('PageNavigationService', () => {
    const page = new ReaderPage();

    beforeEach(() => {
        page.setUp();
    });

    afterEach(() => {
        page.tearDown();
    });

    /** Each `no-swipe` the paginators were given, in order. */
    function listSwipeOff(): boolean[] {
        return page.renderer.toggleAttribute.mock.calls
            .filter(([name]) => name === 'no-swipe')
            .map(([, isOff]) => isOff as boolean);
    }

    it('registers prevPage, nextPage and goto, and no other route', () => {
        const channel = new FakeFlutterChannelDataSource();

        new PageNavigationService(new PageNavigationHostRepositoryImpl(channel), page.graph.foliateReaderRepository, page.graph.textStyleService);

        expect(channel.registerMock.mock.calls.map((call: unknown[]) => call[0]).sort())
            .toEqual(['goto', 'nextPage', 'prevPage']);
    });

    it('leaves the swipe to the paginator until the book is open, then turns it off', async () => {
        await page.graph.flutter.sendMainAsync({});

        expect(listSwipeOff()[0]).toBe(false);
        expect(listSwipeOff().at(-1)).toBe(true);
    });

    it('turns to the next page in reading order for nextPage and to the previous one for prevPage', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();

        await page.graph.flutter.sendNextPageAsync();
        expect(page.findActiveView().next).toHaveBeenCalledTimes(1);
        expect(page.findActiveView().prev).not.toHaveBeenCalled();

        await page.graph.flutter.sendPrevPageAsync();
        expect(page.findActiveView().next).toHaveBeenCalledTimes(1);
        expect(page.findActiveView().prev).toHaveBeenCalledTimes(1);
        expect(page.listSentOf('navigationLanded')).toHaveLength(2);
    });

    it('sends navigationFailed when goto finds no target, keeps the page, and tells that the navigation is over', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        page.findActiveView().resolveNavigation.mockReturnValue(null);
        jest.spyOn(console, 'log').mockImplementation(() => undefined);

        await page.graph.flutter.sendGotoAsync('nowhere.xhtml');

        expect(page.listSentOf('navigationFailed')).toEqual([['navigationFailed']]);
        expect(page.listSentOf('navigationLanded')).toHaveLength(1);
    });

    it('a malformed goto moves nowhere, and Flutter, which waits, is told it failed and is over', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const goto = jest.spyOn(page.graph.foliateReaderRepository, 'gotoAsync');

        page.graph.flutterChannelDataSource.receive('goto', null);

        expect(goto).not.toHaveBeenCalled();
        expect(page.listSentOf('navigationFailed')).toEqual([['navigationFailed']]);
        expect(page.listSentOf('jumpEnded')).toEqual([['jumpEnded']]);
        expect(warn.mock.calls).toEqual([['goto: malformed payload']]);
    });

    it('sends no navigationFailed when goto reaches its target', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        page.findActiveView().resolveNavigation.mockReturnValue({ index: 0 });
        jest.spyOn(console, 'log').mockImplementation(() => undefined);

        await page.graph.flutter.sendGotoAsync('epubcfi(/6/4)');

        expect(page.listSentOf('navigationFailed')).toHaveLength(0);
    });

    it('answers a goto that throws, so that Flutter does not wait for it for ever', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        const failure = new Error('view gone');
        jest.spyOn(page.graph.foliateReaderRepository, 'gotoAsync').mockRejectedValue(failure);

        await page.graph.flutter.sendGotoAsync('epubcfi(/6/4)').catch(() => undefined);

        expect(page.listSentOf('jumpEnded')).toEqual([['jumpEnded']]);
    });

    it('sendNavigationFailed sends navigationFailed, for the book-open service to ask once the book is open', () => {
        page.graph.pageNavigationService.sendNavigationFailed();

        expect(page.listSentOf('navigationFailed')).toEqual([['navigationFailed']]);
    });
});
