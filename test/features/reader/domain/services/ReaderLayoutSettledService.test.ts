jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { ReadAloudService } from '@src/features/read-aloud/domain/services/ReadAloudService';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { ScreenReaderService } from '@src/features/screen-reader/domain/services/ScreenReaderService';
import { TextStyleService } from '@src/features/text-style/domain/services/TextStyleService';
import { WideContentShrinkService } from '@src/features/wide-content/domain/services/WideContentShrinkService';
import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * `ReaderLayoutSettledService`: what the reader does once a re-layout has
 * settled. Written from the service's design: the sections
 * out of view take the text style and the book's own readings are aligned, the wide content takes its final size, the reading aid draws its readings again, the read-text judgements are dropped,
 * the read-aloud sentence is measured again, `layoutSettled` follows,
 * even when the measurement fails, and the screen reader gets the pages anew.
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

    it('the text style is written, the wide content takes its final size, the readings are drawn again, the judgements dropped, the sentence measured again, '
        + 'then layoutSettled sent and the screen reader\'s pages', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        const heard: string[] = [];
        jest.spyOn(TextStyleService.prototype, 'handleLayoutSettled').mockImplementation(() => { heard.push('text style'); });
        jest.spyOn(WideContentShrinkService.prototype, 'handleLayoutSettled').mockImplementation(() => { heard.push('wide content'); });
        jest.spyOn(ReadingAidService.prototype, 'handleLayoutSettled').mockImplementation(() => { heard.push('readings'); });
        jest.spyOn(BookTextDocumentRepositoryImpl.prototype, 'forgetJudgements').mockImplementation(() => { heard.push('forget'); });
        jest.spyOn(ReadAloudService.prototype, 'remeasureAsync').mockImplementation(async () => {
            heard.push('measure');
        });
        jest.spyOn(ScreenReaderService.prototype, 'sendPages').mockImplementation(() => { heard.push('screen reader'); });
        page.sent.mockImplementation((route: string) => {
            if (route === 'layoutSettled') {
                heard.push('layoutSettled');
            }
        });

        await settleLayoutAsync();

        expect(heard).toEqual(['text style', 'wide content', 'readings', 'forget', 'measure', 'layoutSettled', 'screen reader']);
    });

    it('layoutSettled is still sent when measuring the sentence again fails', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        jest.spyOn(ReadAloudService.prototype, 'remeasureAsync')
            .mockRejectedValue(new TypeError('a bug of our own'));

        await settleLayoutAsync();

        expect(page.listSentOf('layoutSettled')).toEqual([['layoutSettled', { viewportWidth: 1024, viewportHeight: 768 }]]);
    });

    it('layoutSettled is still sent when aligning the book\'s readings fails', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.sent.mockClear();
        jest.spyOn(TextStyleService.prototype, 'handleLayoutSettled').mockImplementation(() => {
            throw new TypeError('a bug of our own');
        });

        await settleLayoutAsync();

        expect(page.listSentOf('layoutSettled')).toHaveLength(1);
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
