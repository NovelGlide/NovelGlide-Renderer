import { FoliateNearbyPageEntity } from '@src/core/foliate/domain/entities/FoliateNearbyPageEntity';
import { NearbyPageHostRepositoryImpl } from '@src/features/nearby-page/data/repositories/NearbyPageHostRepositoryImpl';
import { NearbyPageService } from '@src/features/nearby-page/domain/services/NearbyPageService';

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
describe('NearbyPageService', () => {
    const view = document.createElement('div');
    const page = new FoliateNearbyPageEntity(view as never, 'epubcfi(/6/4)', 3);

    let channel: FakeFlutterChannelDataSource;
    /** What was done, in order. */
    let steps: string[];
    let showNearbyPageAsync: jest.Mock;
    let hideNearbyPageAsync: jest.Mock;
    let drawHighlights: jest.Mock;
    let drawSearchMarks: jest.Mock;
    let annotate: jest.Mock;
    let highlightService: { drawOnNearbyViewAsync: jest.Mock; isTextSelected: boolean };
    let consoleError: jest.SpyInstance;

    beforeEach(() => {
        steps = [];
        consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        channel = new FakeFlutterChannelDataSource();
        channel.sendMock.mockImplementation((route: string) => { steps.push(route); });
        showNearbyPageAsync = jest.fn(async () => {
            steps.push('show');
            return page;
        });
        hideNearbyPageAsync = jest.fn(async () => { steps.push('hide'); });
        drawHighlights = jest.fn(async () => { steps.push('highlights'); });
        drawSearchMarks = jest.fn(() => { steps.push('search'); });
        annotate = jest.fn(async () => { steps.push('readings'); });
        highlightService = { drawOnNearbyViewAsync: drawHighlights, isTextSelected: false };
        new NearbyPageService(
            new NearbyPageHostRepositoryImpl(channel),
            { showNearbyPageAsync, hideNearbyPageAsync } as never,
            highlightService as never,
            { drawOnNearbyView: drawSearchMarks } as never,
            { annotateNearbyViewAsync: annotate } as never,
            { drawInNewlyLoadedDocuments: () => { steps.push('text marks'); } } as never,
        );
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('draws the marks over the page in the order a page in view gets them, then answers', async () => {
        channel.receive('showNearbyPage', { requestId: 'r1', pageOffset: -2 });
        await settleAsync();

        expect(showNearbyPageAsync.mock.calls).toEqual([[-2]]);
        expect(steps).toEqual(['show', 'highlights', 'search', 'text marks', 'readings', 'nearbyPageShown']);
        for (const draw of [drawHighlights, drawSearchMarks, annotate]) {
            expect(draw.mock.calls).toEqual([[view]]);
        }
        expect(channel.sendMock.mock.calls).toEqual([
            ['nearbyPageShown', { requestId: 'r1', sectionCfi: 'epubcfi(/6/4)', chapterCurrentPage: 3 }],
        ]);
    });

    it.each(['highlights', 'readings'])('waits for the %s to be drawn', async (mark) => {
        const drawing = new HeldPromise();
        (mark === 'highlights' ? drawHighlights : annotate).mockReturnValue(drawing.promise);

        channel.receive('showNearbyPage', { requestId: 'r1', pageOffset: 1 });
        await settleAsync();
        expect(channel.sendMock).not.toHaveBeenCalled();

        drawing.release();
        await settleAsync();
        expect(channel.sendMock).toHaveBeenCalledTimes(1);
    });

    it('answers that there is no page, drawing nothing and hiding nothing', async () => {
        showNearbyPageAsync.mockResolvedValue(null);

        channel.receive('showNearbyPage', { requestId: 'r1', pageOffset: 1 });
        await settleAsync();

        expect(steps).toEqual(['nearbyPageShown']);
        expect(channel.sendMock).toHaveBeenCalledWith(
            'nearbyPageShown', { requestId: 'r1', sectionCfi: null, chapterCurrentPage: null },
        );
    });

    it('shows no page while text is selected, which the host would cover', async () => {
        highlightService.isTextSelected = true;

        channel.receive('showNearbyPage', { requestId: 'r1', pageOffset: 1 });
        await settleAsync();

        expect(showNearbyPageAsync).not.toHaveBeenCalled();
        expect(channel.sendMock.mock.calls).toEqual([
            ['nearbyPageShown', { requestId: 'r1', sectionCfi: null, chapterCurrentPage: null }],
        ]);
    });

    it('puts a page away whose marks fail, reports it, and answers that there is none', async () => {
        const failure = new Error('no overlayer');
        annotate.mockRejectedValue(failure);

        channel.receive('showNearbyPage', { requestId: 'r1', pageOffset: 1 });
        await settleAsync();

        expect(consoleError.mock.calls).toEqual([['[NearbyPage] showing failed:', failure]]);
        expect(steps.slice(-2)).toEqual(['hide', 'nearbyPageShown']);
        expect(channel.sendMock.mock.calls).toEqual([
            ['nearbyPageShown', { requestId: 'r1', sectionCfi: null, chapterCurrentPage: null }],
        ]);
    });

    it.each([
        { route: 'showNearbyPage', answer: ['nearbyPageShown', { requestId: 'r1', sectionCfi: null, chapterCurrentPage: null }] },
        { route: 'hideNearbyPage', answer: ['nearbyPageHidden', { requestId: 'r1' }] },
    ])('answers $route also when putting the page away fails, and reports that', async ({ route, answer }) => {
        const failure = new Error('gone');
        annotate.mockRejectedValue(new Error('no overlayer'));
        hideNearbyPageAsync.mockRejectedValue(failure);

        channel.receive(route, { requestId: 'r1', pageOffset: 1 });
        await settleAsync();

        expect(consoleError).toHaveBeenLastCalledWith('[NearbyPage] putting it away failed:', failure);
        expect(channel.sendMock.mock.calls).toEqual([answer]);
    });

    it('answers a hide once the page in view is drawn again', async () => {
        const drawing = new HeldPromise();
        hideNearbyPageAsync.mockReturnValue(drawing.promise);

        channel.receive('hideNearbyPage', { requestId: 'r2' });
        await settleAsync();
        expect(channel.sendMock).not.toHaveBeenCalled();

        drawing.release();
        await settleAsync();
        expect(channel.sendMock.mock.calls).toEqual([['nearbyPageHidden', { requestId: 'r2' }]]);
    });
});
