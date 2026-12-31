import { FakeCfiReaderRepository } from '../../../../support/FakeCfiReaderRepository';
import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { buildBookTextDocumentRepository } from '../../../../support/CoreParts';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { buildReadAloudService, buildReadAloudServiceReading } from '../../../../support/ReadAloudServiceBuilder';
import { buildSectionCfi } from '../../../../support/FoliateCfi';
import { FakeEmptyBook } from '../../../../support/FakeFoliateViewElement';
import { FakeBookSection } from '../../../../support/FakeBookSection';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';

/**
 * `ReadAloudService` (`src/features/read-aloud/domain/services/ReadAloudService.ts`): the one
 * class of `read-aloud/` that Flutter's routes reach and that sends to
 * Flutter. It takes the 10 read-aloud routes and sends the 6 read-aloud
 * messages; the repositories it is handed (`ReadAloudTextRepositoryImpl`,
 * `ReadAloudHighlightRepositoryImpl`, `ReadAloudBookRepositoryImpl`) only
 * hand it what to send. What each route
 * answers is pinned by the `ReadAloudService.*.test.ts` files beside this one.
 */

const SECTION_HREF = 'OEBPS/ch0.xhtml';

/** The 10 routes Flutter sends to read-aloud. */
const READ_ALOUD_ROUTES: readonly string[] = [
    'narrationFollowCfi',
    'pageTurnEnded',
    'pageTurnStarted',
    'readAloudClearHighlight',
    'readAloudElementRanges',
    'readAloudHighlight',
    'readAloudOffsetInRange',
    'readAloudSentenceBefore',
    'readAloudSentences',
    'readAloudSpine',
];

/** The 6 messages read-aloud sends to Flutter. */
const READ_ALOUD_MESSAGES: readonly string[] = [
    'narrationCurrentSection',
    'narrationToc',
    'pageMarksRepainted',
    'readAloudPageTurns',
    'readAloudSentencesFailed',
    'readAloudSpine',
];

/** foliate's renderer, which holds the one document of the book. */
class FakeRenderer {
    constructor(private readonly _content: FakeLoadedContent) {}

    getContents(): FakeLoadedContent[] {
        return [this._content];
    }
}

/** foliate's view, which turns a position into a CFI and back. */
class FakeView {
    readonly getCFI = jest.fn((index: number) => buildSectionCfi(index));

    readonly getProgressOf = jest.fn(() => ({ tocItem: null }));

    readonly resolveCFI = jest.fn(() => ({
        index: 0,
        anchor: (doc: Document): Range => {
            const range = doc.createRange();
            range.setStart(doc.body.firstChild!.firstChild!, 0);
            range.collapse(true);
            return range;
        },
    }));

    constructor(readonly book: FakeEmptyBook, readonly renderer: FakeRenderer) {}
}

/**
 * The part of the reader the read-aloud routes reach: a book of one section
 * with a table of contents of no entry, shown in the one document the view holds.
 */
class FakeSectionReaderRepository extends FakeCfiReaderRepository {
    readonly doc = document.implementation.createHTMLDocument('section');

    readonly view: unknown;

    readonly readLaidOutSectionAsync = jest.fn(
        (_index: number, read: (doc: Document) => Promise<unknown>) => read(this.doc),
    );

    readonly followVoiceAsync = jest.fn().mockResolvedValue(undefined);

    readonly stopFollowingVoice = jest.fn();

    readonly followVoiceSection = jest.fn();

    readonly releaseVoiceSections = jest.fn();

    readonly isViewSettled = false;

    findShownSectionIndex(): number {
        return 0;
    }

    findActiveDocument(index: number): Document | null {
        return index === 0 ? this.doc : null;
    }

    constructor() {
        super();
        this.doc.body.innerHTML = '<p>甲乙丙。</p>';
        this.view = new FakeView(
            new FakeEmptyBook([new FakeBookSection(SECTION_HREF)]),
            new FakeRenderer(new FakeLoadedContent(this.doc, 0)),
        );
    }

    getAllLoadedContents(): FakeLoadedContent[] {
        return [new FakeLoadedContent(this.doc, 0)];
    }
}

/** Lets every queued microtask and timer callback run. */
async function flushAsync(): Promise<void> {
    for (let round = 0; round < 20; round += 1) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

describe('ReadAloudService', () => {
    let flutterChannelDataSource: FakeFlutterChannelDataSource;
    let bridge: FakeSectionReaderRepository;

    beforeEach(() => {
        flutterChannelDataSource = new FakeFlutterChannelDataSource();
        bridge = new FakeSectionReaderRepository();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('registers the 10 read-aloud routes, each once, and no other', () => {
        buildReadAloudService(flutterChannelDataSource, bridge as never);

        const routes = flutterChannelDataSource.registerMock.mock.calls.map((call: unknown[]) => call[0] as string);
        expect([...routes].sort()).toEqual([...READ_ALOUD_ROUTES]);
    });

    it('sends the 6 read-aloud messages and no other, each from the one class', async () => {
        const service = buildReadAloudService(flutterChannelDataSource, bridge as never);
        jest.spyOn(BookTextDocumentRepositoryImpl.prototype, 'listBlocksAsync').mockResolvedValue([]);

        flutterChannelDataSource.receive('readAloudSpine', undefined);
        service.handleBookOpened();
        service.reportToc();
        service.reportCurrentSection();
        flutterChannelDataSource.receive('readAloudSentences', {
            requestId: 'r-1', sectionHref: 'OEBPS/missing.xhtml', cfi: null, count: 1,
        });
        flutterChannelDataSource.receive('readAloudHighlight', { startCfi: 'epubcfi(/6/2!/4/2/1:0)', endCfi: 'epubcfi(/6/2!/4/2/1:1)' });
        await flushAsync();

        const sent = new Set(flutterChannelDataSource.sendMock.mock.calls.map((call: unknown[]) => call[0] as string));
        expect([...sent].sort()).toEqual([...READ_ALOUD_MESSAGES]);
    });

    it('the sentence finder and the highlight painter read the text through the one BookTextDocumentRepositoryImpl the service was given', async () => {
        const finder = buildBookTextDocumentRepository();
        const readsBlocks = jest.spyOn(finder, 'listBlocksAsync').mockResolvedValue([]);
        buildReadAloudServiceReading(flutterChannelDataSource, bridge as never, finder);

        flutterChannelDataSource.receive('readAloudSentences', {
            requestId: 'r-1', sectionHref: SECTION_HREF, cfi: null, count: 1,
        });
        await flushAsync();
        expect(readsBlocks).toHaveBeenCalledTimes(1);
        flutterChannelDataSource.receive('readAloudHighlight', { startCfi: 'epubcfi(/6/2!/4/2/1:0)', endCfi: 'epubcfi(/6/2!/4/2/1:1)' });
        await flushAsync();

        expect(readsBlocks).toHaveBeenCalledTimes(2);
    });
});
