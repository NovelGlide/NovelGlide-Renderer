/**
 * `ReadingAidService` sends `pageMarksRepainted` once other readings are drawn
 * on the page in view: Flutter keeps pictures of the pages, and a message sent
 * before the drawing would make it take the old page again.
 */

jest.mock('@sglkc/kuromoji', () => ({ builder: jest.fn() }));

jest.mock('@foliate/overlayer.js', () => ({ Overlayer: jest.fn() }));

import { ReadingAidAboveDrawDataSource } from '@src/features/reading-aid/data/data_sources/ReadingAidAboveDrawDataSource';
import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeStyle, layOut, tearDownLayout } from '../../../../support/FakeLayout';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { FakeReadingDictionaries, PINYIN_TABLE_PATH, ZHUYIN_TABLE_PATH } from '../../../../support/FakeReadingDictionaries';
import { buildReadingAidService } from '../../../../support/ReadingAidParts';
import { SpyOverlayer } from '../../../../support/SpyOverlayer';

async function settleAsync(): Promise<void> {
    await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
}

/** The view of a Chinese book that shows [doc]. */
class FakeView {
    readonly book = { metadata: { language: 'zh' } };

    readonly overlayer = new SpyOverlayer();

    readonly content: FakeLoadedContent;

    readonly renderer = { page: 1, getContents: (): FakeLoadedContent[] => [this.content] };

    constructor(readonly doc: Document) {
        this.content = new FakeLoadedContent(doc, 0, this.overlayer);
    }
}

/** The bridge the aid reads: [view] in view, every node on its page. */
class FakeReader {
    readonly getAllLoadedContents = jest.fn(() => [this.view.content]);

    readonly applyRootClass = jest.fn();

    readonly startLayoutSettleTimer = jest.fn();

    readonly isFixedLayoutDocument = jest.fn().mockReturnValue(false);

    readonly isNodeOnCurrentPage = jest.fn().mockReturnValue(true);

    constructor(readonly view: FakeView) {}
}

describe('ReadingAidService — pageMarksRepainted', () => {
    const dictionaries = new FakeReadingDictionaries();
    let channel: FakeFlutterChannelDataSource;
    let shown: FakeView;
    let reader: FakeReader;
    let service: ReadingAidService;
    /** What was done, in order: a reading drawn, or a route sent. */
    let steps: string[];
    let errorSpy: jest.SpyInstance;

    function buildView(): FakeView {
        const view = new FakeView(layOut('<p>看字</p>', { book: new FakeStyle({ writingMode: 'vertical-rl' }) }).doc);
        view.doc.body.className = 'book';
        return view;
    }

    function setAid(changes: Record<string, unknown> = {}): void {
        channel.receive('setReadingAid', {
            enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'auto', toneSandhi: true, ...changes,
        });
    }

    beforeEach(() => {
        jest.spyOn(ReadingAidAboveDrawDataSource.prototype, 'measureReadingWidth').mockReturnValue(NaN);
        errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        dictionaries.install();
        dictionaries.serveEveryHanAs(ZHUYIN_TABLE_PATH, 'ㄗˋ');
        dictionaries.serveEveryHanAs(PINYIN_TABLE_PATH, 'zi4');
        steps = [];
        channel = new FakeFlutterChannelDataSource();
        channel.sendMock.mockImplementation((route: string) => { steps.push(route); });
        shown = buildView();
        shown.overlayer.add.mockImplementation(() => { steps.push('drawn'); });
        reader = new FakeReader(shown);
        service = buildReadingAidService(reader as never, channel as never);
    });

    afterEach(() => {
        tearDownLayout();
        dictionaries.restore();
        jest.restoreAllMocks();
    });

    it.each([
        { name: 'tone sandhi turned off', changes: { toneSandhi: false } },
        { name: 'pinyin in place of zhuyin, in the same room', changes: { zhReadingMode: 'hanyuPinyin' } },
    ])('$name: sent after the readings are drawn', async ({ changes }) => {
        setAid();
        await settleAsync();
        steps = [];

        setAid(changes);
        await settleAsync();

        expect(steps[0]).toBe('drawn');
        expect(steps[steps.length - 1]).toBe('pageMarksRepainted');
    });

    it('the same settings again: not sent', async () => {
        setAid();
        await settleAsync();
        steps = [];

        setAid();
        await settleAsync();

        expect(steps).toEqual([]);
    });

    it('readings that take other room: not sent, as the page is laid out again', async () => {
        setAid();
        await settleAsync();
        steps = [];

        setAid({ enabled: false });
        await settleAsync();

        expect(reader.startLayoutSettleTimer).toHaveBeenCalledTimes(2);
        expect(steps).toEqual([]);
    });

    it('settings that come before a book is open: not sent', async () => {
        Object.assign(shown, { renderer: undefined });
        reader.getAllLoadedContents.mockReturnValue([]);

        setAid();
        await settleAsync();

        expect(steps).toEqual([]);
        expect(errorSpy).not.toHaveBeenCalled();
    });

    it('a book with no page in view yet: not sent', async () => {
        shown.renderer.getContents = () => [];
        reader.getAllLoadedContents.mockReturnValue([]);

        setAid();
        await settleAsync();

        expect(steps).toEqual([]);
        expect(errorSpy).not.toHaveBeenCalled();
    });

    it('a message that fails to go out is logged', async () => {
        setAid();
        await settleAsync();
        const error = new Error('no channel');
        channel.sendMock.mockImplementation(() => { throw error; });

        setAid({ toneSandhi: false });
        await settleAsync();

        expect(errorSpy).toHaveBeenCalledWith(error);
    });

    it('the first page, drawn once the dictionary has loaded: sent then, and not for the next page', async () => {
        setAid();
        await settleAsync();
        expect(steps.slice(-2)).toEqual(['drawn', 'pageMarksRepainted']);
        steps = [];

        shown.renderer.page = 2;
        service.redrawActivePage();
        await settleAsync();

        expect(steps).toContain('drawn');
        expect(steps).not.toContain('pageMarksRepainted');
    });

    it('the first page beside another document in view: sent, too', async () => {
        const beside = buildView().content;
        shown.renderer.getContents = () => [shown.content, beside];

        setAid();
        await settleAsync();

        expect(steps[steps.length - 1]).toBe('pageMarksRepainted');
    });

    it('a page not in view that waited for the dictionary: not sent', async () => {
        reader.isNodeOnCurrentPage.mockImplementation((node: Node) => node.ownerDocument !== shown.doc);
        setAid();
        const preloadedPage = buildView();

        await service.annotatePreloadedPageAsync(preloadedPage as never);

        expect(preloadedPage.overlayer.add).toHaveBeenCalled();
        expect(steps).toEqual([]);
    });

    it('a page not in view, while the view in viewport has no renderer: not sent', async () => {
        reader.isNodeOnCurrentPage.mockImplementation((node: Node) => node.ownerDocument !== shown.doc);
        setAid();
        const preloadedPage = buildView();
        Object.assign(shown, { renderer: undefined });

        await service.annotatePreloadedPageAsync(preloadedPage as never);

        expect(preloadedPage.overlayer.add).toHaveBeenCalled();
        expect(steps).toEqual([]);
    });
});
