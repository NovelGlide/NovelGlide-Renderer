import { FoliatePreloadedPageEntity } from '@src/core/foliate/domain/entities/FoliatePreloadedPageEntity';
import { PagePreloadHostRepositoryImpl } from '@src/features/page-preload/data/repositories/PagePreloadHostRepositoryImpl';
import { PagePreloadService } from '@src/features/page-preload/domain/services/PagePreloadService';

import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { HeldPromise } from '../../../../support/HeldPromise';

/** Lets every queued microtask and timer callback run. */
async function settleAsync(): Promise<void> {
    await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
}

/**
 * Showing Flutter a page near the one in view: it is told once the page looks
 * as it will when the reader turns to it, and every request has one answer.
 */
describe('PagePreloadService', () => {
    const view = document.createElement('div');
    const page = new FoliatePreloadedPageEntity(view as never, 'epubcfi(/6/4)', 3);

    let channel: FakeFlutterChannelDataSource;
    /** What was done, in order. */
    let steps: string[];
    let showPreloadedPageAsync: jest.Mock;
    let hidePreloadedPageAsync: jest.Mock;
    let drawHighlights: jest.Mock;
    let drawSearchMarks: jest.Mock;
    let annotate: jest.Mock;
    let highlightService: { drawOnPreloadedPageAsync: jest.Mock; isTextSelected: boolean };
    let consoleError: jest.SpyInstance;

    beforeEach(() => {
        steps = [];
        consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        channel = new FakeFlutterChannelDataSource();
        channel.sendMock.mockImplementation((route: string) => { steps.push(route); });
        showPreloadedPageAsync = jest.fn(async () => {
            steps.push('show');
            return page;
        });
        hidePreloadedPageAsync = jest.fn(async () => { steps.push('hide'); });
        drawHighlights = jest.fn(async () => { steps.push('highlights'); });
        drawSearchMarks = jest.fn(() => { steps.push('search'); });
        annotate = jest.fn(async () => { steps.push('readings'); });
        highlightService = { drawOnPreloadedPageAsync: drawHighlights, isTextSelected: false };
        new PagePreloadService(
            new PagePreloadHostRepositoryImpl(channel),
            { showPreloadedPageAsync, hidePreloadedPageAsync } as never,
            highlightService as never,
            { drawOnPreloadedPage: drawSearchMarks } as never,
            { annotatePreloadedPageAsync: annotate } as never,
            { drawInNewlyLoadedDocuments: () => { steps.push('text marks'); } } as never,
        );
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('draws the marks over the page in the order a page in view gets them, then answers', async () => {
        channel.receive('showPreloadedPage', { requestId: 'r1', pageOffset: -2 });
        await settleAsync();

        expect(showPreloadedPageAsync.mock.calls).toEqual([[-2]]);
        expect(steps).toEqual(['show', 'highlights', 'search', 'text marks', 'readings', 'preloadedPageShown']);
        for (const draw of [drawHighlights, drawSearchMarks, annotate]) {
            expect(draw.mock.calls).toEqual([[view]]);
        }
        expect(channel.sendMock.mock.calls).toEqual([
            ['preloadedPageShown', { requestId: 'r1', sectionCfi: 'epubcfi(/6/4)', chapterCurrentPage: 3 }],
        ]);
    });

    it.each(['highlights', 'readings'])('waits for the %s to be drawn', async (mark) => {
        const drawing = new HeldPromise();
        (mark === 'highlights' ? drawHighlights : annotate).mockReturnValue(drawing.promise);

        channel.receive('showPreloadedPage', { requestId: 'r1', pageOffset: 1 });
        await settleAsync();
        expect(channel.sendMock).not.toHaveBeenCalled();

        drawing.release();
        await settleAsync();
        expect(channel.sendMock).toHaveBeenCalledTimes(1);
    });

    it('answers that there is no page, drawing nothing and hiding nothing', async () => {
        showPreloadedPageAsync.mockResolvedValue(null);

        channel.receive('showPreloadedPage', { requestId: 'r1', pageOffset: 1 });
        await settleAsync();

        expect(steps).toEqual(['preloadedPageShown']);
        expect(channel.sendMock).toHaveBeenCalledWith(
            'preloadedPageShown', { requestId: 'r1', sectionCfi: null, chapterCurrentPage: null },
        );
    });

    it('shows no page while text is selected, which the host would cover', async () => {
        highlightService.isTextSelected = true;

        channel.receive('showPreloadedPage', { requestId: 'r1', pageOffset: 1 });
        await settleAsync();

        expect(showPreloadedPageAsync).not.toHaveBeenCalled();
        expect(channel.sendMock.mock.calls).toEqual([
            ['preloadedPageShown', { requestId: 'r1', sectionCfi: null, chapterCurrentPage: null }],
        ]);
    });

    it('puts a page away whose marks fail, reports it, and answers that there is none', async () => {
        const failure = new Error('no overlayer');
        annotate.mockRejectedValue(failure);

        channel.receive('showPreloadedPage', { requestId: 'r1', pageOffset: 1 });
        await settleAsync();

        expect(consoleError.mock.calls).toEqual([['[PagePreload] showing failed:', failure]]);
        expect(steps.slice(-2)).toEqual(['hide', 'preloadedPageShown']);
        expect(channel.sendMock.mock.calls).toEqual([
            ['preloadedPageShown', { requestId: 'r1', sectionCfi: null, chapterCurrentPage: null }],
        ]);
    });

    it.each([
        { route: 'showPreloadedPage', answer: ['preloadedPageShown', { requestId: 'r1', sectionCfi: null, chapterCurrentPage: null }] },
        { route: 'hidePreloadedPage', answer: ['preloadedPageHidden', { requestId: 'r1' }] },
    ])('answers $route also when putting the page away fails, and reports that', async ({ route, answer }) => {
        const failure = new Error('gone');
        annotate.mockRejectedValue(new Error('no overlayer'));
        hidePreloadedPageAsync.mockRejectedValue(failure);

        channel.receive(route, { requestId: 'r1', pageOffset: 1 });
        await settleAsync();

        expect(consoleError).toHaveBeenLastCalledWith('[PagePreload] putting it away failed:', failure);
        expect(channel.sendMock.mock.calls).toEqual([answer]);
    });

    it('answers a hide once the page in view is drawn again', async () => {
        const drawing = new HeldPromise();
        hidePreloadedPageAsync.mockReturnValue(drawing.promise);

        channel.receive('hidePreloadedPage', { requestId: 'r2' });
        await settleAsync();
        expect(channel.sendMock).not.toHaveBeenCalled();

        drawing.release();
        await settleAsync();
        expect(channel.sendMock.mock.calls).toEqual([['preloadedPageHidden', { requestId: 'r2' }]]);
    });
});
