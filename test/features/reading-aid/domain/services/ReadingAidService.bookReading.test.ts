/**
 * `ReadingAidService` leaves the text a book gives its own reading (`ruby`) to
 * that reading, and draws over the rest, horizontal and vertical alike.
 */

jest.mock('@sglkc/kuromoji', () => ({ builder: jest.fn() }));

jest.mock('@foliate/overlayer.js', () => ({ Overlayer: jest.fn() }));

import { ReadingAidAboveDrawDataSource } from '@src/features/reading-aid/data/data_sources/ReadingAidAboveDrawDataSource';
import { ReadingAidKuromojiTokenEntity } from '@src/features/reading-aid/domain/entities/ReadingAidKuromojiTokenEntity';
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

describe('ReadingAidService — text the book gives a reading of its own', () => {
    const dictionaries = new FakeReadingDictionaries();

    beforeEach(() => {
        jest.spyOn(ReadingAidAboveDrawDataSource.prototype, 'measureReadingWidth').mockReturnValue(NaN);
        dictionaries.install();
        dictionaries.serveKuromoji((text) => [new ReadingAidKuromojiTokenEntity(text, text, 'カナ')]);
        dictionaries.serveEveryHanAs(PINYIN_TABLE_PATH, 'zi4');
        dictionaries.serveEveryHanAs(ZHUYIN_TABLE_PATH, 'ㄗˋ');
    });

    afterEach(() => {
        tearDownLayout();
        dictionaries.restore();
        jest.restoreAllMocks();
    });

    it.each([
        { writingMode: 'vertical-rl', language: 'japanese', zhReadingMode: 'hanyuPinyin' },
        { writingMode: 'horizontal-tb', language: 'japanese', zhReadingMode: 'hanyuPinyin' },
        { writingMode: 'vertical-rl', language: 'chinese', zhReadingMode: 'hanyuPinyin' },
        { writingMode: 'horizontal-tb', language: 'chinese', zhReadingMode: 'hanyuPinyin' },
        { writingMode: 'vertical-rl', language: 'chinese', zhReadingMode: 'taiwanZhuyin' },
        { writingMode: 'horizontal-tb', language: 'chinese', zhReadingMode: 'taiwanZhuyin' },
    ])('$writingMode, $language, $zhReadingMode: drawn only over the text with none', async (
        { writingMode, language, zhReadingMode },
    ) => {
        const { doc } = layOut(
            '<p>前<ruby>漢字<rt>母星</rt></ruby>後<ruby>空<rt></rt></ruby></p>',
            { book: new FakeStyle({ writingMode }) },
        );
        doc.body.className = 'book';
        const overlayer = new SpyOverlayer();
        const content = new FakeLoadedContent(doc, 0, overlayer);
        const channel = new FakeFlutterChannelDataSource();
        const service: ReadingAidService = buildReadingAidService({
            view: {
                book: { metadata: { language: 'zh' } },
                renderer: { page: 1, getContents: () => [content] },
            },
            getAllLoadedContents: () => [content],
            applyRootClass: jest.fn(),
            startLayoutSettleTimer: jest.fn(),
            isFixedLayoutDocument: () => false,
            isNodeOnCurrentPage: () => true,
        } as never, channel as never);

        channel.receive('setReadingAid', {
            enabled: true, zhReadingMode, language, toneSandhi: true,
        });
        await settleAsync();

        expect(service.isDrawingZhuyinInDocument).toBe(zhReadingMode === 'taiwanZhuyin');
        expect(overlayer.add.mock.calls.map(([, range]) => String(range))).toEqual(['前', '後', '空']);
    });
});
