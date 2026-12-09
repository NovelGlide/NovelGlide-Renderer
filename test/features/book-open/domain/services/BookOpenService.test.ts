jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

jest.mock('@src/core/foliate/data/data_sources/FoliateBookEntryDataSource', () => ({
    FoliateBookEntryDataSource: { fetchAsync: jest.fn() },
}));

import { BookOpenHostRepositoryImpl } from '@src/features/book-open/data/repositories/BookOpenHostRepositoryImpl';
import { BookOpenService } from '@src/features/book-open/domain/services/BookOpenService';
import { FoliateBookEntryDataSource } from '@src/core/foliate/data/data_sources/FoliateBookEntryDataSource';
import { FoliateChapterLoadFailureCauseEnum } from '@src/core/foliate/domain/entities/FoliateChapterLoadFailureCauseEnum';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * `BookOpenService`: Flutter's `main` route, which opens the book, and what it
 * tells Flutter while it does: `loadDone`, `loadFailed` and `chapterLoadFailed`.
 * Written from the service's design; the position that cannot
 * be found is told by `PageNavigationService`, the only sender of `navigationFailed`.
 */
describe('BookOpenService', () => {
    const page = new ReaderPage();

    beforeEach(() => {
        page.setUp();
    });

    afterEach(() => {
        page.tearDown();
    });

    /** The active view shows section [index] while the book opens, as foliate does on `init`. */
    function showSectionWhileOpening(index: number): void {
        page.findActiveView().init.mockImplementationOnce(async () => {
            page.loadSectionInView(page.createSectionDocument(), index);
        });
    }

    it('registers the main route and no other', () => {
        const { foliateReaderRepository, readAloudService, pageNavigationService } = page.graph;
        const channel = new FakeFlutterChannelDataSource();

        new BookOpenService({ bookOpenHostRepository: new BookOpenHostRepositoryImpl({ flutterChannelDataSource: channel }), foliateReaderRepository, readAloudService, pageNavigationService });

        expect(channel.registerMock.mock.calls.map((call: unknown[]) => call[0])).toEqual(['main']);
    });

    it('sends loadDone once the book is open, and nothing else about the open', async () => {
        await page.graph.flutter.sendMainAsync({});

        expect(page.listSentRoutes()).toEqual(expect.arrayContaining(['loadDone']));
        expect(page.listSentOf('loadDone')).toHaveLength(1);
        expect(page.listSentOf('loadFailed')).toHaveLength(0);
        expect(page.listSentOf('chapterLoadFailed')).toHaveLength(0);
        expect(page.listSentOf('navigationFailed')).toHaveLength(0);
    });

    it('opens at the start of the book when main brings no data at all', async () => {
        await page.graph.flutter.sendMainWithoutDataAsync();

        expect(page.findActiveView().init).toHaveBeenCalledWith({ showTextStart: true });
        expect(page.listSentOf('loadDone')).toHaveLength(1);
        expect(page.listSentOf('navigationFailed')).toHaveLength(0);
    });

    it('sends loadFailed, and no loadDone, when the book\'s entry list cannot be fetched', async () => {
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
        (FoliateBookEntryDataSource.fetchAsync as jest.Mock).mockRejectedValue(new Error('HTTP 500'));

        await page.graph.flutter.sendMainAsync({});

        expect(page.listSentOf('loadFailed')).toHaveLength(1);
        expect(page.listSentOf('loadDone')).toHaveLength(0);
    });

    it('a failed opening chapter and a position nowhere to be found are told in this order: '
        + 'loadDone, chapterLoadFailed, navigationFailed', async () => {
        page.findChapterLoadFailure.mockReturnValue(FoliateChapterLoadFailureCauseEnum.UnsupportedCompression);
        page.findActiveView().resolveNavigation.mockReturnValue({ index: -1 });
        showSectionWhileOpening(0);

        await page.graph.flutter.sendMainAsync({ destination: 'epubcfi(/6/99)' });

        const told = page.listSentRoutes().filter((route) => ['loadDone', 'chapterLoadFailed', 'navigationFailed'].includes(route));
        expect(told).toEqual(['loadDone', 'chapterLoadFailed', 'navigationFailed']);
        expect(page.listSentOf('chapterLoadFailed')).toEqual([['chapterLoadFailed', { cause: 'unsupportedCompression' }]]);
    });

    it('navigationFailed is sent once for a position nowhere to be found', async () => {
        page.findActiveView().resolveNavigation.mockReturnValue({ index: -1 });

        await page.graph.flutter.sendMainAsync({ destination: 'epubcfi(/6/99)' });

        expect(page.listSentOf('navigationFailed')).toEqual([['navigationFailed']]);
    });

    it('holds the opening chapter\'s refusal until after loadDone and sends it once', async () => {
        page.findChapterLoadFailure.mockReturnValue(FoliateChapterLoadFailureCauseEnum.UnsupportedCompression);
        showSectionWhileOpening(0);

        await page.graph.flutter.sendMainAsync({});

        const routes = page.listSentRoutes();
        expect(routes.filter((route) => route === 'chapterLoadFailed')).toHaveLength(1);
        expect(routes.indexOf('chapterLoadFailed')).toBeGreaterThan(routes.indexOf('loadDone'));
    });

    it('tells a refused chapter shown after loadDone at once, and tells each chapter once', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.findChapterLoadFailure.mockReturnValue(FoliateChapterLoadFailureCauseEnum.UnsupportedCompression);

        page.loadSectionInView(page.createSectionDocument(), 1);
        page.loadSectionInView(page.createSectionDocument(), 1);

        expect(page.listSentOf('chapterLoadFailed')).toEqual([['chapterLoadFailed', { cause: 'unsupportedCompression' }]]);
    });

    it('says nothing about a chapter whose document loaded', async () => {
        await page.graph.flutter.sendMainAsync({});

        page.loadSectionInView(page.createSectionDocument(), 1);

        expect(page.listSentOf('chapterLoadFailed')).toHaveLength(0);
    });
});
