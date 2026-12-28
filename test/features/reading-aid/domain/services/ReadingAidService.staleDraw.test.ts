/**
 * `ReadingAidService` drops a draw that waited for a dictionary when the page
 * it was for is gone: readings drawn then would stand on text laid out
 * without their room, and nothing would take them off.
 */

jest.mock('@sglkc/kuromoji', () => ({ builder: jest.fn() }));

jest.mock('@foliate/overlayer.js', () => ({ Overlayer: jest.fn() }));

import { ReadingAidAboveDrawDataSource } from '@src/features/reading-aid/data/data_sources/ReadingAidAboveDrawDataSource';
import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeStyle, layOut, tearDownLayout } from '../../../../support/FakeLayout';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { FakeReadingDictionaries, PINYIN_TABLE_PATH } from '../../../../support/FakeReadingDictionaries';
import { buildReadingAidService } from '../../../../support/ReadingAidParts';
import { SpyOverlayer } from '../../../../support/SpyOverlayer';

async function settleAsync(): Promise<void> {
    await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
}

describe('ReadingAidService — a draw that waited for its dictionary', () => {
    const dictionaries = new FakeReadingDictionaries();
    let channel: FakeFlutterChannelDataSource;
    let service: ReadingAidService;
    let onReadingsAdded: jest.Mock;
    /** The keys of the readings on the page now. */
    let drawnKeys: string[];
    let renderer: { page: number; getContents: () => FakeLoadedContent[] };
    let nodeOnPage: Record<number, Node>;

    function setAid(isEnabled: boolean): void {
        channel.receive('setReadingAid', {
            enabled: isEnabled, zhReadingMode: 'hanyuPinyin', language: 'chinese', toneSandhi: true,
        });
    }

    beforeEach(() => {
        jest.spyOn(ReadingAidAboveDrawDataSource.prototype, 'measureReadingWidth').mockReturnValue(NaN);
        dictionaries.install();
        dictionaries.serveEveryHanAs(PINYIN_TABLE_PATH, 'zi4');
        const { doc } = layOut('<p>看字書</p><p>好</p>', { book: new FakeStyle({ writingMode: 'vertical-rl' }) });
        doc.body.className = 'book';
        const [first, second] = Array.from(doc.querySelectorAll('p'), (p) => p.firstChild!);
        nodeOnPage = { 1: first, 2: second };
        drawnKeys = [];
        const overlayer = new SpyOverlayer();
        overlayer.add.mockImplementation((key: string) => {
            drawnKeys = [...drawnKeys.filter((each) => each !== key), key];
        });
        overlayer.remove.mockImplementation((key: string) => {
            drawnKeys = drawnKeys.filter((each) => each !== key);
        });
        const content = new FakeLoadedContent(doc, 0, overlayer);
        renderer = { page: 1, getContents: () => [content] };
        channel = new FakeFlutterChannelDataSource();
        service = buildReadingAidService({
            view: { book: { metadata: { language: 'zh' } }, renderer },
            getAllLoadedContents: () => [content],
            applyRootClass: jest.fn(),
            startLayoutSettleTimer: jest.fn(),
            isFixedLayoutDocument: () => false,
            isNodeOnCurrentPage: (node: Node) => node === nodeOnPage[renderer.page],
        } as never, channel as never);
        onReadingsAdded = jest.fn();
        service.addReadingsAddedListener(onReadingsAdded);
    });

    afterEach(() => {
        tearDownLayout();
        dictionaries.restore();
        jest.restoreAllMocks();
    });

    it('nothing changed meanwhile: the page is drawn', async () => {
        setAid(true);
        await settleAsync();

        expect(drawnKeys).toHaveLength(3);
        expect(onReadingsAdded).toHaveBeenCalledTimes(1);
    });

    it('the aid turned off meanwhile: nothing is drawn', async () => {
        setAid(true);
        setAid(false);
        await settleAsync();

        expect(drawnKeys).toEqual([]);
        expect(onReadingsAdded).not.toHaveBeenCalled();
    });

    it('the aid turned off and on again meanwhile: the page is drawn once', async () => {
        setAid(true);
        setAid(false);
        setAid(true);
        await settleAsync();

        expect(drawnKeys).toHaveLength(3);
        expect(onReadingsAdded).toHaveBeenCalledTimes(1);
    });

    it('the page turned meanwhile: only the new page is drawn, and turning the aid off clears it', async () => {
        setAid(true);
        renderer.page = 2;
        service.redrawActivePage();
        await settleAsync();
        expect(drawnKeys).toHaveLength(1);

        setAid(false);
        await settleAsync();

        expect(drawnKeys).toEqual([]);
    });

    it('a settle finds other text meanwhile: only that is drawn, and turning the aid off clears it', async () => {
        setAid(true);
        [nodeOnPage[1]] = [nodeOnPage[2]];
        service.handleLayoutSettled();
        await settleAsync();
        expect(drawnKeys).toHaveLength(1);

        setAid(false);
        await settleAsync();

        expect(drawnKeys).toEqual([]);
    });

    it('the text laid out again meanwhile: drawn only once the layout settles', async () => {
        setAid(true);
        service.handleBaseStyleChanging();
        await settleAsync();
        expect(drawnKeys).toEqual([]);

        service.handleLayoutSettled();
        await settleAsync();

        expect(drawnKeys).toHaveLength(3);
    });
});
