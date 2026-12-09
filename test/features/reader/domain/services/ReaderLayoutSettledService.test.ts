jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

jest.mock('@src/core/foliate/data/data_sources/FoliateBookEntryDataSource', () => ({
    FoliateBookEntryDataSource: { fetchAsync: jest.fn() },
}));

import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { ReadAloudService } from '@src/features/read-aloud/domain/services/ReadAloudService';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * `ReaderLayoutSettledService`: what the reader does once a re-layout has
 * settled. Written from the service's design: the
 * reading aid draws its readings again, the read-text judgements are dropped,
 * the read-aloud sentence is measured again, and `layoutSettled` follows one
 * more paint, even when the measurement fails.
 */
describe('ReaderLayoutSettledService', () => {
    const page = new ReaderPage();

    beforeEach(() => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        page.tearDown();
    });

    /** Lets the layout settle timer run out. */
    function settleLayoutAsync(): Promise<void> {
        page.graph.foliateReaderRepository.startLayoutSettleTimer();
        return jest.advanceTimersByTimeAsync(1000);
    }

    it('the readings are drawn again, the judgements dropped, the sentence measured again, a paint '
        + 'awaited, then layoutSettled sent', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        const heard: string[] = [];
        jest.spyOn(ReadingAidService.prototype, 'handleLayoutSettled').mockImplementation(() => { heard.push('readings'); });
        jest.spyOn(BookTextDocumentRepositoryImpl.prototype, 'forgetJudgements').mockImplementation(() => { heard.push('forget'); });
        jest.spyOn(ReadAloudService.prototype, 'remeasureAsync').mockImplementation(async () => {
            heard.push('measure');
        });
        jest.spyOn(page.graph.foliateReaderRepository, 'waitForPaintCommitAsync').mockImplementation(async () => {
            heard.push('paint');
        });
        page.sent.mockImplementation((route: string) => {
            if (route === 'layoutSettled') {
                heard.push('layoutSettled');
            }
        });

        await settleLayoutAsync();

        // The bridge may wait for a paint of its own before it calls the runner; only what follows the measuring is the runner's.
        expect(heard.slice(heard.indexOf('readings'))).toEqual(['readings', 'forget', 'measure', 'paint', 'layoutSettled']);
    });

    it('layoutSettled waits for the paint', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        const pendingPaints: Array<() => void> = [];
        jest.spyOn(page.graph.foliateReaderRepository, 'waitForPaintCommitAsync').mockImplementation(
            () => new Promise<void>((resolve) => { pendingPaints.push(resolve); }),
        );

        await settleLayoutAsync();
        expect(page.listSentOf('layoutSettled')).toHaveLength(0);

        // Every paint the settle waits for, in turn, however many the bridge and the runner wait for.
        for (let round = 0; round < 3; round += 1) {
            pendingPaints.splice(0).forEach((paintDone) => paintDone());
            await jest.advanceTimersByTimeAsync(10);
        }

        expect(page.listSentOf('layoutSettled')).toEqual([['layoutSettled']]);
    });

    it('layoutSettled is still sent when measuring the sentence again fails', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        jest.spyOn(ReadAloudService.prototype, 'remeasureAsync')
            .mockRejectedValue(new TypeError('a bug of our own'));
        const waitsForPaint = jest.spyOn(page.graph.foliateReaderRepository, 'waitForPaintCommitAsync');

        await settleLayoutAsync();

        expect(page.listSentOf('layoutSettled')).toEqual([['layoutSettled']]);
        expect(waitsForPaint).toHaveBeenCalled();
    });

    it('a settle that fails to measure again still drops the judgements first', async () => {
        await page.graph.flutter.sendMainAsync({});
        const forgets = jest.spyOn(BookTextDocumentRepositoryImpl.prototype, 'forgetJudgements');
        jest.spyOn(ReadAloudService.prototype, 'remeasureAsync')
            .mockRejectedValue(new TypeError('a bug of our own'));

        await settleLayoutAsync();

        expect(forgets).toHaveBeenCalledTimes(1);
    });
});
