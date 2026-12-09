import { ReadingAidDocumentRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDocumentRepositoryImpl';
import { TextMarkDrawingRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkDrawingRepositoryImpl';
import { ReadingAidDrawingRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDrawingRepositoryImpl';
import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
import { ReadingAidHostRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import { TextMarkHostRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkHostRepositoryImpl';
import * as CFI from '@foliate/epubcfi.js';

import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { TextMarkService } from '@src/features/text-mark/domain/services/TextMarkService';
import { buildReadAloudService, buildReadAloudServiceMarking } from '../../../../support/ReadAloudServiceBuilder';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { FakeOverlayer } from '../../../../support/FakeOverlayer';
import { FakeResolvedCfi } from '../../../../support/FakeLaidOutSectionReaderRepository';
import { buildFoliateCfiAt, buildSectionCfi } from '../../../../support/FoliateCfi';
import { layOut, tearDownLayout, FakeLayoutOptions } from '../../../../support/FakeLayout';
import { UNLINKED_BOOK } from '../../../../support/LinkedBookFake';

/**
 * `ReadAloudService` over a fixed-layout spread: the sentence is looked for
 * in the document of its own section among the pages on screen, not in the
 * first of them, and the section in view is the one foliate's `index` names.
 *
 * The reader is a stand-in whose view in viewport holds two documents, the
 * pair of a spread: section 2 on the left, section 3 on the right. Its
 * `findActiveDocument` answers the document of a section on screen, and its
 * `findShownSectionIndex` the section the reader stands at.
 *
 * Techniques: equivalence partitioning (the left page, the right page, a page
 * of another spread), error guessing (the first document is not the section
 * shown).
 */

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const mockSend = flutterChannelDataSource.sendMock;
const mockRegister = flutterChannelDataSource.registerMock;

const LEFT_SECTION = 2;
const RIGHT_SECTION = 3;
const ANSWER_ROUNDS_LIMIT = 10_000;
const READ_ALOUD_LAYER_NAME = 'ng-read-aloud';
const SENTENCE_TEXT = '甲乙丙丁。';

/** What a spine section of the stand-in book is: its file name. */
class FakeSpineSection {
    constructor(readonly id: string) {}
}

/** The reader the service is built over. */
class FakeSpreadReaderRepository {
    readonly isFixedLayout = true;

    readonly findPageIndexOfRect = jest.fn(() => 0);

    readonly followVoiceAsync = jest.fn().mockResolvedValue(undefined);

    readonly stopFollowingVoice = jest.fn();

    readonly followVoiceSection = jest.fn();

    readonly releaseVoiceSections = jest.fn();

    readonly isViewSettled = false;

    readonly view = {
        book: Object.assign(Object.create(UNLINKED_BOOK), {
            sections: [0, 1, 2, 3].map((index) => new FakeSpineSection(`OEBPS/p${index}.xhtml`)),
        }),
        renderer: { getContents: () => this.contents },
        getCFI: (index: number, range: Range) => CFI.joinIndir(buildSectionCfi(index), CFI.fromRange(range)),
        resolveCFI: (cfi: string) => new FakeResolvedCfi(cfi),
    };

    constructor(readonly contents: FakeLoadedContent<FakeOverlayer>[], private readonly _shownSection: number) {}

    findActiveDocument(index: number): Document | null {
        return this.contents.find((content) => content.index === index)?.doc ?? null;
    }

    findShownSectionIndex(): number {
        return this._shownSection;
    }

    getAllLoadedContents(): FakeLoadedContent<FakeOverlayer>[] {
        return this.contents;
    }
}

/** A page of section [index] with a sentence, laid out, and an overlayer to be drawn on. */
function buildPage(index: number): FakeLoadedContent<FakeOverlayer> {
    return new FakeLoadedContent(
        layOut(`<p id="a">${SENTENCE_TEXT}</p>`, {}, FakeLayoutOptions.buildDefault()).doc, index, new FakeOverlayer(),
    );
}

function findHandler(route: string): (data: unknown) => void {
    return mockRegister.mock.calls.find((call: unknown[]) => call[0] === route)![1] as (data: unknown) => void;
}

/** The marks the read-aloud layer drew on [content]. */
function listMarksOn(content: FakeLoadedContent<FakeOverlayer>): string[] {
    return content.overlayer!.marks.filter((mark) => mark.key.startsWith(`${READ_ALOUD_LAYER_NAME}:`)).map((mark) => mark.key);
}

/** Waits until a `readAloudPageTurns` message is sent, and gives the first. */
async function waitForPageTurnsAsync(): Promise<{ length: number; turns: unknown[] }> {
    const collect = (): unknown[][] => mockSend.mock.calls.filter((call: unknown[]) => call[0] === 'readAloudPageTurns');
    for (let round = 0; collect().length === 0 && round < ANSWER_ROUNDS_LIMIT; round++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
    return JSON.parse(JSON.stringify(collect()[0][1]));
}

describe('ReadAloudService over a fixed-layout spread', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        tearDownLayout();
        jest.restoreAllMocks();
    });

    /** The service, with the real mark service, over a spread of both pages, the reader standing at [shown]. */
    function buildServiceOverSpread(shown: number): [FakeSpreadReaderRepository, FakeLoadedContent<FakeOverlayer>, FakeLoadedContent<FakeOverlayer>] {
        const left = buildPage(LEFT_SECTION);
        const right = buildPage(RIGHT_SECTION);
        const foliateReaderRepository = new FakeSpreadReaderRepository([left, right], shown);
        const readingAidService = new ReadingAidService({ readingAidDocumentRepository: new ReadingAidDocumentRepositoryImpl(), readingAidHostRepository: new ReadingAidHostRepositoryImpl({ flutterChannelDataSource }), readingAidDrawingRepository: new ReadingAidDrawingRepositoryImpl(), bookTextDocumentRepository: new BookTextDocumentRepositoryImpl(), readingAidDictionaryRepository: new ReadingAidDictionaryRepositoryImpl(), foliateReaderRepository: foliateReaderRepository as never });
        const textMarkService = new TextMarkService({ textMarkHostRepository: new TextMarkHostRepositoryImpl({ flutterChannelDataSource }), foliateReaderRepository: foliateReaderRepository as never, readingAidService, textMarkDrawingRepository: new TextMarkDrawingRepositoryImpl() });
        buildReadAloudServiceMarking(flutterChannelDataSource, foliateReaderRepository as never, textMarkService, new BookTextDocumentRepositoryImpl());
        return [foliateReaderRepository, left, right];
    }

    it.each([
        ['[S2] the right page', RIGHT_SECTION, 1],
        ['[S2] the left page', LEFT_SECTION, 0],
    ])('%s: the sentence is marked on its own page only, measured there, and the page is not turned', async (_name, section, markedIndex) => {
        const [foliateReaderRepository, ...pages] = buildServiceOverSpread(LEFT_SECTION);
        const node = pages[markedIndex].doc.getElementById('a')!.firstChild!;

        findHandler('readAloudHighlight')({
            startCfi: buildFoliateCfiAt(buildSectionCfi(section), node, 0),
            endCfi: buildFoliateCfiAt(buildSectionCfi(section), node, SENTENCE_TEXT.length),
        });
        const answer = await waitForPageTurnsAsync();

        expect(pages.map((page) => listMarksOn(page).length > 0)).toEqual(markedIndex === 1 ? [false, true] : [true, false]);
        expect(answer).toMatchObject({ length: SENTENCE_TEXT.length, turns: [] });
        expect(foliateReaderRepository.followVoiceAsync.mock.calls.every(([move]) => move.target.index === section)).toBe(true);
    });

    it('[S13] the section in view is the one the reader says it stands at, not the first document it holds', () => {
        const left = buildPage(LEFT_SECTION);
        const right = buildPage(RIGHT_SECTION);
        const foliateReaderRepository = new FakeSpreadReaderRepository([right, left], LEFT_SECTION);

        buildReadAloudService(flutterChannelDataSource, foliateReaderRepository as never).reportCurrentSection();

        expect(mockSend).toHaveBeenCalledWith('narrationCurrentSection', { sectionHref: 'OEBPS/p2.xhtml' });
    });
});
