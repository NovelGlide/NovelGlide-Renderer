jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

jest.mock('@src/core/foliate/data/data_sources/FoliateBookEntryDataSource', () => ({
    FoliateBookEntryDataSource: { fetchAsync: jest.fn() },
}));

import { FootnoteService } from '@src/features/footnote/domain/services/FootnoteService';
import { HighlightService } from '@src/features/highlight/domain/services/HighlightService';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * `ReaderActiveSectionLoadedService`: what the reader does each time the view in
 * viewport loads a section. Written from the service's design: the text style is written again for every loaded document, the
 * blank-chapter notice goes (after `loadDone`), the highlight and footnote
 * services take the current view, the reading aid reports the book's script
 * and marks the readings; the bridge adds its `link` listener afterwards.
 */
describe('ReaderActiveSectionLoadedService', () => {
    const page = new ReaderPage();

    beforeEach(() => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
    });

    afterEach(() => {
        page.tearDown();
    });

    it('the services hear of the section in this order: style, blank-chapter notice, highlight, footnote, '
        + 'reading aid\'s script, reading aid\'s readings', async () => {
        await page.graph.flutter.sendMainAsync({});
        page.findChapterLoadFailure.mockReturnValue('unsupportedCompression');
        const doc = page.createSectionDocument();
        const other = page.createSectionDocument();
        page.renderer.getContents.mockReturnValue([{ doc: other, index: 0 }]);
        page.graph.flutter.sendSetFontSize(23);
        // So a style written again on this section's load shows.
        other.documentElement.style.removeProperty('--reader-font-size');
        const heard: string[] = [];
        let styleWhenNoticeSent = '';
        page.sent.mockImplementation((route: string) => {
            if (route === 'chapterLoadFailed') {
                heard.push('notice');
                styleWhenNoticeSent = other.documentElement.style.getPropertyValue('--reader-font-size');
            }
        });
        jest.spyOn(HighlightService.prototype, 'attachToView').mockImplementation(() => { heard.push('highlight'); });
        jest.spyOn(FootnoteService.prototype, 'attachToView').mockImplementation(() => { heard.push('footnote'); });
        jest.spyOn(ReadingAidService.prototype, 'reportBookScript').mockImplementation(() => { heard.push('script'); });
        jest.spyOn(ReadingAidService.prototype, 'annotateActive').mockImplementation(() => {
            heard.push('readings');
            return Promise.resolve();
        });
        page.loadSectionInView(doc, 1);

        expect(heard).toEqual(['notice', 'highlight', 'footnote', 'script', 'readings']);
        expect(styleWhenNoticeSent).toBe('23px');
    });

    it('the bridge\'s own link listener is added to the view after the footnote service took the view', async () => {
        await page.graph.flutter.sendMainAsync({});
        const order: string[] = [];
        jest.spyOn(FootnoteService.prototype, 'attachToView').mockImplementation(() => { order.push('footnote'); });
        const view = page.findActiveView();
        const addToView = view.addEventListener.bind(view);
        jest.spyOn(view, 'addEventListener').mockImplementation((type: string, ...rest: any[]) => {
            if (type === 'link') {
                order.push('link');
            }
            addToView(type, ...rest);
        });

        page.loadSectionInView(page.createSectionDocument());

        expect(order).toEqual(['footnote', 'link']);
    });

    it('a section a preload slot loads does not reach the highlight and footnote services', async () => {
        await page.graph.flutter.sendMainAsync({});
        const highlight = jest.spyOn(HighlightService.prototype, 'attachToView');
        const footnote = jest.spyOn(FootnoteService.prototype, 'attachToView');

        page.loadSectionIn(page.views[1], page.createSectionDocument(), 1);

        expect(highlight).not.toHaveBeenCalled();
        expect(footnote).not.toHaveBeenCalled();
    });
});
