import { TextMarkReadingAidAreasEntity } from '@src/features/text-mark/domain/entities/TextMarkReadingAidAreasEntity';
import { ReadingAidDocumentRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDocumentRepositoryImpl';
import { ReadingAidDrawingRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDrawingRepositoryImpl';
import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

import { ReadingAidHostRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import { Overlayer } from '@foliate/overlayer.js';

import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { TextMarkNegativeDrawDataSource } from '@src/features/text-mark/data/data_sources/TextMarkNegativeDrawDataSource';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { FakeReadingDictionaries, ZHUYIN_TABLE_PATH } from '../../../../support/FakeReadingDictionaries';
import { buildTextNode, layOut, tearDownLayout, FakeLayoutOptions } from '../../../../support/FakeLayout';
import { NEGATIVE_MARK_OUTSET_PX as OUTSET, readNegativeShapes } from '../../../../support/NegativeDrawing';

/**
 * The read-aloud mark's reach over zhuyin, on a fixed-layout page and on a
 * reflowed one. The reading aid draws nothing on a fixed-layout page, so the
 * mark covers the sentence's characters and nothing beside them; on a reflowed
 * page with zhuyin on, it reaches over the column the aid draws in the letter
 * spacing. The aid is real, over a bridge that says which kind of book it is.
 *
 * Techniques: decision table (layout x zhuyin on), state transition (aid
 * switched on after the page was laid out).
 */

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const dictionaries = new FakeReadingDictionaries();

const CHARACTER_PX = 10;

const SENTENCE = '甲乙丙丁';

/** The book of the view: Chinese. */
class FakeChineseBook {
    readonly metadata = { language: 'zh' };
}

/** What the aid reads of the reader: the book, whether it is fixed-layout, and the stubs of what reserves room. */
class FakeKindOfBookReaderRepository {
    readonly view: { book: FakeChineseBook; renderer: { getContents: () => FakeLoadedContent[] } };

    readonly applyRootClass = jest.fn();

    readonly startLayoutSettleTimer = jest.fn();

    readonly getAllLoadedContents = jest.fn().mockReturnValue([]);

    constructor(readonly isFixedLayout: boolean) {
        this.view = { book: new FakeChineseBook(), renderer: { getContents: () => [] } };
    }
}

/** The right edge of the one box the mark over the whole sentence is drawn with, with the aid in zhuyin mode on a book of the given kind. */
function readRightEdgeOfMark(isFixedLayout: boolean): number {
    const service = new ReadingAidService({
        readingAidDocumentRepository: new ReadingAidDocumentRepositoryImpl(), readingAidHostRepository: new ReadingAidHostRepositoryImpl({ flutterChannelDataSource }), readingAidDrawingRepository: new ReadingAidDrawingRepositoryImpl(), bookTextDocumentRepository: new BookTextDocumentRepositoryImpl(), readingAidDictionaryRepository: new ReadingAidDictionaryRepositoryImpl(), foliateReaderRepository: new FakeKindOfBookReaderRepository(isFixedLayout) as never,
    });
    flutterChannelDataSource.receive('setReadingAid', {
        enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'zh', toneSandhi: true,
    });
    // A fixed-layout page cannot open letter spacing for the zhuyin, so the page has none.
    const section = layOut(`<p>${SENTENCE}</p>`, {}, FakeLayoutOptions.buildFlowingText());
    const node = buildTextNode(section.doc, SENTENCE);
    const range = section.doc.createRange();
    range.setStart(node, 0);
    range.setEnd(node, SENTENCE.length);
    const readingAidAreas = new TextMarkReadingAidAreasEntity(
        () => service.isDrawingZhuyinInDocument,
        (doc) => service.findAboveReadingBoxes(doc),
        (glyphBox, baseFontSize, letterSpacing) => service
            .findZhuyinColumnBox(glyphBox, baseFontSize, letterSpacing),
    );
    const negativeDrawer = new TextMarkNegativeDrawDataSource(range, readingAidAreas);
    const overlayer = new Overlayer();
    const start = range.cloneRange();
    start.collapse(true);
    overlayer.add('ng-read-aloud:0', start, () => negativeDrawer.draw());
    return readNegativeShapes(overlayer.element.lastElementChild!)[0].right;
}

describe('the read-aloud mark and the zhuyin of the reading aid', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        dictionaries.install();
        dictionaries.serveEveryHanAs(ZHUYIN_TABLE_PATH, 'ㄗˋ');
    });

    afterEach(() => {
        dictionaries.restore();
        tearDownLayout();
    });

    it('[S15] a fixed-layout page with zhuyin on: the mark covers the sentence\'s characters only, its right edge not reaching the column after the last one', () => {
        expect(readRightEdgeOfMark(true)).toBeCloseTo(SENTENCE.length * CHARACTER_PX + OUTSET, 1);
    });

    it('[S15] a page of a reflowed book laid out with no letter spacing, zhuyin on, as the control: the mark reaches over the zhuyin column after the last character', () => {
        expect(readRightEdgeOfMark(false)).toBeGreaterThan(SENTENCE.length * CHARACTER_PX + OUTSET);
    });
});
