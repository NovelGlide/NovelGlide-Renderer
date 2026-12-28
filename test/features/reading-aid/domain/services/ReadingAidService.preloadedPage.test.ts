/**
 * The readings of a page near the one in view, drawn on its own view so the
 * page can be photographed with them: the caller must know when they are
 * drawn, and a view laid out again since keeps the room its first column needs.
 */

jest.mock('@sglkc/kuromoji', () => ({ builder: jest.fn() }));

jest.mock('@foliate/overlayer.js', () => ({ Overlayer: jest.fn() }));

import { ReadingAidAboveDrawDataSource } from '@src/features/reading-aid/data/data_sources/ReadingAidAboveDrawDataSource';
import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeStyle, layOut, tearDownLayout } from '../../../../support/FakeLayout';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { FakeReadingDictionaries, ZHUYIN_TABLE_PATH } from '../../../../support/FakeReadingDictionaries';
import { buildReadingAidService } from '../../../../support/ReadingAidParts';
import { SpyOverlayer } from '../../../../support/SpyOverlayer';

/** foliate's renderer, on [page], of a view that shows [_content]. */
class FakeRenderer {
    page = 1;

    constructor(private readonly _content: FakeLoadedContent) {}

    getContents(): FakeLoadedContent[] {
        return [this._content];
    }
}

/** The view of a Chinese book that shows [doc]. */
class FakeView {
    readonly book = { metadata: { language: 'zh' } };

    readonly overlayer = new SpyOverlayer();

    readonly renderer: FakeRenderer;

    constructor(readonly doc: Document) {
        this.renderer = new FakeRenderer(new FakeLoadedContent(doc, 0, this.overlayer));
    }
}

/** The bridge the aid reads: no document of the view in view, every node on its page. */
class FakeReader {
    readonly getAllLoadedContents = jest.fn().mockReturnValue([]);

    readonly applyRootClass = jest.fn();

    readonly startLayoutSettleTimer = jest.fn();

    readonly isFixedLayoutDocument = jest.fn().mockReturnValue(false);

    readonly isNodeOnCurrentPage = jest.fn().mockReturnValue(true);

    constructor(readonly view: FakeView) {}
}

describe('ReadingAidService — a page near the one in view', () => {
    const dictionaries = new FakeReadingDictionaries();
    const channel = new FakeFlutterChannelDataSource();
    let preloadedPage: FakeView;
    let service: ReadingAidService;

    function buildAid(writingMode: string): void {
        const shown = new FakeView(document.implementation.createHTMLDocument(''));
        preloadedPage = new FakeView(layOut('<p>看字</p>', { book: new FakeStyle({ writingMode }) }).doc);
        preloadedPage.doc.body.className = 'book';
        service = buildReadingAidService(new FakeReader(shown) as never, channel as never);
    }

    function turnAidOn(): void {
        channel.receive('setReadingAid', { enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'auto', toneSandhi: true });
    }

    function readEdgeReserve(): string {
        return preloadedPage.doc.documentElement.style.getPropertyValue('padding-block-start');
    }

    beforeEach(() => {
        jest.spyOn(ReadingAidAboveDrawDataSource.prototype, 'measureReadingWidth').mockReturnValue(NaN);
        dictionaries.install();
        dictionaries.serveEveryHanAs(ZHUYIN_TABLE_PATH, 'ㄗˋ');
    });

    afterEach(() => {
        tearDownLayout();
        dictionaries.restore();
        jest.restoreAllMocks();
    });

    it('its readings are all drawn once the call settles, the dictionary loaded on the way', async () => {
        buildAid('horizontal-tb');
        turnAidOn();

        await service.annotatePreloadedPageAsync(preloadedPage as never);

        expect(preloadedPage.overlayer.add).toHaveBeenCalled();
    });

    it('the same page again, asked for while its readings are being drawn, waits for them too and draws none anew', async () => {
        buildAid('horizontal-tb');
        turnAidOn();
        const first = service.annotatePreloadedPageAsync(preloadedPage as never);

        await service.annotatePreloadedPageAsync(preloadedPage as never);

        const drawn = preloadedPage.overlayer.add.mock.calls.length;
        expect(drawn).toBeGreaterThan(0);
        await first;
        expect(preloadedPage.overlayer.add).toHaveBeenCalledTimes(drawn);
    });

    it('with the aid off nothing is drawn, and the call settles', async () => {
        buildAid('horizontal-tb');

        await service.annotatePreloadedPageAsync(preloadedPage as never);

        expect(preloadedPage.overlayer.add).not.toHaveBeenCalled();
    });

    it('once a re-layout settles its readings are drawn afresh when asked for, and those of the page in view stay', async () => {
        preloadedPage = new FakeView(layOut('<p>看字</p>').doc);
        const shown = new FakeView(layOut('<p>好</p>').doc);
        const reader = new FakeReader(shown);
        reader.getAllLoadedContents.mockReturnValue([shown, preloadedPage].flatMap((view) => view.renderer.getContents()));
        service = buildReadingAidService(reader as never, channel as never);
        turnAidOn();
        await service.annotatePreloadedPageAsync(preloadedPage as never);
        const drawnShown = shown.overlayer.add.mock.calls.length;
        expect(drawnShown).toBeGreaterThan(0);
        preloadedPage.overlayer.add.mockClear();

        service.handleLayoutSettled();
        service.redrawActivePage();
        await service.annotatePreloadedPageAsync(preloadedPage as never);

        expect(preloadedPage.overlayer.add).toHaveBeenCalled();
        expect(shown.overlayer.add).toHaveBeenCalledTimes(drawnShown);
    });

    it.each([
        { writingMode: 'vertical-rl', reserve: '0.6em', reservesAtRedraw: ['0.6em'] },
        { writingMode: 'horizontal-tb', reserve: '', reservesAtRedraw: [] },
    ])('foliate laying the section out again takes the room for the first column; the same page drawn again gives it back, then moves the drawings with the text ($writingMode)', async ({ writingMode, reserve, reservesAtRedraw }) => {
        buildAid(writingMode);
        turnAidOn();
        await service.annotatePreloadedPageAsync(preloadedPage as never);
        expect(readEdgeReserve()).toBe(reserve);
        const drawn = preloadedPage.overlayer.add.mock.calls.length;
        preloadedPage.doc.documentElement.style.removeProperty('padding-block-start');
        const reserves: string[] = [];
        preloadedPage.overlayer.redraw.mockImplementation(() => reserves.push(readEdgeReserve()));

        await service.annotatePreloadedPageAsync(preloadedPage as never);

        expect(readEdgeReserve()).toBe(reserve);
        expect(reserves).toEqual(reservesAtRedraw);
        expect(preloadedPage.overlayer.add).toHaveBeenCalledTimes(drawn);
    });
});
