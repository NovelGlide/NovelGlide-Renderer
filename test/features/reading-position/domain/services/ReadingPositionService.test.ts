jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { ReadingPositionHostRepositoryImpl } from '@src/features/reading-position/data/repositories/ReadingPositionHostRepositoryImpl';
import { ReadingPositionService } from '@src/features/reading-position/domain/services/ReadingPositionService';
import { ReadAloudService } from '@src/features/read-aloud/domain/services/ReadAloudService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * `ReadingPositionService`: tells Flutter where the reader is and when it has
 * painted: `setState`, `setWritingMode`, `navigationLanded` and `layoutSettled`.
 * Written from the service's design: it registers no route,
 * listens to the bridge's writing-mode, position and paint moments, and sends
 * `layoutSettled` for the layout-settled runner.
 */
describe('ReadingPositionService', () => {
    const page = new ReaderPage();

    beforeEach(() => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
    });

    afterEach(() => {
        page.tearDown();
    });

    /** The `setState` payloads sent to Flutter, in order. */
    function listStatesSent(): any[] {
        return page.listSentOf('setState').map((call) => call[1]);
    }

    it('registers no route: it only tells Flutter', () => {
        const channel = new FakeFlutterChannelDataSource();

        new ReadingPositionService(new ReadingPositionHostRepositoryImpl(channel), page.graph.foliateReaderRepository);

        expect(channel.registerMock).not.toHaveBeenCalled();
    });

    it('a page the view relocates to is told as setState, with the position and the chapter it is in', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        Object.assign(page.renderer, { page: 2, pages: 12 });

        page.relocate({
            cfi: 'epubcfi(/6/4!/4/2)',
            fraction: 0.25,
            section: { current: 1, total: 3 },
            tocItem: { label: 'Chapter', href: 'OEBPS/q%26a%23b.xhtml#part-2' },
        });

        expect(listStatesSent()).toEqual([expect.objectContaining({
            startCfi: 'epubcfi(/6/4!/4/2)',
            chapterIdentifier: 'OEBPS/q&a#b.xhtml',
            chapterCurrentPage: 2,
            chapterTotalPage: 10,
            atStart: false,
            atEnd: false,
            bookFraction: 0.25,
            // A reflowed book's page is a range of startCfi, so no page is listed.
            pageCfis: [],
        })]);
    });

    it('a location before the first TOC entry has an empty breadcrumb and chapter identifier', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();

        page.relocate({ tocItem: undefined });

        expect(listStatesSent()).toEqual([expect.objectContaining({ breadcrumb: '', chapterIdentifier: '' })]);
    });

    it('a TOC entry in a book that has no table of contents is in no chapter of it', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        page.graph.foliateReaderRepository.view.book.toc = null;

        page.relocate({ tocItem: { label: 'Chapter', href: 'ch1.xhtml' } });

        expect(listStatesSent()).toEqual([expect.objectContaining({ breadcrumb: null, chapterIdentifier: 'ch1.xhtml' })]);
    });

    it('a section that is vertical-rl is told once as setWritingMode, and again only when it changes', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        const vertical = page.createSectionDocument();
        vertical.body.style.writingMode = 'vertical-rl';
        const horizontal = page.createSectionDocument();

        page.loadSectionInView(vertical);
        page.loadSectionInView(page.createSectionDocument());
        page.loadSectionInView(horizontal);

        expect(page.listSentOf('setWritingMode')).toEqual([
            ['setWritingMode', { isVerticalRl: true }],
            ['setWritingMode', { isVerticalRl: false }],
        ]);
    });

    it('setWritingMode is sent before the notice that the chapter shown is blank', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        page.findChapterLoadFailure.mockReturnValue('unsupportedCompression');
        const vertical = page.createSectionDocument();
        vertical.body.style.writingMode = 'vertical-rl';

        page.loadSectionInView(vertical, 1);

        const routes = page.listSentRoutes();
        expect(routes.indexOf('setWritingMode')).toBeGreaterThanOrEqual(0);
        expect(routes.indexOf('setWritingMode')).toBeLessThan(routes.indexOf('chapterLoadFailed'));
    });

    it('a page painted by the opening navigation is told as navigationLanded with its CFI', async () => {
        await page.graph.flutter.sendMainAsync({});

        const confirmed = page.listSentOf('navigationLanded');
        expect(confirmed).toHaveLength(1);
        expect(confirmed[0][1]).toEqual({ cfi: expect.any(String) });
    });

    it('layoutSettled is sent after a re-layout, with the size of the window', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();

        page.graph.foliateReaderRepository.startLayoutSettleTimer();
        await jest.advanceTimersByTimeAsync(1000);

        expect(page.listSentOf('layoutSettled')).toEqual([['layoutSettled', { viewportWidth: 1024, viewportHeight: 768 }]]);
    });

    it('layoutSettled is sent even when measuring the read-aloud sentence again fails', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
        jest.spyOn(ReadAloudService.prototype, 'remeasureAsync')
            .mockRejectedValue(new TypeError('a bug of our own'));

        page.graph.foliateReaderRepository.startLayoutSettleTimer();
        await jest.advanceTimersByTimeAsync(1000);

        expect(page.listSentOf('layoutSettled')).toHaveLength(1);
    });
});
