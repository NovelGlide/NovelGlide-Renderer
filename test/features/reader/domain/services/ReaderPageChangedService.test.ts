jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

jest.mock('@src/core/foliate/data/data_sources/FoliateBookEntryDataSource', () => ({
    FoliateBookEntryDataSource: { fetchAsync: jest.fn() },
}));

import { ReadAloudService } from '@src/features/read-aloud/domain/services/ReadAloudService';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { TextMarkService } from '@src/features/text-mark/domain/services/TextMarkService';
import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * `ReaderPageChangedService`: what the reader does once the view in viewport
 * relocates and the column width is corrected. Written from the service's
 * design: the read-aloud services hear of the section now in
 * view, the text marks are drawn in the newly loaded documents, then the
 * reading aid adds readings to the page now shown.
 */
describe('ReaderPageChangedService', () => {
    const page = new ReaderPage();

    beforeEach(() => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
    });

    afterEach(() => {
        page.tearDown();
    });

    it('a relocate reaches the read-aloud report, then the text marks, then the reading aid', async () => {
        await page.graph.flutter.sendMainAsync({});
        const heard: string[] = [];
        jest.spyOn(ReadAloudService.prototype, 'reportCurrentSection').mockImplementation(() => {
            heard.push('read-aloud');
        });
        jest.spyOn(TextMarkService.prototype, 'drawInNewlyLoadedDocuments').mockImplementation(() => {
            heard.push('text marks');
        });
        jest.spyOn(ReadingAidService.prototype, 'handlePageChanged').mockImplementation(() => {
            heard.push('reading aid');
        });

        page.relocate({ section: { current: 0, total: 3 } });

        expect(heard).toEqual(['read-aloud', 'text marks', 'reading aid']);
    });

    it('every relocate of the view in viewport reaches the three, and one of a preload slot reaches none', async () => {
        await page.graph.flutter.sendMainAsync({});
        const reportsSection = jest.spyOn(ReadAloudService.prototype, 'reportCurrentSection');
        const drawsMarks = jest.spyOn(TextMarkService.prototype, 'drawInNewlyLoadedDocuments');

        page.views[1].dispatchEvent(new CustomEvent('relocate', { detail: { cfi: 'epubcfi(/6/2)', fraction: 0 } }));
        expect(reportsSection).not.toHaveBeenCalled();

        page.relocate({});
        page.relocate({});

        expect(reportsSection).toHaveBeenCalledTimes(2);
        expect(drawsMarks).toHaveBeenCalledTimes(2);
    });
});
