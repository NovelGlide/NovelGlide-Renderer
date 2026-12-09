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

import { ReadingAidDrawMeasurer } from '@src/reading-aid/runners/ReadingAidDrawMeasurer';
import { ReadingAidService } from '@src/reading-aid/ReadingAidService';
import { FakeFlutterChannel } from '../support/FakeFlutterChannel';
import { FakeLoadedContent } from '../support/FakeLoadedContent';
import { FakeReadingDictionaries, ZHUYIN_TABLE_PATH } from '../support/FakeReadingDictionaries';
import { layOut, tearDownLayout } from '../support/FakeLayout';
import { SpyOverlayer } from '../support/SpyOverlayer';

const flutterChannel = new FakeFlutterChannel();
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
class FakeShownBridge {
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
async function startAidAsync(bridge: FakeShownBridge, mode: string): Promise<ReadingAidService> {
    const service = new ReadingAidService({ flutterChannel, foliateBridge: bridge as never });
    flutterChannel.receive('setReadingAid', { enabled: true, zhReadingMode: mode, language: 'auto', toneSandhi: true });
    await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    return service;
}

/** How many drawings were added to all of [pages]' overlayers. */
function countDrawings(pages: FakeLoadedContent<SpyOverlayer>[]): number {
    return pages.reduce((sum, page) => sum + page.overlayer!.add.mock.calls.length, 0);
}

/** The routes sent to the host. */
function listSentRoutes(): string[] {
    return flutterChannel.sendMock.mock.calls.map((call: unknown[]) => call[0] as string);
}

describe('ReadingAidService over a fixed-layout book', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        dictionaries.install();
        dictionaries.serveEveryHanAs(ZHUYIN_TABLE_PATH, 'ㄗˋ');
        jest.spyOn(ReadingAidDrawMeasurer.prototype, 'measureReadingWidth').mockImplementation(() => NaN);
    });

    afterEach(() => {
        dictionaries.restore();
        tearDownLayout();
        jest.restoreAllMocks();
    });

    it.skip.each([
        ['zhuyin', 'taiwanZhuyin'],
        ['pinyin', 'hanyuPinyin'],
    ])('[S5] %s mode: no page of a spread is drawn on at load, on a page change, or after the mode changes, and no error goes to the host (not implemented yet)', async (_name, mode) => {
        const pages = [buildTextPage(1), buildTextPage(2)];
        const bridge = new FakeShownBridge(true, pages);
        const service = await startAidAsync(bridge, mode);

        service.annotateActive(bridge.view as never, pages[0].doc);
        service.handlePageChanged();
        flutterChannel.receive('setReadingAid', {
            enabled: true, zhReadingMode: mode === 'taiwanZhuyin' ? 'hanyuPinyin' : 'taiwanZhuyin', language: 'auto', toneSandhi: true,
        });
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });

        expect(countDrawings(pages)).toBe(0);
        expect(listSentRoutes()).not.toContain('onReadingAidError');
    });

    it.skip('[S5] switching it off and on again draws nothing either, and the layout of no page is changed (not implemented yet)', async () => {
        const pages = [buildTextPage(1)];
        const bridge = new FakeShownBridge(true, pages);
        await startAidAsync(bridge, 'taiwanZhuyin');

        flutterChannel.receive('setReadingAid', { enabled: false, zhReadingMode: 'taiwanZhuyin', language: 'auto', toneSandhi: true });
        flutterChannel.receive('setReadingAid', { enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'auto', toneSandhi: true });
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });

        expect([countDrawings(pages), bridge.applyRootClass.mock.calls.length]).toEqual([0, 0]);
    });

    it.skip('[B6] a spread with a page that is an SVG with no body draws nothing on either page, and sends no error (not implemented yet)', async () => {
        const pages = [buildSvgPage(1), buildTextPage(2)];
        const bridge = new FakeShownBridge(true, pages);
        const service = await startAidAsync(bridge, 'taiwanZhuyin');

        service.annotateActive(bridge.view as never, pages[1].doc);
        service.handlePageChanged();
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });

        expect(countDrawings(pages)).toBe(0);
        expect(listSentRoutes()).not.toContain('onReadingAidError');
    });

    it.skip('[S5] the zhuyin the mark would reach over is not drawn: the aid does not say it draws zhuyin (not implemented yet)', async () => {
        const bridge = new FakeShownBridge(true, [buildTextPage(1)]);
        const service = await startAidAsync(bridge, 'taiwanZhuyin');

        expect(service.isDrawingZhuyinInDocument).toBe(false);
    });

    it.skip('[S5] a reflowed book, as the control, is drawn on and says it draws zhuyin (not implemented yet)', async () => {
        const pages = [buildTextPage(0)];
        const bridge = new FakeShownBridge(false, pages);
        const service = await startAidAsync(bridge, 'taiwanZhuyin');

        service.annotateActive(bridge.view as never, pages[0].doc);
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });

        expect([countDrawings(pages) > 0, service.isDrawingZhuyinInDocument]).toEqual([true, true]);
    });
});
