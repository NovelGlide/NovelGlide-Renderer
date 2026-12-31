import { buildLookupDocumentRepository, pressLookup, releaseLookup } from '../../../../support/LookupTaps';
/**
 * A tap whose dictionary cannot be loaded, through the real `LookupService`
 * and the real `ReadingAidService` it asks: the error is sent in
 * the load that failed, so it is already sent when `onWordTapped` goes out,
 * and a later tap sends no second one.
 */

jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

import { LookupHostRepositoryImpl } from '@src/features/lookup/data/repositories/LookupHostRepositoryImpl';
import kuromoji from '@sglkc/kuromoji';

import { BookTextBlockDataSource } from '@src/core/book-text/data/data_sources/BookTextBlockDataSource';
import { LookupEnglishWordFinder } from '@src/features/lookup/domain/services/lookup/LookupEnglishWordFinder';
import { LookupSentenceFinder } from '@src/features/lookup/domain/services/lookup/LookupSentenceFinder';
import { LookupService } from '@src/features/lookup/domain/services/LookupService';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeReadingDictionaries, ZHUYIN_FILE_PATH } from '../../../../support/FakeReadingDictionaries';
import { createPlainReadingAidService } from '../../../../support/PlainReadingAidService';
import { FakeLookupReaderRepository } from '../../../../support/FakeLookupReaderRepository';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { buildTextMarkColorRepository } from '../../../../support/TextMarkParts';

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const dictionaries = new FakeReadingDictionaries();

/** How many errors had been sent each time `onWordTapped` went out. */
const errorsAtWordTapped: number[] = [];

function countErrors(): number {
    return flutterChannelDataSource.sendMock.mock.calls.filter(([route]) => route === 'onReadingAidError').length;
}

/** A section document of [text], and a lookup over it that a tap on the first character starts. */
class TappableText {
    private readonly _doc = document.implementation.createHTMLDocument('test');

    private readonly _service: LookupService;

    constructor(text: string) {
        const textNode = this._doc.createTextNode(text);
        this._doc.body.appendChild(textNode);
        const createRange = this._doc.createRange.bind(this._doc);
        jest.spyOn(this._doc, 'createRange').mockImplementation((): Range => {
            const range = createRange();
            Object.assign(range, {
                getBoundingClientRect: (): DOMRect => new DOMRect(10, 20, 30, 15),
                getClientRects: (): DOMRect[] => [],
            });
            return range;
        });
        Object.assign(this._doc, {
            caretRangeFromPoint: (): Range => {
                const range = this._doc.createRange();
                range.setStart(textNode, 0);
                return range;
            },
        });
        const foliateReaderRepository = new FakeLookupReaderRepository([new FakeLoadedContent(this._doc, 0)]);
        this._service = new LookupService(
            new LookupHostRepositoryImpl(flutterChannelDataSource),
            foliateReaderRepository as never,
            createPlainReadingAidService(flutterChannelDataSource),
            buildLookupDocumentRepository(),
            new LookupEnglishWordFinder(),
            new LookupSentenceFinder(),
            buildTextMarkColorRepository(),
        );
    }

    /** Taps the first character and waits for the lookup to finish. */
    async tapAsync(): Promise<void> {
        const event = { clientX: 50, clientY: 50, target: this._doc.body };
        pressLookup(this._service, event);
        releaseLookup(this._service, this._doc, event);
        for (let tick = 0; tick < 5; tick += 1) {
            await new Promise<void>((r) => setTimeout(r, 0));
        }
    }
}

beforeEach(() => {
    jest.clearAllMocks();
    errorsAtWordTapped.length = 0;
    dictionaries.install();
    dictionaries.clearFiles();
    jest.mocked(kuromoji.builder).mockReset();
    jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    flutterChannelDataSource.sendMock.mockImplementation((route: string) => {
        if (route === 'onWordTapped') {
            errorsAtWordTapped.push(countErrors());
        }
    });
});

afterEach(() => {
    dictionaries.restore();
    jest.restoreAllMocks();
});

describe('LookupService: a tap whose dictionary fails to load', () => {
    it('the 教育部 table fails: one error is sent before onWordTapped, which names the tapped '
        + 'character alone; a second tap sends no second error, and the table is fetched once', async () => {
        dictionaries.serveWords();
        const text = new TappableText('漢字');

        await text.tapAsync();
        await text.tapAsync();

        expect(errorsAtWordTapped[0]).toBe(1);
        expect(flutterChannelDataSource.sendMock).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: '漢',
            lang: 'zh',
            readingPerChar: [],
        }));
        expect(countErrors()).toBe(1);
        expect(dictionaries.fetchedPaths).toEqual([ZHUYIN_FILE_PATH]);
    });

    it('the kuromoji build fails for a kana: one error is sent before onWordTapped, which names '
        + 'the tapped character alone; a second tap sends no second error, and the tokenizer build is called once', async () => {
        dictionaries.failKuromoji();
        const text = new TappableText('あい');

        await text.tapAsync();
        const errorsAfterFirstTap = countErrors();
        await text.tapAsync();

        expect(errorsAfterFirstTap).toBe(1);
        expect(errorsAtWordTapped[0]).toBe(1);
        expect(flutterChannelDataSource.sendMock).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: 'あ',
            lang: 'ja',
        }));
        expect(countErrors()).toBe(1);
        expect(kuromoji.builder).toHaveBeenCalledTimes(1);
    });
});
