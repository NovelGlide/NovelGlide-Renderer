import { ReadingAidDocumentRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDocumentRepositoryImpl';
import { ReadingAidDrawingRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDrawingRepositoryImpl';
import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
/**
 * `ReadingAidService` over a fixed-layout (pre-paginated) book: it draws no
 * reading on any page, whatever the toggle, the mode, the page turn or the
 * spread, tells the host no error, and changes no page's layout; a reflowed
 * book is the control of each case.
 *
 * Techniques: decision table (layout x entry point that draws: first load,
 * page change, switch on, mode change), equivalence partitioning (a page with
 * text, a page that is an SVG with no `body`), error guessing (a spread of
 * both).
 */

jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

jest.mock('@foliate/overlayer.js', () => ({
    Overlayer: jest.fn(),
}));

import { ReadingAidHostRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import { ReadingAidTextMeasureDataSource } from '@src/features/reading-aid/data/data_sources/ReadingAidTextMeasureDataSource';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { FakeReadingDictionaries, ZHUYIN_TABLE_PATH } from '../../../../support/FakeReadingDictionaries';
import { layOut, tearDownLayout } from '../../../../support/FakeLayout';
import { SpyOverlayer } from '../../../../support/SpyOverlayer';

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const dictionaries = new FakeReadingDictionaries();

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** The book of the view: Chinese. */
class FakeChineseBook {
    readonly metadata = { language: 'zh' };
}

/** The paginator or the spread: the documents it holds now. */
class FakeShownPages {
    readonly getContents: jest.Mock;

    page = 0;

    constructor(contents: FakeLoadedContent<SpyOverlayer>[]) {
        this.getContents = jest.fn().mockReturnValue(contents);
    }
}

/** The view of the book. */
class FakeShownView {
    readonly book = new FakeChineseBook();

    constructor(readonly renderer: FakeShownPages) {}
}

/** The reader API the aid reads: the view, whether the book is fixed-layout, and the stubs of what reserves room. */
class FakeShownReaderRepository {
    readonly view: FakeShownView;

    readonly applyRootClass = jest.fn();

    readonly startLayoutSettleTimer = jest.fn();

    readonly getAllLoadedContents: jest.Mock;

    readonly isNodeOnCurrentPage = jest.fn().mockReturnValue(true);

    constructor(readonly isFixedLayout: boolean, readonly contents: FakeLoadedContent<SpyOverlayer>[]) {
        this.view = new FakeShownView(new FakeShownPages(contents));
        this.getAllLoadedContents = jest.fn().mockReturnValue(contents);
    }
}

/** A page of text with an overlayer that draws nothing and lists what it was asked. */
function buildTextPage(index: number): FakeLoadedContent<SpyOverlayer> {
    return new FakeLoadedContent(layOut('<p>漢字</p>').doc, index, new SpyOverlayer());
}

/** A page that is one SVG picture: its document has no `body`. */
function buildSvgPage(index: number): FakeLoadedContent<SpyOverlayer> {
    const doc = document.implementation.createDocument(SVG_NAMESPACE, 'svg', null);
    return new FakeLoadedContent(doc, index, new SpyOverlayer());
}

/** The aid over [bridge], on, in [mode], with its first pass done. */
async function startAidAsync(bridge: FakeShownReaderRepository, mode: string): Promise<ReadingAidService> {
    const service = new ReadingAidService({ readingAidDocumentRepository: new ReadingAidDocumentRepositoryImpl(), readingAidHostRepository: new ReadingAidHostRepositoryImpl({ flutterChannelDataSource }), readingAidDrawingRepository: new ReadingAidDrawingRepositoryImpl(), bookTextDocumentRepository: new BookTextDocumentRepositoryImpl(), readingAidDictionaryRepository: new ReadingAidDictionaryRepositoryImpl(), foliateReaderRepository: bridge as never });
    flutterChannelDataSource.receive('setReadingAid', { enabled: true, zhReadingMode: mode, language: 'auto', toneSandhi: true });
    await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    return service;
}

/** How many drawings were added to all of [pages]' overlayers. */
function countDrawings(pages: FakeLoadedContent<SpyOverlayer>[]): number {
    return pages.reduce((sum, page) => sum + page.overlayer!.add.mock.calls.length, 0);
}

/** The routes sent to the host. */
function listSentRoutes(): string[] {
    return flutterChannelDataSource.sendMock.mock.calls.map((call: unknown[]) => call[0] as string);
}

describe('ReadingAidService over a fixed-layout book', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        dictionaries.install();
        dictionaries.serveEveryHanAs(ZHUYIN_TABLE_PATH, 'ㄗˋ');
        jest.spyOn(ReadingAidTextMeasureDataSource.prototype, 'measureReadingWidth').mockImplementation(() => NaN);
    });

    afterEach(() => {
        dictionaries.restore();
        tearDownLayout();
        jest.restoreAllMocks();
    });

    it.each([
        ['zhuyin', 'taiwanZhuyin'],
        ['pinyin', 'hanyuPinyin'],
    ])('[S5] %s mode: no page of a spread is drawn on at load, on a page change, or after the mode changes, and no error goes to the host', async (_name, mode) => {
        const pages = [buildTextPage(1), buildTextPage(2)];
        const bridge = new FakeShownReaderRepository(true, pages);
        const service = await startAidAsync(bridge, mode);

        service.annotateActive(bridge.view as never, pages[0].doc);
        service.handlePageChanged();
        flutterChannelDataSource.receive('setReadingAid', {
            enabled: true, zhReadingMode: mode === 'taiwanZhuyin' ? 'hanyuPinyin' : 'taiwanZhuyin', language: 'auto', toneSandhi: true,
        });
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });

        expect(countDrawings(pages)).toBe(0);
        expect(listSentRoutes()).not.toContain('onReadingAidError');
    });

    it('[S5] switching it off and on again draws nothing either, and the layout of no page is changed', async () => {
        const pages = [buildTextPage(1)];
        const bridge = new FakeShownReaderRepository(true, pages);
        await startAidAsync(bridge, 'taiwanZhuyin');

        flutterChannelDataSource.receive('setReadingAid', { enabled: false, zhReadingMode: 'taiwanZhuyin', language: 'auto', toneSandhi: true });
        flutterChannelDataSource.receive('setReadingAid', { enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'auto', toneSandhi: true });
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });

        expect([countDrawings(pages), bridge.applyRootClass.mock.calls.length]).toEqual([0, 0]);
    });

    it('[B6] a spread with a page that is an SVG with no body draws nothing on either page, and sends no error', async () => {
        const pages = [buildSvgPage(1), buildTextPage(2)];
        const bridge = new FakeShownReaderRepository(true, pages);
        const service = await startAidAsync(bridge, 'taiwanZhuyin');

        service.annotateActive(bridge.view as never, pages[1].doc);
        service.handlePageChanged();
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });

        expect(countDrawings(pages)).toBe(0);
        expect(listSentRoutes()).not.toContain('onReadingAidError');
    });

    it.each([
        ['a fixed-layout', true, 0],
        ['a reflowed', false, 1],
    ])('[S5] a page of %s book that loads while the aid is on is given room for readings %i time(s)', async (_name, isFixedLayout, count) => {
        const pages = [buildTextPage(1)];
        const bridge = new FakeShownReaderRepository(isFixedLayout, pages);
        const service = await startAidAsync(bridge, 'taiwanZhuyin');
        bridge.applyRootClass.mockClear();

        service.applySpacingOnLoad(pages[0].doc);

        expect(bridge.applyRootClass.mock.calls.filter((call: unknown[]) => call[2] === true)).toHaveLength(count);
    });

    it('[S5] the zhuyin the mark would reach over is not drawn: the aid does not say it draws zhuyin', async () => {
        const bridge = new FakeShownReaderRepository(true, [buildTextPage(1)]);
        const service = await startAidAsync(bridge, 'taiwanZhuyin');

        expect(service.isDrawingZhuyinInDocument).toBe(false);
    });

    it('[S5] a reflowed book, as the control, is drawn on and says it draws zhuyin', async () => {
        const pages = [buildTextPage(0)];
        const bridge = new FakeShownReaderRepository(false, pages);
        const service = await startAidAsync(bridge, 'taiwanZhuyin');

        service.annotateActive(bridge.view as never, pages[0].doc);
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });

        expect([countDrawings(pages) > 0, service.isDrawingZhuyinInDocument]).toEqual([true, true]);
    });
});
