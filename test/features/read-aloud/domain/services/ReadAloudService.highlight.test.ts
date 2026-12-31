import { FakeCfiReaderRepository } from '../../../../support/FakeCfiReaderRepository';
import { ReadAloudHighlightRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudHighlightRepositoryImpl';
import { buildBookTextDocumentRepository } from '../../../../support/CoreParts';
const mockFollow = jest.fn();
const mockFollowAnchor = jest.fn();

/** The CFI each anchor {@link FakeResolvedCfi} made was resolved from. */
const cfiByAnchor = new WeakMap<object, string>();

/**
 * The page move the voice asks the view for, as the bridge takes it: a follow
 * of a CFI carries the anchor {@link FakeResolvedCfi} made of it.
 * What it is asked is read from `mockFollow` (the CFI) and `mockFollowAnchor`
 * (the section and the anchor).
 */
function moveVoiceAsync(move: FoliateVoiceMoveEntity): Promise<void> {
    const { index, anchor } = move.target;
    const cfi = cfiByAnchor.get(anchor!);
    return cfi === undefined ? mockFollowAnchor(index, anchor) : mockFollow(cfi);
}
import * as CFI from '@foliate/epubcfi.js';

import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { buildReadAloudServiceMarking, buildTextMarkServiceOver } from '../../../../support/ReadAloudServiceBuilder';
import type { FoliateVoiceMoveEntity } from '@src/core/foliate/domain/entities/FoliateVoiceMoveEntity';
import type { ReadAloudService } from '@src/features/read-aloud/domain/services/ReadAloudService';
import type { TextMarkService } from '@src/features/text-mark/domain/services/TextMarkService';
import { BookTextBlockDataSource } from '@src/core/book-text/data/data_sources/BookTextBlockDataSource';
import { installHighlightApi } from '../../../../support/FakeHighlightApi';
import { layOut, tearDownLayout, buildTextNode, type FakeLaidOutSection, type FakeSheet, FakeStyle, FakeLayoutOptions } from '../../../../support/FakeLayout';
import { FakeOverlayer } from '../../../../support/FakeOverlayer';
import { FakeResolvedCfi } from '../../../../support/FakeLaidOutSectionReaderRepository';
import { type FakeOverlayerMark } from '../../../../support/FakeOverlayerMark';
import { buildFoliateCfiAt, buildSectionCfi } from '../../../../support/FoliateCfi';
import { UNLINKED_BOOK } from '../../../../support/LinkedBookFake';
import { isFilledWhite, readBlendMode, readTextsUnderDrawing } from '../../../../support/NegativeDrawing';

/**
 * `ReadAloudService` (`src/features/read-aloud/domain/services/ReadAloudService.ts`)
 * painting the sentence high-quality read-aloud is playing, from the CFI of
 * its first character to the CFI of the place after its last, and answering
 * where that sentence goes on to a later page.
 *
 * Every CFI is written by foliate's own functions (`foliateCfiAt`) and
 * resolved the way foliate's `View.resolveCFI` does for a book without its
 * own resolver, as the sentences `readAloudSentences` gives are.
 *
 * A tag in a test name names the behaviour it pins:
 * - a malformed `readAloudHighlight` is logged and changes nothing.
 * - a well-formed one clears the earlier highlight first; positions that
 *   cannot be read, or that sit in two sections, draw and send nothing.
 * - the sentence is drawn in every loaded document of its section as its
 *   negative on the overlayer, the same on every engine; a
 *   document with no overlayer yet is drawn once it has one.
 * - the page follows the start through the view's page move; a
 *   follow that fails is logged and the sentence is still measured.
 * - it is measured only in the active document, and only when that
 *   document is the sentence's section; otherwise length 0 and no turns.
 * - what is measured: the read characters from the first not before the
 *   start to the first not before the end; a turn is each character on a
 *   later page than the boxed character before it, counted from the
 *   sentence's first character; characters with no box are passed over.
 * - the answer is `readAloudPageTurns` with the same two positions; none
 *   once the highlight was replaced or cleared.
 * - of two highlights in a row only the later one answers and stays drawn.
 * - a page change draws a newly loaded document of the section once,
 *   and neither measures nor answers again.
 * - `readAloudClearHighlight` removes it everywhere; a highlight still
 *   following or being measured then answers nothing.
 * - an end not after the start draws nothing and answers length 0.
 * - nothing measured is kept: the same sentence asked again is measured again.
 * - once a relayout settled, the sentence highlighted is followed and
 *   measured again and answered as for a first highlight; nothing highlighted, nothing
 *   done; nothing answered when its section is not active after the follow,
 *   or when it was replaced or cleared meanwhile.
 * - a relayout draws nothing again; a document drawn once is not drawn twice.
 * - every highlight that resolves and marks anew tells the preload
 *   coordinator the section of its sentence; one that does not resolve
 *   tells it nothing.
 * - `readAloudClearHighlight` tells it read-aloud ended; the clear before
 *   each new highlight does not, and no message (a pause) keeps it on.
 * - a sentence without an element sent again is marked and followed
 *   again, which brings the page back to its start, and is answered again.
 * - a sentence of the element marked sent again leaves the page where it
 *   is: no second follow, and it is still answered.
 * - with an `elementId`, the element's text is marked as the negative of
 *   the read-aloud layer of `TextMarkService`, its readings left out, in every
 *   loaded document of its section, and no sentence is drawn.
 * - the answer is measured over the element's read text, over every
 *   block it holds, and names the sentence's two positions.
 * - the page is brought to the element's first character that is not
 *   white space (the whole element when it has none), in the
 *   element's section.
 * - another sentence of the element marked leaves the mark and the
 *   page as they are and is answered with its own positions; sent while the
 *   page still moves, it waits for that move, and only it answers.
 * - another element, or a sentence, moves the mark; an element clears a
 *   sentence drawn; `readAloudClearHighlight` removes the element mark.
 * - a document of the section the page move loaded gets the mark at the
 *   page change, as a sentence's does.
 * - an id the document lacks: the sentence itself is marked, followed
 *   and measured.
 * - a settled relayout follows the element again and measures it again.
 * - with a `readFromCfi`, the page is brought there and never to the start
 *   of what is marked, which is marked whole; a settled relayout brings it back
 *   there, or to the later place the voice was followed to.
 * - each change of the mark is told as `pageMarksRepainted`: with the pages it
 *   left and came to, all of one section, else with no page. Nothing is told
 *   when no mark changed.
 */

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const mockRegister = flutterChannelDataSource.registerMock;
const mockSend = flutterChannelDataSource.sendMock;

/** The section most tests highlight in. */
const SECTION_INDEX = 2;

/** Another section of the book. */
const OTHER_SECTION_INDEX = 3;

/** The read-aloud layer's name: the prefix of its overlayer keys. */
const READ_ALOUD_LAYER_NAME = 'ng-read-aloud';

/** How wide a page is in the fake layout: a box's page is its left edge over this. */
const PAGE_WIDTH = 1000;

/**
 * The page a character with no box would be read as on if its box were not
 * passed over: far past every real page, so counting it shows as a turn.
 */
const UNBOXED_PAGE = 5;

/** A position no CFI resolver can read. */
const UNREADABLE_CFI = 'epubcfi(unreadable)';

/** How many timer rounds a wait for an answer runs at most: a safety net, never the expected path. */
const ANSWER_ROUNDS_LIMIT = 10_000;

/*
 * jsdom lays nothing out. Every style and rect read comes from `FakeLayout`,
 * which answers per node from this sheet.
 */
const sheet: FakeSheet = {
    gone: new FakeStyle({ display: 'none' }),
};

/** Three sentences in one text node, and a second block. */
const THREE_SENTENCES_HTML = '<p id="a">甲乙丙。丁戊己。庚辛。</p><p id="b">壬癸。</p>';

/** One sentence of eleven characters in one text node. */
const LONG_SENTENCE_HTML = '<p id="a">一二三四五六七八九十。</p><p id="b">壬癸。</p>';

/**
 * A sentence over three text nodes with hidden text inside it, then a second
 * sentence in the last node: "他問你好嗎？" and "他說。".
 */
const SPLIT_SENTENCE_HTML = '<p id="a">他問<span class="gone">XX</span>你<b>好嗎</b>？他說。</p>';

/**
 * A loaded section document as the bridge's `getAllLoadedContents` gives it: the
 * overlayer is absent until foliate creates it, so it is optional here as it
 * is there.
 */
/** The `readAloudPageTurns` message as it crosses the bridge. */
interface PageTurnsJson {
    readonly startCfi: string;
    readonly endCfi: string;
    readonly length: number;
    readonly turns: PageTurnJson[];
}

/** One page turn of a `readAloudPageTurns` message. */
interface PageTurnJson {
    readonly offset: number;
    readonly pageStartCfi: string;
}

/** The side of a character's box a test flattens to zero. */
enum BoxDimensionEnum {
    Width = 'width',
    Height = 'height',
}

/** The page each character of a section sits on; null for a character with no box. */
type PageOfCharacter = (node: Node, offset: number) => number | null;

/**
 * What the reader's preload coordinator has been told of the voice: every
 * section it was told the voice reads, in order, and how many times it was
 * told read-aloud ended.
 */
class FakeVoiceSections {
    readonly followed: number[] = [];

    releaseCount = 0;

    follow(index: number): void {
        this.followed.push(index);
    }

    release(): void {
        this.releaseCount += 1;
    }
}

/** The view of the reader: the book, the document in the view in viewport, and the CFIs of positions in it. */
class FakeReaderView {
    readonly book = UNLINKED_BOOK;

    readonly renderer: FakeReaderRenderer;

    constructor(reader: FakeReader) {
        this.renderer = new FakeReaderRenderer(reader);
    }

    getCFI(index: number, range?: Range): string {
        return range === undefined
            ? buildSectionCfi(index)
            : CFI.joinIndir(buildSectionCfi(index), CFI.fromRange(range));
    }

    /** foliate's `View.resolveCFI` for a book with no resolver of its own; it throws for [UNREADABLE_CFI]. */
    resolveCFI(cfi: string): FakeResolvedCfi {
        if (cfi === UNREADABLE_CFI) {
            throw new Error('unreadable cfi');
        }
        const resolved = new FakeResolvedCfi(cfi);
        cfiByAnchor.set(resolved.anchor, cfi);
        return resolved;
    }
}

/** The paginator: the document in the view in viewport. */
class FakeReaderRenderer {
    constructor(private readonly _reader: FakeReader) {}

    getContents(): FakeLoadedContent<FakeOverlayer>[] {
        return this._reader.active === null ? [] : [this._reader.active];
    }
}

/** The reader API a service is built over: the view, the documents loaded, and the voice's sections. */
class FakeReaderReaderRepository extends FakeCfiReaderRepository {
    readonly findPageIndexOfRect = jest.fn((rect: DOMRect) => Math.floor(rect.left / PAGE_WIDTH));

    /** The pages of the first and the last character of [range], as {@link layOutPages} puts them. */
    override listPagesOfRange(range: Range): number[] | null {
        if (!this._reader.isPageCountKnown) {
            return null;
        }
        const last = range.cloneRange();
        last.setStart(range.endContainer, range.endOffset - 1);
        const pages = [range, last].map((at) => Math.floor(at.getBoundingClientRect().left / PAGE_WIDTH) + 1);
        return [...new Set(pages)];
    }

    readonly view: FakeReaderView;

    readonly isViewSettled = false;

    readonly followVoiceAsync = moveVoiceAsync;

    readonly stopFollowingVoice = jest.fn();

    findShownSectionIndex(): number | null {
        const [active] = this.view.renderer.getContents();
        return active === undefined ? null : active.index;
    }

    findActiveDocument(index: number): Document | null {
        return this.view.renderer.getContents().find((content) => content.index === index)?.doc ?? null;
    }

    constructor(private readonly _reader: FakeReader) {
        super();
        this.view = new FakeReaderView(_reader);
    }

    getAllLoadedContents(): FakeLoadedContent<FakeOverlayer>[] {
        return this._reader.loaded;
    }

    followVoiceSection(index: number): void {
        this._reader.voice.follow(index);
    }

    releaseVoiceSections(): void {
        this._reader.voice.release();
    }
}

/**
 * The reader around the service: the documents loaded, and the one in the
 * view in viewport. A test moves [active] to stand for a page move.
 */
class FakeReader {
    active: FakeLoadedContent<FakeOverlayer> | null;

    /** Whether the reader can tell which pages a range is on. */
    isPageCountKnown = false;

    // The one finder the reader reads through; a new one for each reader.
    readonly readableFinder = buildBookTextDocumentRepository();

    private _textMarkService: TextMarkService | null = null;

    readonly voice = new FakeVoiceSections();

    constructor(readonly loaded: FakeLoadedContent<FakeOverlayer>[]) {
        this.active = loaded[0] ?? null;
    }

    /** The reader API the service, and the real `TextMarkService` it marks the text through, are built over. */
    buildApi(): FakeReaderReaderRepository {
        const foliateReaderRepository = new FakeReaderReaderRepository(this);
        readerByApi.set(foliateReaderRepository, this);
        return foliateReaderRepository;
    }

    /** The real `TextMarkService` over [foliateReaderRepository], built once for this reader. */
    listTextMarksOver(foliateReaderRepository: FakeReaderReaderRepository): TextMarkService {
        if (this._textMarkService === null) {
            this._textMarkService = buildTextMarkServiceOver(foliateReaderRepository as never, flutterChannelDataSource);
        }
        return this._textMarkService;
    }
}

/** The reader by the API it built, so a test holding only the API finds what is built over it. */
const readerByApi = new WeakMap<object, FakeReader>();

/** Builds the service over [foliateReaderRepository], which the reader built, with the real `TextMarkService` and the reader's finder. It registers its routes when built. */
function buildReadAloudServiceOverApi(foliateReaderRepository: FakeReaderReaderRepository): ReadAloudService {
    const reader = readerByApi.get(foliateReaderRepository) as FakeReader;
    return buildReadAloudServiceMarking(flutterChannelDataSource, foliateReaderRepository as never, reader.listTextMarksOver(foliateReaderRepository), reader.readableFinder);
}

/** A page change over [foliateReaderRepository]: the reader draws the marks in the documents it loaded since. */
function changePage(foliateReaderRepository: FakeReaderReaderRepository): void {
    (readerByApi.get(foliateReaderRepository) as FakeReader).listTextMarksOver(foliateReaderRepository).drawInNewlyLoadedDocuments();
}

/** A section document laid out from [bodyHtml]; its fonts load at once unless [fontsLoaded] is false. */
function layOutSection(bodyHtml: string, fontsLoaded = true): FakeLaidOutSection {
    return layOut(bodyHtml, sheet, fontsLoaded ? FakeLayoutOptions.buildDefault() : FakeLayoutOptions.buildPendingFonts());
}

/** A loaded document of section [index] with an overlayer, laid out from [bodyHtml]. */
function createContent(bodyHtml: string, index = SECTION_INDEX): FakeLoadedContent<FakeOverlayer> {
    const { doc } = layOutSection(bodyHtml);
    // The page colour is on every section before anything is read.
    doc.documentElement.style.setProperty('--reader-page-color', 'rgba(255.0, 255.0, 255.0, 1.0)');
    return new FakeLoadedContent(doc, index, new FakeOverlayer());
}

/** Builds the service over [reader]. It registers its routes when built. */
function buildReadAloudServiceOverReader(reader: FakeReader): ReadAloudService {
    return buildReadAloudServiceOverApi(reader.buildApi());
}

function findHandler(route: string): (data: unknown) => void {
    const call = mockRegister.mock.calls.find((c: unknown[]) => c[0] === route);
    return call?.[1] as (data: unknown) => void;
}

function sendHighlight(startCfi: string, endCfi: string): void {
    findHandler('readAloudHighlight')({ startCfi, endCfi });
}

function sendClear(): void {
    findHandler('readAloudClearHighlight')({});
}

/** Every `readAloudPageTurns` message sent so far, as the JSON that crosses the bridge. */
function collectPageTurns(): PageTurnsJson[] {
    return mockSend.mock.calls
        .filter((c: unknown[]) => c[0] === 'readAloudPageTurns')
        .map((c: unknown[]) => JSON.parse(JSON.stringify(c[1])));
}

/** Waits until [count] `readAloudPageTurns` messages were sent, and gives them. */
async function waitForPageTurnsAsync(count = 1): Promise<PageTurnsJson[]> {
    for (let round = 0; collectPageTurns().length < count && round < ANSWER_ROUNDS_LIMIT; round++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
    return collectPageTurns();
}

/** Lets every queued microtask and timer callback run, for a test asserting nothing came. */
async function flushAsync(): Promise<void> {
    for (let i = 0; i < 50; i++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

/** The first text node of the element [selector] picks in [doc]. */
function findFirstText(doc: Document, selector: string): Text {
    return doc.querySelector(selector)?.firstChild as Text;
}

/** The CFI foliate writes for [offset] in [node] of section [index]. */
function writeCfiAt(node: Node, offset: number, index = SECTION_INDEX): string {
    return buildFoliateCfiAt(buildSectionCfi(index), node, offset);
}

/** The read-aloud marks [content]'s overlayer shows. */
function findReadAloudMarks(content: FakeLoadedContent<FakeOverlayer>): FakeOverlayerMark[] {
    return content.overlayer?.marks.filter((mark) => mark.key.startsWith(`${READ_ALOUD_LAYER_NAME}:`)) ?? [];
}

/**
 * The text each read-aloud mark [content] shows inverts, read under its
 * drawing as foliate draws it: the characters under the negative.
 */
function readMarkedTexts(content: FakeLoadedContent<FakeOverlayer>): string[] {
    return findReadAloudMarks(content).map((mark) => readTextsUnderDrawing(
        content.doc,
        () => mark.draw(mark.range.getClientRects(), mark.options),
    ).join(''));
}

/** The `Range` prototype of [doc]'s window, whose boxes a test lays out by hand. */
function findRangePrototype(doc: Document): Range {
    return (doc.defaultView as Window & typeof globalThis).Range.prototype;
}

/** [box] moved onto [page]; a box on no page ([page] null) has no size. */
function placeOnPage(box: DOMRect, page: number | null): DOMRect {
    // Text the layout gives no box stays without one.
    if (box.width === 0 && box.height === 0) {
        return box;
    }
    const left = (page ?? UNBOXED_PAGE) * PAGE_WIDTH;
    const size = page === null ? 0 : box.width;
    return new DOMRect(left, box.top, size, page === null ? 0 : box.height);
}

/**
 * Lays [doc]'s characters out on pages: a range starting at a character is
 * boxed on the page [pageOf] gives for it. Whichever of a range's box or
 * rects the code reads, the page is the same.
 */
function layOutPages(doc: Document, pageOf: PageOfCharacter): void {
    const prototype = findRangePrototype(doc);
    const measureBoxBefore = prototype.getBoundingClientRect;
    const measureRectsBefore = prototype.getClientRects;
    prototype.getBoundingClientRect = function measureBox(this: Range): DOMRect {
        return placeOnPage(measureBoxBefore.call(this), pageOf(this.startContainer, this.startOffset));
    };
    prototype.getClientRects = function measureRects(this: Range): DOMRectList {
        const page = pageOf(this.startContainer, this.startOffset);
        const rectsBefore: DOMRectList = measureRectsBefore.call(this);
        const rects = Array.from(rectsBefore)
            .map((box: DOMRect) => placeOnPage(box, page))
            .filter((box) => box.width > 0 || box.height > 0);
        return Object.assign(rects, { item: (i: number) => rects[i] ?? null });
    };
}

/** Lays out every character of [doc]'s text node [node] at or past [from] on page 1, the rest on page 0. */
function layOutPageBreakAt(doc: Document, node: Node, from: number): void {
    layOutPages(doc, (at, offset) => (at === node && offset >= from ? 1 : 0));
}

/** Gives the box of the character at [offset] of [node] no [dimension], keeping the other one and its page. */
function flattenBoxAt(doc: Document, node: Node, offset: number, dimension: BoxDimensionEnum): void {
    const prototype = findRangePrototype(doc);
    const measureBoxBefore = prototype.getBoundingClientRect;
    prototype.getBoundingClientRect = function measureFlatBox(this: Range): DOMRect {
        const box: DOMRect = measureBoxBefore.call(this);
        if (this.startContainer !== node || this.startOffset !== offset) {
            return box;
        }
        return dimension === BoxDimensionEnum.Width
            ? new DOMRect(box.left, box.top, 0, box.height)
            : new DOMRect(box.left, box.top, box.width, 0);
    };
}

let warn: jest.SpyInstance;

beforeEach(() => {
    jest.clearAllMocks();
    mockFollow.mockResolvedValue(undefined);
    warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
    warn.mockRestore();
    tearDownLayout();
});

describe('ReadAloudService highlighting', () => {
    it('registers its two routes', () => {
        buildReadAloudServiceOverReader(new FakeReader([]));

        expect(mockRegister).toHaveBeenCalledWith('readAloudHighlight', expect.any(Function));
        expect(mockRegister).toHaveBeenCalledWith('readAloudClearHighlight', expect.any(Function));
    });

    describe('the sentence drawn as its negative', () => {
        it('draws the sentence from its first character to the place after its last, as its negative; '
            + 'CSS.highlights untouched where the engine has it', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            const highlightMap = installHighlightApi(content.doc);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            await waitForPageTurnsAsync();

            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
            const [mark] = findReadAloudMarks(content);
            const group = mark.draw(mark.range.getClientRects(), mark.options);
            expect([isFilledWhite(group), readBlendMode(group)]).toEqual([true, 'difference']);
            expect(mark.range.collapsed).toBe(true);
            expect(highlightMap.size).toBe(0);
            expect(warn).not.toHaveBeenCalled();
        });

        it('draws in every loaded document of the sentence\'s section and in no other', async () => {
            const active = createContent(THREE_SENTENCES_HTML);
            const preloaded = createContent(THREE_SENTENCES_HTML);
            const other = createContent(THREE_SENTENCES_HTML, OTHER_SECTION_INDEX);
            buildReadAloudServiceOverReader(new FakeReader([active, preloaded, other]));
            const node = findFirstText(active.doc, '#a');

            sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 4));
            await waitForPageTurnsAsync();

            expect([active, preloaded, other].map(readMarkedTexts)).toEqual([['甲乙丙。'], ['甲乙丙。'], []]);
        });

        it('keeps only the later of two highlights drawn', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');

            sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 4));
            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            await waitForPageTurnsAsync();
            await flushAsync();

            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
        });

        it('keeps the sentence drawn once in a document it is drawn in, over page changes', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            const foliateReaderRepository = new FakeReader([content]).buildApi();
            buildReadAloudServiceOverApi(foliateReaderRepository);
            const node = findFirstText(content.doc, '#a');
            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            await waitForPageTurnsAsync();
            const drawings = content.overlayer!.add.mock.calls.length;

            changePage(foliateReaderRepository);
            changePage(foliateReaderRepository);
            await flushAsync();

            expect(content.overlayer!.add).toHaveBeenCalledTimes(drawings);
            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
        });

        it('draws nothing in a document foliate has not given an overlayer yet, '
            + 'and draws it at the page change once it has one', async () => {
            const content = new FakeLoadedContent<FakeOverlayer>(layOutSection(THREE_SENTENCES_HTML).doc, SECTION_INDEX);
            installHighlightApi(content.doc);
            const foliateReaderRepository = new FakeReader([content]).buildApi();
            buildReadAloudServiceOverApi(foliateReaderRepository);
            const node = findFirstText(content.doc, '#a');
            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            await waitForPageTurnsAsync();

            content.overlayer = new FakeOverlayer();
            changePage(foliateReaderRepository);
            await flushAsync();

            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
        });

        it('draws over text nodes and inline elements, without the hidden text between', async () => {
            const content = createContent(SPLIT_SENTENCE_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const last = buildTextNode(content.doc, '？他說。');

            sendHighlight(writeCfiAt(buildTextNode(content.doc, '他問'), 0), writeCfiAt(last, 1));
            await waitForPageTurnsAsync();

            expect(readMarkedTexts(content)).toEqual(['他問你好嗎？']);
        });

        it('draws nowhere, and still answers, in a document with no overlayer yet', async () => {
            const content = new FakeLoadedContent<FakeOverlayer>(layOutSection(THREE_SENTENCES_HTML).doc, SECTION_INDEX);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), length: 4, turns: [],
            }]);
        });

        it('removes it from every loaded document', async () => {
            const active = createContent(THREE_SENTENCES_HTML);
            const preloaded = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([active, preloaded]));
            const node = findFirstText(active.doc, '#a');
            sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 4));
            await waitForPageTurnsAsync();

            sendClear();

            expect([active, preloaded].map(readMarkedTexts)).toEqual([[], []]);
        });
    });

    describe('a malformed or unreadable highlight', () => {
        /** A section showing a drawn highlight of its first sentence, already answered. */
        async function setUpDrawnAsync(): Promise<FakeLoadedContent<FakeOverlayer>> {
            const content = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');
            sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 4));
            await waitForPageTurnsAsync();
            return content;
        }

        it.each<[string, unknown]>([
            ['no payload', null],
            ['no startCfi', { endCfi: 'epubcfi(/6/6!/4/2/1:8)' }],
            ['no endCfi', { startCfi: 'epubcfi(/6/6!/4/2/1:4)' }],
            ['a numeric startCfi', { startCfi: 4, endCfi: 'epubcfi(/6/6!/4/2/1:8)' }],
            ['a numeric endCfi', { startCfi: 'epubcfi(/6/6!/4/2/1:4)', endCfi: 8 }],
            ['an empty startCfi', { startCfi: '', endCfi: 'epubcfi(/6/6!/4/2/1:8)' }],
            ['an empty endCfi', { startCfi: 'epubcfi(/6/6!/4/2/1:4)', endCfi: '' }],
        ])('ignores a payload with %s, keeping the highlight drawn', async (_, payload) => {
            const content = await setUpDrawnAsync();

            findHandler('readAloudHighlight')(payload);
            await flushAsync();

            expect(warn).toHaveBeenCalledWith('readAloudHighlight: malformed payload');
            expect(readMarkedTexts(content)).toEqual(['甲乙丙。']);
            expect(mockFollow).toHaveBeenCalledTimes(1);
            expect(collectPageTurns()).toHaveLength(1);
        });

        it.each<[string, boolean]>([
            ['start', true],
            ['end', false],
        ])('clears the highlight, draws and sends nothing, for an unreadable %s', async (_, isStartUnreadable) => {
            const content = await setUpDrawnAsync();
            const node = findFirstText(content.doc, '#a');
            const readable = writeCfiAt(node, 4);

            if (isStartUnreadable) {
                sendHighlight(UNREADABLE_CFI, readable);
            } else {
                sendHighlight(readable, UNREADABLE_CFI);
            }
            await flushAsync();

            expect(warn).toHaveBeenCalledWith('readAloudHighlight: unreadable position');
            expect(readMarkedTexts(content)).toEqual([]);
            expect(collectPageTurns()).toHaveLength(1);
        });

        it('clears the highlight, draws and sends nothing, for positions in two sections', async () => {
            const content = await setUpDrawnAsync();
            const otherContent = createContent(THREE_SENTENCES_HTML, OTHER_SECTION_INDEX);
            const node = findFirstText(content.doc, '#a');

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(findFirstText(otherContent.doc, '#a'), 4, OTHER_SECTION_INDEX));
            await flushAsync();

            expect(warn).toHaveBeenCalledWith('readAloudHighlight: unreadable position');
            expect(readMarkedTexts(content)).toEqual([]);
            expect(collectPageTurns()).toHaveLength(1);
        });

        it('draws nothing on a later page change after positions that could not be read', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            const foliateReaderRepository = new FakeReader([content]).buildApi();
            buildReadAloudServiceOverApi(foliateReaderRepository);

            sendHighlight(UNREADABLE_CFI, UNREADABLE_CFI);
            await flushAsync();
            changePage(foliateReaderRepository);
            await flushAsync();

            expect(warn).toHaveBeenCalledWith('readAloudHighlight: unreadable position');
            expect(readMarkedTexts(content)).toEqual([]);
            expect(collectPageTurns()).toEqual([]);
        });
    });

    describe('page follow and page turns', () => {
        it('brings the page to the sentence start and answers with the same two positions', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');
            layOutPages(content.doc, () => 0);

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), length: 4, turns: [],
            }]);
            expect(mockFollow.mock.calls).toEqual([[writeCfiAt(node, 4)]]);
        });

        it('counts a turn from the sentence\'s first character when it starts and ends mid-block', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');
            // 丁戊 (block offsets 4, 5) on page 0, 己。 (6, 7) on page 1.
            layOutPageBreakAt(content.doc, node, 6);

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(node, 4),
                endCfi: writeCfiAt(node, 8),
                length: 4,
                turns: [{ offset: 2, pageStartCfi: writeCfiAt(node, 6) }],
            }]);
        });

        it('gives two turns for a sentence over three pages', async () => {
            const content = createContent(LONG_SENTENCE_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');
            layOutPages(content.doc, (at, offset) => (at === node ? Math.floor(offset / 4) : 3));

            sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 11));

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(node, 0),
                endCfi: writeCfiAt(node, 11),
                length: 11,
                turns: [
                    { offset: 4, pageStartCfi: writeCfiAt(node, 4) },
                    { offset: 8, pageStartCfi: writeCfiAt(node, 8) },
                ],
            }]);
        });

        it('passes over a character with no box between two pages', async () => {
            const content = createContent(LONG_SENTENCE_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');
            // 五 (offset 4) has no box; the page turns at 六 (offset 5).
            layOutPages(content.doc, (at, offset) => {
                if (at !== node || offset < 4) {
                    return 0;
                }
                return offset === 4 ? null : 1;
            });

            sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 11));

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(node, 0),
                endCfi: writeCfiAt(node, 11),
                length: 11,
                turns: [{ offset: 5, pageStartCfi: writeCfiAt(node, 5) }],
            }]);
        });

        it('gives no turn for a page the text before the sentence turned onto', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');
            // 丁, the sentence's first character, opens page 1.
            layOutPageBreakAt(content.doc, node, 4);

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));

            expect((await waitForPageTurnsAsync())[0].turns).toEqual([]);
        });

        it('measures no character after the end, whatever page it is on', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');
            // 庚 (offset 8), the place the end names, opens page 1.
            layOutPageBreakAt(content.doc, node, 8);

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), length: 4, turns: [],
            }]);
        });

        it('counts the read characters over three text nodes, without the hidden text', async () => {
            const content = createContent(SPLIT_SENTENCE_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const first = buildTextNode(content.doc, '他問');
            const middle = buildTextNode(content.doc, '好嗎');
            const last = buildTextNode(content.doc, '？他說。');
            // 他問你 on page 0; 好嗎？ on page 1.
            layOutPages(content.doc, (at) => (at === middle || at === last ? 1 : 0));

            sendHighlight(writeCfiAt(first, 0), writeCfiAt(last, 1));

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(first, 0),
                endCfi: writeCfiAt(last, 1),
                length: 6,
                turns: [{ offset: 3, pageStartCfi: writeCfiAt(middle, 0) }],
            }]);
        });

        it('counts from the first read character not before the start, past hidden text', async () => {
            const content = createContent(SPLIT_SENTENCE_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const first = buildTextNode(content.doc, '他問');
            const middle = buildTextNode(content.doc, '好嗎');
            const last = buildTextNode(content.doc, '？他說。');
            layOutPages(content.doc, (at) => (at === middle || at === last ? 1 : 0));

            // The place after 他問: the hidden XX follows, then 你.
            sendHighlight(writeCfiAt(first, 2), writeCfiAt(last, 1));

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(first, 2),
                endCfi: writeCfiAt(last, 1),
                length: 4,
                turns: [{ offset: 1, pageStartCfi: writeCfiAt(middle, 0) }],
            }]);
        });

        it('measures a sentence that opens a block after the first, from that block\'s first character', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#b');
            // 壬 (offset 0) on page 0, 癸。 (1, 2) on page 1.
            layOutPageBreakAt(content.doc, node, 1);

            sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 3));

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(node, 0),
                endCfi: writeCfiAt(node, 3),
                length: 3,
                turns: [{ offset: 1, pageStartCfi: writeCfiAt(node, 1) }],
            }]);
        });

        it('reads no block before the one a sentence starts in mid-block', async () => {
            const content = createContent('<p id="a">甲乙。</p><p id="b">丙丁。</p><p id="c">戊己。庚辛。</p>');
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#c');
            layOutPages(content.doc, () => 0);
            // Reading a block builds a position per character; a long chapter
            // read from its first block makes a late sentence take seconds.
            const readBlock = jest.spyOn(BookTextBlockDataSource.prototype, 'readBlock');
            try {
                // 庚 starts mid-block, so no earlier block can hold its first
                // character (unlike a sentence opening a block, whose start is
                // first sought in the block before it).
                sendHighlight(writeCfiAt(node, 3), writeCfiAt(node, 6));

                expect((await waitForPageTurnsAsync())[0].length).toBe(3);
                expect(readBlock.mock.calls.map(([block]) => block.first)).toEqual([node]);
            } finally {
                readBlock.mockRestore();
            }
        });

        it.each([BoxDimensionEnum.Width, BoxDimensionEnum.Height])(
            'counts a character on a later page whose box has no %s, only the other one',
            async (dimension) => {
                const content = createContent(LONG_SENTENCE_HTML);
                buildReadAloudServiceOverReader(new FakeReader([content]));
                const node = findFirstText(content.doc, '#a');
                // 五 (offset 4) opens page 1 with a box flat in one dimension.
                layOutPageBreakAt(content.doc, node, 4);
                flattenBoxAt(content.doc, node, 4, dimension);

                sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 11));

                expect((await waitForPageTurnsAsync())[0].turns).toEqual([
                    { offset: 4, pageStartCfi: writeCfiAt(node, 4) },
                ]);
            },
        );

        it('measures in the active document only, not in another loaded one of the section', async () => {
            const active = createContent(THREE_SENTENCES_HTML);
            const preloaded = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([active, preloaded]));
            const node = findFirstText(active.doc, '#a');
            layOutPages(active.doc, () => 0);
            layOutPageBreakAt(preloaded.doc, findFirstText(preloaded.doc, '#a'), 6);

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));

            expect((await waitForPageTurnsAsync())[0].turns).toEqual([]);
        });

        it('measures in the section the follow brought into view', async () => {
            const other = createContent(THREE_SENTENCES_HTML, OTHER_SECTION_INDEX);
            const target = createContent(THREE_SENTENCES_HTML);
            const reader = new FakeReader([other, target]);
            buildReadAloudServiceOverReader(reader);
            const node = findFirstText(target.doc, '#a');
            layOutPageBreakAt(target.doc, node, 6);
            mockFollow.mockImplementation(async () => {
                reader.active = target;
            });

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));

            expect((await waitForPageTurnsAsync())[0]).toEqual({
                startCfi: writeCfiAt(node, 4),
                endCfi: writeCfiAt(node, 8),
                length: 4,
                turns: [{ offset: 2, pageStartCfi: writeCfiAt(node, 6) }],
            });
        });

        it('answers length 0 and no turns when the section is not active after the follow', async () => {
            const other = createContent(THREE_SENTENCES_HTML, OTHER_SECTION_INDEX);
            const preloaded = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([other, preloaded]));
            const node = findFirstText(preloaded.doc, '#a');

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), length: 0, turns: [],
            }]);
            // Drawn in the loaded document of its section all the same.
            expect(readMarkedTexts(preloaded)).toEqual(['丁戊己。']);
            expect(readMarkedTexts(other)).toEqual([]);
        });

        it('answers length 0 and no turns when no section is laid out', async () => {
            buildReadAloudServiceOverReader(new FakeReader([]));
            const doc = layOutSection(THREE_SENTENCES_HTML).doc;
            const node = findFirstText(doc, '#a');

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), length: 0, turns: [],
            }]);
        });

        it('still measures and answers when the page could not be moved', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');
            layOutPageBreakAt(content.doc, node, 6);
            const error = new Error('no');
            mockFollow.mockRejectedValue(error);

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(node, 4),
                endCfi: writeCfiAt(node, 8),
                length: 4,
                turns: [{ offset: 2, pageStartCfi: writeCfiAt(node, 6) }],
            }]);
            expect(warn).toHaveBeenCalledWith('readAloudHighlight: page follow failed', error);
        });

        it.each<[string, number]>([
            ['at', 4],
            ['before', 2],
        ])('draws nothing and answers length 0 for an end %s the start', async (_, end) => {
            const content = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, end));

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, end), length: 0, turns: [],
            }]);
            expect(readMarkedTexts(content)).toEqual([]);
        });

        it('measures the same sentence again when it is asked for again', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');
            layOutPages(content.doc, () => 0);
            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            await waitForPageTurnsAsync();

            // The text was laid out again (a new font size) and 己 now opens a page.
            layOutPageBreakAt(content.doc, node, 6);
            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            const answers = await waitForPageTurnsAsync(2);

            expect(answers.map(({ turns }) => turns)).toEqual([
                [],
                [{ offset: 2, pageStartCfi: writeCfiAt(node, 6) }],
            ]);
        });
    });

    describe('a highlight replaced or cleared before it answers', () => {
        /** Holds the next follow until the returned function is called. */
        function holdNextFollow(): () => void {
            let release: () => void = () => undefined;
            mockFollow.mockReturnValueOnce(new Promise<void>((resolve) => { release = resolve; }));
            return () => release();
        }

        it('answers only the later of two highlights, the first still following', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');
            const release = holdNextFollow();

            sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 4));
            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            release();
            await waitForPageTurnsAsync();
            await flushAsync();

            expect(collectPageTurns()).toEqual([{
                startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), length: 4, turns: [],
            }]);
            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
        });

        it('does not measure the earlier of two highlights once its follow returns', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            const reader = new FakeReader([content]);
            const foliateReaderRepository = reader.buildApi();
            buildReadAloudServiceOverApi(foliateReaderRepository);
            const node = findFirstText(content.doc, '#a');
            const release = holdNextFollow();
            sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 4));
            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            await waitForPageTurnsAsync();
            await flushAsync();
            const cutBlocks = jest.spyOn(reader.readableFinder, 'listBlocksAsync');
            foliateReaderRepository.findPageIndexOfRect.mockClear();

            release();
            await flushAsync();

            expect(cutBlocks).not.toHaveBeenCalled();
            expect(foliateReaderRepository.findPageIndexOfRect).not.toHaveBeenCalled();
            expect(collectPageTurns()).toEqual([{
                startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), length: 4, turns: [],
            }]);
        });

        it('does not measure a highlight cleared while it was following', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            const reader = new FakeReader([content]);
            const foliateReaderRepository = reader.buildApi();
            buildReadAloudServiceOverApi(foliateReaderRepository);
            const cutBlocks = jest.spyOn(reader.readableFinder, 'listBlocksAsync');
            const node = findFirstText(content.doc, '#a');
            const release = holdNextFollow();

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            sendClear();
            release();
            await flushAsync();

            expect(cutBlocks).not.toHaveBeenCalled();
            expect(foliateReaderRepository.findPageIndexOfRect).not.toHaveBeenCalled();
            expect(collectPageTurns()).toEqual([]);
        });

        it('answers nothing for a highlight cleared while it was following', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');
            const release = holdNextFollow();

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            sendClear();
            release();
            await flushAsync();

            expect(collectPageTurns()).toEqual([]);
        });

        it('answers nothing for a highlight cleared while it was measured, and leaves nothing drawn', async () => {
            // The section's fonts are still loading, so its read text cannot be cut yet.
            const section = layOutSection(THREE_SENTENCES_HTML, false);
            const content = new FakeLoadedContent(section.doc, SECTION_INDEX, new FakeOverlayer());
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            await flushAsync();
            sendClear();
            section.settleFonts();
            await flushAsync();

            expect(collectPageTurns()).toEqual([]);
            expect(readMarkedTexts(content)).toEqual([]);
        });

        it('draws nothing on a page change after the highlight was cleared', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            const reader = new FakeReader([content]);
            const foliateReaderRepository = reader.buildApi();
            buildReadAloudServiceOverApi(foliateReaderRepository);
            const node = findFirstText(content.doc, '#a');
            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            await waitForPageTurnsAsync();

            sendClear();
            const reloaded = createContent(THREE_SENTENCES_HTML);
            reader.loaded.push(reloaded);
            changePage(foliateReaderRepository);
            await flushAsync();

            expect(readMarkedTexts(reloaded)).toEqual([]);
        });
    });

    describe('a page change draws only newly loaded documents', () => {
        it('draws a newly loaded document of the section once, and does not answer again', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            const reader = new FakeReader([content]);
            const foliateReaderRepository = reader.buildApi();
            buildReadAloudServiceOverApi(foliateReaderRepository);
            const node = findFirstText(content.doc, '#a');
            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            await waitForPageTurnsAsync();

            const reloaded = createContent(THREE_SENTENCES_HTML);
            reader.loaded.push(reloaded);
            changePage(foliateReaderRepository);
            await flushAsync();
            changePage(foliateReaderRepository);
            await flushAsync();

            expect([content, reloaded].map(readMarkedTexts)).toEqual([['丁戊己。'], ['丁戊己。']]);
            expect(collectPageTurns()).toHaveLength(1);
            expect(mockFollow).toHaveBeenCalledTimes(1);
        });

        it('draws once a document of the section has its overlayer', async () => {
            const content = new FakeLoadedContent<FakeOverlayer>(layOutSection(THREE_SENTENCES_HTML).doc, SECTION_INDEX);
            const foliateReaderRepository = new FakeReader([content]).buildApi();
            buildReadAloudServiceOverApi(foliateReaderRepository);
            const node = findFirstText(content.doc, '#a');
            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            await waitForPageTurnsAsync();

            content.overlayer = new FakeOverlayer();
            changePage(foliateReaderRepository);
            await flushAsync();
            changePage(foliateReaderRepository);
            await flushAsync();

            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
            expect(collectPageTurns()).toHaveLength(1);
        });

        it('draws nothing in a newly loaded document of another section', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            const reader = new FakeReader([content]);
            const foliateReaderRepository = reader.buildApi();
            buildReadAloudServiceOverApi(foliateReaderRepository);
            const node = findFirstText(content.doc, '#a');
            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            await waitForPageTurnsAsync();

            const other = createContent(THREE_SENTENCES_HTML, OTHER_SECTION_INDEX);
            reader.loaded.push(other);
            changePage(foliateReaderRepository);
            await flushAsync();

            expect(readMarkedTexts(other)).toEqual([]);
        });

        it('does nothing with nothing highlighted', async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            const foliateReaderRepository = new FakeReader([content]).buildApi();
            buildReadAloudServiceOverApi(foliateReaderRepository);

            changePage(foliateReaderRepository);
            await flushAsync();

            expect(readMarkedTexts(content)).toEqual([]);
            expect(collectPageTurns()).toEqual([]);
        });
    });
});

describe('ReadAloudService highlighting — the layout settled', () => {
    /** Holds the next follow until the returned function is called. */
    function holdNextFollow(): () => void {
        let release: () => void = () => undefined;
        mockFollow.mockReturnValueOnce(new Promise<void>((resolve) => { release = resolve; }));
        return () => release();
    }

    /** Highlights 丁戊己。 of [content] and waits for its first answer. */
    async function highlightSecondSentenceAsync(content: FakeLoadedContent<FakeOverlayer>): Promise<Text> {
        const node = findFirstText(content.doc, '#a');
        sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
        await waitForPageTurnsAsync();
        return node;
    }

    it('does nothing with no sentence highlighted, and is done at once', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([content]));

        await service.remeasureAsync();

        expect(mockFollow).not.toHaveBeenCalled();
        expect(collectPageTurns()).toEqual([]);
        expect(readMarkedTexts(content)).toEqual([]);
    });

    it('does nothing once the highlight was cleared', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([content]));
        await highlightSecondSentenceAsync(content);
        sendClear();
        mockFollow.mockClear();

        await service.remeasureAsync();

        expect(mockFollow).not.toHaveBeenCalled();
        expect(collectPageTurns()).toHaveLength(1);
    });

    it('brings the page back to the sentence start and answers its turns in the new layout', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([content]));
        layOutPages(content.doc, () => 0);
        const node = await highlightSecondSentenceAsync(content);
        mockFollow.mockClear();

        // A new font size: 己 now opens the next page.
        layOutPageBreakAt(content.doc, node, 6);
        await service.remeasureAsync();

        // Sent by the time the method is done: the reader sends layoutSettled after it.
        expect(collectPageTurns()).toEqual([
            { startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), length: 4, turns: [] },
            {
                startCfi: writeCfiAt(node, 4),
                endCfi: writeCfiAt(node, 8),
                length: 4,
                turns: [{ offset: 2, pageStartCfi: writeCfiAt(node, 6) }],
            },
        ]);
        expect(mockFollow.mock.calls).toEqual([[writeCfiAt(node, 4)]]);
    });

    it('measures with the judgement made after the relayout', async () => {
        const local: FakeSheet = { late: new FakeStyle() };
        const content = new FakeLoadedContent(layOut('<p id="a">一二<span class="late">三四</span>五六。</p>', local).doc, SECTION_INDEX, new FakeOverlayer());
        const reader = new FakeReader([content]);
        const service = buildReadAloudServiceOverReader(reader);
        const first = findFirstText(content.doc, '#a');
        const last = buildTextNode(content.doc, '五六。');
        sendHighlight(writeCfiAt(first, 0), writeCfiAt(last, 3));
        expect((await waitForPageTurnsAsync())[0].length).toBe(7);

        // The new style hides 三四; the reader forgets the old judgement first.
        local.late.display = 'none';
        reader.readableFinder.forgetJudgements();
        await service.remeasureAsync();

        expect(collectPageTurns().map(({ length }) => length)).toEqual([7, 5]);
    });

    it('measures only in the active document of the section, as at the first answer', async () => {
        const active = createContent(THREE_SENTENCES_HTML);
        const preloaded = createContent(THREE_SENTENCES_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([active, preloaded]));
        layOutPages(active.doc, () => 0);
        const node = await highlightSecondSentenceAsync(active);

        layOutPageBreakAt(preloaded.doc, findFirstText(preloaded.doc, '#a'), 6);
        await service.remeasureAsync();

        expect(collectPageTurns().map(({ turns }) => turns)).toEqual([[], []]);
        expect(collectPageTurns()[1].startCfi).toBe(writeCfiAt(node, 4));
    });

    it('brings the reader back from another chapter and measures there', async () => {
        const target = createContent(THREE_SENTENCES_HTML);
        const other = createContent(THREE_SENTENCES_HTML, OTHER_SECTION_INDEX);
        const reader = new FakeReader([target, other]);
        const service = buildReadAloudServiceOverReader(reader);
        const node = await highlightSecondSentenceAsync(target);
        layOutPageBreakAt(target.doc, node, 6);
        // The reader turned to another chapter meanwhile.
        reader.active = other;
        mockFollow.mockClear();
        mockFollow.mockImplementation(async () => {
            reader.active = target;
        });

        await service.remeasureAsync();

        expect(mockFollow.mock.calls).toEqual([[writeCfiAt(node, 4)]]);
        expect(collectPageTurns()[1]).toEqual({
            startCfi: writeCfiAt(node, 4),
            endCfi: writeCfiAt(node, 8),
            length: 4,
            turns: [{ offset: 2, pageStartCfi: writeCfiAt(node, 6) }],
        });
    });

    it('answers nothing when the sentence\'s chapter is not active after the follow', async () => {
        const target = createContent(THREE_SENTENCES_HTML);
        const other = createContent(THREE_SENTENCES_HTML, OTHER_SECTION_INDEX);
        const reader = new FakeReader([target, other]);
        const service = buildReadAloudServiceOverReader(reader);
        await highlightSecondSentenceAsync(target);
        // The follow cannot bring the chapter back.
        reader.active = other;

        await service.remeasureAsync();
        await flushAsync();

        expect(collectPageTurns()).toHaveLength(1);
    });

    it('answers nothing for a sentence replaced while it followed, only the new one', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([content]));
        const node = await highlightSecondSentenceAsync(content);
        const release = holdNextFollow();

        const remeasuring = service.remeasureAsync();
        sendHighlight(writeCfiAt(node, 8), writeCfiAt(node, 11));
        release();
        await remeasuring;
        await waitForPageTurnsAsync(2);
        await flushAsync();

        expect(collectPageTurns().map(({ startCfi }) => startCfi)).toEqual([
            writeCfiAt(node, 4), writeCfiAt(node, 8),
        ]);
    });

    it('answers nothing for a sentence cleared while it followed', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([content]));
        await highlightSecondSentenceAsync(content);
        const release = holdNextFollow();

        const remeasuring = service.remeasureAsync();
        sendClear();
        release();
        await remeasuring;
        await flushAsync();

        expect(collectPageTurns()).toHaveLength(1);
    });

    it('does not measure a sentence replaced while it followed once the follow returns', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const reader = new FakeReader([content]);
        const foliateReaderRepository = reader.buildApi();
        const service = buildReadAloudServiceOverApi(foliateReaderRepository);
        const node = await highlightSecondSentenceAsync(content);
        const release = holdNextFollow();
        const remeasuring = service.remeasureAsync();
        sendHighlight(writeCfiAt(node, 8), writeCfiAt(node, 11));
        await waitForPageTurnsAsync(2);
        await flushAsync();
        // Only from here on: the new sentence's own first answer measures too.
        const cutBlocks = jest.spyOn(reader.readableFinder, 'listBlocksAsync');
        foliateReaderRepository.findPageIndexOfRect.mockClear();

        release();
        await remeasuring;
        await flushAsync();

        expect(cutBlocks).not.toHaveBeenCalled();
        expect(foliateReaderRepository.findPageIndexOfRect).not.toHaveBeenCalled();
        expect(collectPageTurns()).toHaveLength(2);
    });

    it('measures only the sentence that replaced one while it followed, never the one replaced', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([content]));
        const node = await highlightSecondSentenceAsync(content);
        // From before the remeasure: the new sentence's follow takes over the
        // held one (gotcha #30), so the replaced one may return at any point.
        const measure = jest.spyOn(ReadAloudHighlightRepositoryImpl.prototype, 'measurePageTurnsAsync');
        const release = holdNextFollow();

        const remeasuring = service.remeasureAsync();
        sendHighlight(writeCfiAt(node, 8), writeCfiAt(node, 11));
        await waitForPageTurnsAsync(2);
        release();
        await remeasuring;
        await flushAsync();

        expect(measure).toHaveBeenCalled();
        expect(measure.mock.calls.map(([sentence]) => sentence.highlight.startCfi))
            .toEqual(measure.mock.calls.map(() => writeCfiAt(node, 8)));
        measure.mockRestore();
    });

    it('does not measure a sentence cleared while it followed once the follow returns', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const reader = new FakeReader([content]);
        const foliateReaderRepository = reader.buildApi();
        const service = buildReadAloudServiceOverApi(foliateReaderRepository);
        await highlightSecondSentenceAsync(content);
        await flushAsync();
        const release = holdNextFollow();
        const remeasuring = service.remeasureAsync();
        sendClear();
        const cutBlocks = jest.spyOn(reader.readableFinder, 'listBlocksAsync');
        foliateReaderRepository.findPageIndexOfRect.mockClear();

        release();
        await remeasuring;
        await flushAsync();

        expect(cutBlocks).not.toHaveBeenCalled();
        expect(foliateReaderRepository.findPageIndexOfRect).not.toHaveBeenCalled();
        expect(collectPageTurns()).toHaveLength(1);
    });

    it('answers nothing for a sentence cleared while it was measured', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const reader = new FakeReader([content]);
        const service = buildReadAloudServiceOverReader(reader);
        await highlightSecondSentenceAsync(content);
        // The read text of the new layout is not cut yet when the highlight is cleared.
        const blocks = reader.readableFinder.listBlocksAsync(content.doc, UNLINKED_BOOK, content.index);
        let releaseBlocks: () => void = () => undefined;
        jest.spyOn(reader.readableFinder, 'listBlocksAsync').mockReturnValueOnce(
            new Promise((resolve) => { releaseBlocks = () => resolve(blocks); }),
        );

        const remeasuring = service.remeasureAsync();
        await flushAsync();
        sendClear();
        releaseBlocks();
        await remeasuring;
        await flushAsync();

        expect(collectPageTurns()).toHaveLength(1);
    });

    it('still measures and answers when the page could not be brought back, with a warning', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([content]));
        const node = await highlightSecondSentenceAsync(content);
        layOutPageBreakAt(content.doc, node, 6);
        const error = new Error('no');
        mockFollow.mockRejectedValueOnce(error);

        await service.remeasureAsync();

        expect(warn).toHaveBeenCalledWith('readAloudHighlight: page follow failed', error);
        expect(collectPageTurns()[1]).toEqual({
            startCfi: writeCfiAt(node, 4),
            endCfi: writeCfiAt(node, 8),
            length: 4,
            turns: [{ offset: 2, pageStartCfi: writeCfiAt(node, 6) }],
        });
    });

    it('does not draw the sentence again: the drawing follows the layout by itself', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([content]));
        await highlightSecondSentenceAsync(content);
        const drawings = content.overlayer!.add.mock.calls.length;
        content.overlayer!.remove.mockClear();

        await service.remeasureAsync();
        await flushAsync();

        // foliate redraws the overlayer on a relayout; the service adds nothing.
        expect(content.overlayer!.add).toHaveBeenCalledTimes(drawings);
        expect(content.overlayer!.remove).not.toHaveBeenCalled();
        expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
    });

    it('a page change after the relayout still draws a newly loaded document once, and answers nothing',
        async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            const reader = new FakeReader([content]);
            const foliateReaderRepository = reader.buildApi();
            const service = buildReadAloudServiceOverApi(foliateReaderRepository);
            await highlightSecondSentenceAsync(content);
            await service.remeasureAsync();

            const reloaded = createContent(THREE_SENTENCES_HTML);
            reader.loaded.push(reloaded);
            changePage(foliateReaderRepository);
            await flushAsync();
            changePage(foliateReaderRepository);
            await flushAsync();

            expect(readMarkedTexts(reloaded)).toEqual(['丁戊己。']);
            expect(collectPageTurns()).toHaveLength(2);
        });
});

/** A reader with a document of [SECTION_INDEX] in view and one of [OTHER_SECTION_INDEX] loaded. */
class VoiceReaderSetUp {
    constructor(
        readonly reader: FakeReader,
        readonly content: FakeLoadedContent<FakeOverlayer>,
        readonly other: FakeLoadedContent<FakeOverlayer>,
    ) {}
}

describe('ReadAloudService highlighting — the section the voice reads', () => {
    /** The reader of {@link VoiceReaderSetUp}, and the service over it. */
    function setUp(): VoiceReaderSetUp {
        const content = createContent(THREE_SENTENCES_HTML);
        const other = createContent(THREE_SENTENCES_HTML, OTHER_SECTION_INDEX);
        const reader = new FakeReader([content, other]);
        buildReadAloudServiceOverReader(reader);
        return new VoiceReaderSetUp(reader, content, other);
    }

    /** Highlights the first sentence of [content], the section it is a document of. */
    function highlightFirstSentence(content: FakeLoadedContent<FakeOverlayer>): void {
        const node = findFirstText(content.doc, '#a');
        sendHighlight(writeCfiAt(node, 0, content.index), writeCfiAt(node, 4, content.index));
    }

    it('each highlight tells the coordinator the section its sentence is in', async () => {
        const { reader, content, other } = setUp();

        highlightFirstSentence(content);
        await flushAsync();
        expect(reader.voice.followed).toEqual([SECTION_INDEX]);

        highlightFirstSentence(other);
        await flushAsync();
        expect(reader.voice.followed).toEqual([SECTION_INDEX, OTHER_SECTION_INDEX]);
        expect(reader.voice.releaseCount).toBe(0);
    });

    it.each<[string, (content: FakeLoadedContent<FakeOverlayer>, other: FakeLoadedContent<FakeOverlayer>) => void]>([
        ['an unreadable position', (content) => {
            sendHighlight(UNREADABLE_CFI, writeCfiAt(findFirstText(content.doc, '#a'), 4));
        }],
        ['positions in two sections', (content, other) => {
            sendHighlight(
                writeCfiAt(findFirstText(content.doc, '#a'), 4),
                writeCfiAt(findFirstText(other.doc, '#a'), 4, OTHER_SECTION_INDEX),
            );
        }],
        ['a malformed payload', () => {
            findHandler('readAloudHighlight')(null);
        }],
    ])('a highlight with %s tells the coordinator nothing: the voice stays in the section before',
        async (_, sendUnresolved) => {
            const { reader, content, other } = setUp();
            highlightFirstSentence(content);
            await flushAsync();

            sendUnresolved(content, other);
            await flushAsync();

            expect(reader.voice.followed).toEqual([SECTION_INDEX]);
            expect(reader.voice.releaseCount).toBe(0);
        });

    it('readAloudClearHighlight tells the coordinator read-aloud ended', async () => {
        const { reader, content } = setUp();
        highlightFirstSentence(content);
        await flushAsync();

        sendClear();
        await flushAsync();

        expect(reader.voice.releaseCount).toBe(1);
    });

    it('the clear before a new highlight does not tell the coordinator read-aloud ended', async () => {
        const { reader, content, other } = setUp();

        highlightFirstSentence(content);
        highlightFirstSentence(other);
        highlightFirstSentence(content);
        await flushAsync();

        expect(reader.voice.releaseCount).toBe(0);
    });

    it('with no message after a highlight, as when read-aloud is paused, the coordinator keeps the voice',
        async () => {
            const { reader, content } = setUp();

            highlightFirstSentence(content);
            await waitForPageTurnsAsync();
            await flushAsync();

            expect(reader.voice.followed).toEqual([SECTION_INDEX]);
            expect(reader.voice.releaseCount).toBe(0);
        });
});

describe('ReadAloudService highlighting marking a whole element', () => {
    /** Every element of [doc] that carries a class: painting puts none on the book's elements. */
    function findClassedElements(doc: Document): Element[] {
        return Array.from(doc.querySelectorAll('[class]'));
    }

    /** A sentence block, an element of two blocks (two sentences), and a last block. */
    const ELEMENT_HTML = '<p id="a">甲乙丙。</p><div id="e"><p id="e1">丁戊。</p><p id="e2">己庚。</p></div>'
        + '<p id="b">壬癸。</p>';

    beforeEach(() => {
        mockFollowAnchor.mockResolvedValue(undefined);
    });

    function sendElementHighlight(startCfi: string, endCfi: string, elementId: string): void {
        findHandler('readAloudHighlight')({ startCfi, endCfi, elementId });
    }

    /** Highlights the sentence of block [blockId] (its whole text node) as part of element [elementId]. */
    function highlightSentenceOf(doc: Document, blockId: string, elementId: string): void {
        const node = findFirstText(doc, `#${blockId}`);
        sendElementHighlight(writeCfiAt(node, 0), writeCfiAt(node, node.length), elementId);
    }

    /** Whether [content] shows the element [elementId] marked: its text, and only it, under the negative. */
    function isMarked(content: FakeLoadedContent<FakeOverlayer>, elementId: string): boolean {
        const elementText = content.doc.getElementById(elementId)!.textContent;
        const marked = readMarkedTexts(content);
        return marked.length === 1 && marked[0] === elementText;
    }

    /** The anchor the [call]th element follow was given. */
    function findFollowAnchor(call = 0): (doc: Document) => Range {
        return mockFollowAnchor.mock.calls[call][1];
    }

    it('marks the element in every loaded document of its section and in no other', async () => {
        const active = createContent(ELEMENT_HTML);
        const preloaded = createContent(ELEMENT_HTML);
        const other = createContent(ELEMENT_HTML, OTHER_SECTION_INDEX);
        buildReadAloudServiceOverReader(new FakeReader([active, preloaded, other]));

        highlightSentenceOf(active.doc, 'e1', 'e');
        await waitForPageTurnsAsync();

        expect([active, preloaded, other].map((content) => isMarked(content, 'e'))).toEqual([true, true, false]);
        expect([active, preloaded, other].map(readMarkedTexts)).toEqual([['丁戊。己庚。'], ['丁戊。己庚。'], []]);
        expect(findClassedElements(active.doc)).toEqual([]);
    });

    it('marks the element\'s text as the negative, as a sentence is, and not its ruby reading',
        async () => {
            const content = createContent('<p id="a">甲乙丙。</p><div id="r"><p id="r1">丁<ruby>戊<rt>ぼ</rt></ruby>。</p></div>');
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const sentence = findFirstText(content.doc, '#a');

            highlightSentenceOf(content.doc, 'r1', 'r');
            await waitForPageTurnsAsync();
            const [elementMark] = findReadAloudMarks(content);
            const elementGroup = elementMark.draw(elementMark.range.getClientRects(), elementMark.options);
            const elementTexts = readMarkedTexts(content);
            sendHighlight(writeCfiAt(sentence, 0), writeCfiAt(sentence, 4));
            await waitForPageTurnsAsync(2);
            const [sentenceMark] = findReadAloudMarks(content);
            const sentenceGroup = sentenceMark.draw(sentenceMark.range.getClientRects(), sentenceMark.options);

            expect(elementTexts).toEqual(['丁戊。']);
            expect(readMarkedTexts(content)).toEqual(['甲乙丙。']);
            expect([elementGroup, sentenceGroup].map((group) => [isFilledWhite(group), readBlendMode(group)]))
                .toEqual([[true, 'difference'], [true, 'difference']]);
            expect(findClassedElements(content.doc)).toEqual([]);
        });

    it('answers with the turns of the element\'s read text over its blocks and the sentence\'s positions',
        async () => {
            const content = createContent(ELEMENT_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const first = findFirstText(content.doc, '#e1');
            const second = findFirstText(content.doc, '#e2');
            layOutPages(content.doc, (node) => (node === second ? 1 : 0));

            highlightSentenceOf(content.doc, 'e1', 'e');

            expect(await waitForPageTurnsAsync()).toEqual([{
                startCfi: writeCfiAt(first, 0),
                endCfi: writeCfiAt(first, 3),
                length: 6,
                turns: [{ offset: 3, pageStartCfi: writeCfiAt(second, 0) }],
            }]);
        });

    it('brings the page to the element\'s first character, in its section', async () => {
        const content = createContent(ELEMENT_HTML);
        buildReadAloudServiceOverReader(new FakeReader([content]));

        highlightSentenceOf(content.doc, 'e2', 'e');
        await waitForPageTurnsAsync();

        expect(mockFollow).not.toHaveBeenCalled();
        expect(mockFollowAnchor).toHaveBeenCalledTimes(1);
        expect(mockFollowAnchor.mock.calls[0][0]).toBe(SECTION_INDEX);
        expect(findFollowAnchor()(content.doc).toString()).toBe('丁');
    });

    it('passes over white space to the first character, and takes an element with no text whole', async () => {
        const content = createContent('<p id="w">  <b> </b>甲乙。</p><p id="pic"><img src="x.png"></p>');
        buildReadAloudServiceOverReader(new FakeReader([content]));

        highlightSentenceOf(content.doc, 'w', 'w');
        await waitForPageTurnsAsync();
        highlightSentenceOf(content.doc, 'w', 'pic');
        await waitForPageTurnsAsync(2);

        const picture = content.doc.getElementById('pic')!;
        const whole = findFollowAnchor(1)(content.doc);
        expect(findFollowAnchor(0)(content.doc).toString()).toBe('甲');
        expect(whole.startContainer).toBe(picture.parentNode);
        expect(whole.endOffset - whole.startOffset).toBe(1);
        expect(whole.cloneContents().firstChild).toEqual(picture);
    });

    it('keeps the mark and the page for another sentence of the element, and answers that sentence',
        async () => {
            const content = createContent(ELEMENT_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            highlightSentenceOf(content.doc, 'e1', 'e');
            await waitForPageTurnsAsync();
            const [markBefore] = findReadAloudMarks(content);

            highlightSentenceOf(content.doc, 'e2', 'e');
            const answers = await waitForPageTurnsAsync(2);

            const second = findFirstText(content.doc, '#e2');
            expect(answers[1]).toEqual(expect.objectContaining({
                startCfi: writeCfiAt(second, 0), endCfi: writeCfiAt(second, 3), length: 6,
            }));
            expect(mockFollowAnchor).toHaveBeenCalledTimes(1);
            expect(findReadAloudMarks(content)).toEqual([markBefore]);
            expect(isMarked(content, 'e')).toBe(true);
        });

    it('waits for the page still moving to the element, and only the later sentence answers', async () => {
        const content = createContent(ELEMENT_HTML);
        buildReadAloudServiceOverReader(new FakeReader([content]));
        let land: () => void = () => undefined;
        mockFollowAnchor.mockReturnValueOnce(new Promise<void>((resolve) => { land = resolve; }));

        highlightSentenceOf(content.doc, 'e1', 'e');
        highlightSentenceOf(content.doc, 'e2', 'e');
        await flushAsync();
        expect(collectPageTurns()).toEqual([]);

        land();
        await waitForPageTurnsAsync();
        await flushAsync();

        const second = findFirstText(content.doc, '#e2');
        expect(collectPageTurns().map(({ startCfi }) => startCfi)).toEqual([writeCfiAt(second, 0)]);
        expect(mockFollowAnchor).toHaveBeenCalledTimes(1);
    });

    it('brings the page back to the start of a sentence without an element sent again, and answers it again',
        async () => {
            const content = createContent(THREE_SENTENCES_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#a');

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            await waitForPageTurnsAsync();
            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            const answers = await waitForPageTurnsAsync(2);

            expect(mockFollow.mock.calls).toEqual([[writeCfiAt(node, 4)], [writeCfiAt(node, 4)]]);
            expect(answers.map(({ startCfi }) => startCfi)).toEqual([writeCfiAt(node, 4), writeCfiAt(node, 4)]);
            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
        });

    it('leaves the page where it is for the same sentence of the element sent again, and answers it again',
        async () => {
            const content = createContent(ELEMENT_HTML);
            buildReadAloudServiceOverReader(new FakeReader([content]));

            highlightSentenceOf(content.doc, 'e1', 'e');
            await waitForPageTurnsAsync();
            highlightSentenceOf(content.doc, 'e1', 'e');
            const answers = await waitForPageTurnsAsync(2);

            const first = findFirstText(content.doc, '#e1');
            expect(answers.map(({ startCfi }) => startCfi)).toEqual([writeCfiAt(first, 0), writeCfiAt(first, 0)]);
            expect(mockFollowAnchor).toHaveBeenCalledTimes(1);
            expect(isMarked(content, 'e')).toBe(true);
        });

    it('moves the mark to another element', async () => {
        const content = createContent(ELEMENT_HTML);
        buildReadAloudServiceOverReader(new FakeReader([content]));

        highlightSentenceOf(content.doc, 'e1', 'e');
        highlightSentenceOf(content.doc, 'b', 'b');
        await waitForPageTurnsAsync(1);
        await flushAsync();

        expect([isMarked(content, 'e'), isMarked(content, 'b')]).toEqual([false, true]);
        expect(mockFollowAnchor).toHaveBeenCalledTimes(2);
    });

    it('moves the mark and the page to an element of the same id in another section', async () => {
        const content = createContent(ELEMENT_HTML);
        const other = createContent(ELEMENT_HTML, OTHER_SECTION_INDEX);
        const reader = new FakeReader([content, other]);
        buildReadAloudServiceOverReader(reader);
        highlightSentenceOf(content.doc, 'e1', 'e');
        await waitForPageTurnsAsync();

        const node = findFirstText(other.doc, '#e1');
        sendElementHighlight(
            writeCfiAt(node, 0, OTHER_SECTION_INDEX),
            writeCfiAt(node, node.length, OTHER_SECTION_INDEX),
            'e',
        );
        await flushAsync();

        expect([isMarked(content, 'e'), isMarked(other, 'e')]).toEqual([false, true]);
        expect(mockFollowAnchor.mock.calls.map(([index]) => index)).toEqual([SECTION_INDEX, OTHER_SECTION_INDEX]);
        expect(reader.voice.followed).toEqual([SECTION_INDEX, OTHER_SECTION_INDEX]);
    });

    it('a sentence without an element marks and measures its own text, though an element has the id "null"',
        async () => {
            // `getElementById(null)` looks for the id "null".
            const content = createContent('<p id="null">甲乙丙。丁戊己。</p>');
            buildReadAloudServiceOverReader(new FakeReader([content]));
            const node = findFirstText(content.doc, '#null');

            sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
            const [answer] = await waitForPageTurnsAsync();

            expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
            expect(answer.length).toBe(4);
        });

    it('a sentence after an element removes the element mark and draws the sentence', async () => {
        const content = createContent(ELEMENT_HTML);
        buildReadAloudServiceOverReader(new FakeReader([content]));
        const node = findFirstText(content.doc, '#a');

        highlightSentenceOf(content.doc, 'e1', 'e');
        sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 4));
        await waitForPageTurnsAsync();

        expect(isMarked(content, 'e')).toBe(false);
        expect(readMarkedTexts(content)).toEqual(['甲乙丙。']);
    });

    it('an element after a sentence removes the sentence drawn', async () => {
        const content = createContent(ELEMENT_HTML);
        buildReadAloudServiceOverReader(new FakeReader([content]));
        const node = findFirstText(content.doc, '#a');

        sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 4));
        highlightSentenceOf(content.doc, 'e1', 'e');
        await waitForPageTurnsAsync();

        expect(readMarkedTexts(content)).toEqual(['丁戊。己庚。']);
        expect(isMarked(content, 'e')).toBe(true);
    });

    it('readAloudClearHighlight removes the element mark from every document', async () => {
        const active = createContent(ELEMENT_HTML);
        const preloaded = createContent(ELEMENT_HTML);
        buildReadAloudServiceOverReader(new FakeReader([active, preloaded]));
        highlightSentenceOf(active.doc, 'e1', 'e');
        await waitForPageTurnsAsync();

        sendClear();

        expect([active, preloaded].map((content) => isMarked(content, 'e'))).toEqual([false, false]);
    });

    it('marks the element in a document of its section the page move loaded', async () => {
        const other = createContent(ELEMENT_HTML, OTHER_SECTION_INDEX);
        const content = createContent(ELEMENT_HTML);
        const reader = new FakeReader([other]);
        const foliateReaderRepository = reader.buildApi();
        buildReadAloudServiceOverApi(foliateReaderRepository);
        mockFollowAnchor.mockImplementationOnce(async () => {
            reader.loaded.push(content);
            reader.active = content;
            changePage(foliateReaderRepository);
        });

        highlightSentenceOf(content.doc, 'e1', 'e');
        const [answer] = await waitForPageTurnsAsync();

        expect(isMarked(content, 'e')).toBe(true);
        expect(isMarked(other, 'e')).toBe(false);
        expect(answer.length).toBe(6);
    });

    it('with an id the document lacks, marks the sentence itself and follows and measures it', async () => {
        const content = createContent(ELEMENT_HTML);
        buildReadAloudServiceOverReader(new FakeReader([content]));
        const node = findFirstText(content.doc, '#a');

        sendElementHighlight(writeCfiAt(node, 1), writeCfiAt(node, 4), 'missing');
        const [answer] = await waitForPageTurnsAsync();

        const start = findFollowAnchor()(content.doc);
        expect([start.startContainer, start.startOffset]).toEqual([node, 1]);
        expect(answer.length).toBe(3);
        expect(content.doc.querySelectorAll(`.${READ_ALOUD_LAYER_NAME}`)).toHaveLength(0);
        // The element's range falls back to the sentence's, which the negative marks.
        expect(readMarkedTexts(content)).toEqual(['乙丙。']);
    });

    it('once a relayout settled, follows the element again and measures it again', async () => {
        const content = createContent(ELEMENT_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([content]));
        const second = findFirstText(content.doc, '#e2');
        const prototype = findRangePrototype(content.doc);
        const { getClientRects, getBoundingClientRect } = prototype;
        layOutPages(content.doc, () => 0);
        highlightSentenceOf(content.doc, 'e1', 'e');
        await waitForPageTurnsAsync();

        layOutPages(content.doc, (node) => (node === second ? 1 : 0));
        await service.remeasureAsync();
        // The mark is read with the characters where the fake layout puts them.
        Object.assign(prototype, { getClientRects, getBoundingClientRect });

        expect(mockFollowAnchor).toHaveBeenCalledTimes(2);
        expect(collectPageTurns().map(({ turns }) => turns)).toEqual([
            [],
            [{ offset: 3, pageStartCfi: writeCfiAt(second, 0) }],
        ]);
        expect(isMarked(content, 'e')).toBe(true);
    });
});

describe('ReadAloudService highlighting — a voice that starts inside the sentence', () => {
    /** 甲乙丙。丁戊己。 with 己。 on the next page, where the voice starts; highlighted, and answered. */
    async function readFromNextPageAsync(content: FakeLoadedContent<FakeOverlayer>): Promise<Text> {
        const node = findFirstText(content.doc, '#a');
        layOutPageBreakAt(content.doc, node, 6);
        findHandler('readAloudHighlight')({
            startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), readFromCfi: writeCfiAt(node, 6),
        });
        await waitForPageTurnsAsync();
        return node;
    }

    it('brings the page to where the voice starts, never to the start, and measures the whole sentence', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        buildReadAloudServiceOverReader(new FakeReader([content]));

        const node = await readFromNextPageAsync(content);

        expect(mockFollow.mock.calls).toEqual([[writeCfiAt(node, 6)]]);
        expect(collectPageTurns()).toEqual([{
            startCfi: writeCfiAt(node, 4),
            endCfi: writeCfiAt(node, 8),
            length: 4,
            turns: [{ offset: 2, pageStartCfi: writeCfiAt(node, 6) }],
        }]);
    });

    it('marks the whole sentence', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        buildReadAloudServiceOverReader(new FakeReader([content]));
        const node = findFirstText(content.doc, '#a');

        findHandler('readAloudHighlight')({
            startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), readFromCfi: writeCfiAt(node, 6),
        });
        await waitForPageTurnsAsync();

        expect(readMarkedTexts(content)).toEqual(['丁戊己。']);
    });

    it('brings the page there with an element marked too', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        buildReadAloudServiceOverReader(new FakeReader([content]));
        const node = findFirstText(content.doc, '#a');

        findHandler('readAloudHighlight')({
            startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), readFromCfi: writeCfiAt(node, 6), elementId: 'a',
        });
        await waitForPageTurnsAsync();

        expect(mockFollow.mock.calls).toEqual([[writeCfiAt(node, 6)]]);
        expect(mockFollowAnchor).not.toHaveBeenCalled();
    });

    it('is brought back there once a relayout settled', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([content]));
        const node = await readFromNextPageAsync(content);
        mockFollow.mockClear();

        await service.remeasureAsync();

        expect(mockFollow.mock.calls).toEqual([[writeCfiAt(node, 6)]]);
    });

    it('the element marked read again from its head: a relayout brings the page to its start', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([content]));
        const node = findFirstText(content.doc, '#a');
        const highlight = { startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), elementId: 'a' };
        findHandler('readAloudHighlight')({ ...highlight, readFromCfi: writeCfiAt(node, 6) });
        await waitForPageTurnsAsync();
        findHandler('readAloudHighlight')(highlight);
        await waitForPageTurnsAsync(2);
        mockFollow.mockClear();

        await service.remeasureAsync();

        expect(mockFollow).not.toHaveBeenCalled();
        expect(mockFollowAnchor).toHaveBeenCalledTimes(1);
    });

    it('the element marked read again from partway: a relayout brings the page there', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([content]));
        const node = findFirstText(content.doc, '#a');
        const highlight = { startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), elementId: 'a' };
        findHandler('readAloudHighlight')(highlight);
        await waitForPageTurnsAsync();
        findHandler('readAloudHighlight')({ ...highlight, readFromCfi: writeCfiAt(node, 6) });
        await waitForPageTurnsAsync(2);
        expect(mockFollow).not.toHaveBeenCalled();

        await service.remeasureAsync();

        expect(mockFollow.mock.calls).toEqual([[writeCfiAt(node, 6)]]);
    });

    it('once followed to a later place, is brought back to that after a relayout; the next sentence to its start', async () => {
        const content = createContent(THREE_SENTENCES_HTML);
        const service = buildReadAloudServiceOverReader(new FakeReader([content]));
        const node = findFirstText(content.doc, '#a');
        sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 4));
        await waitForPageTurnsAsync();
        findHandler('narrationFollowCfi')({ cfi: writeCfiAt(node, 2) });
        await flushAsync();
        mockFollow.mockClear();

        await service.remeasureAsync();
        sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
        await waitForPageTurnsAsync(3);
        await service.remeasureAsync();

        expect(mockFollow.mock.calls).toEqual([
            [writeCfiAt(node, 2)], [writeCfiAt(node, 4)], [writeCfiAt(node, 4)],
        ]);
    });
});

describe('ReadAloudService highlighting — which pages look different', () => {
    /** The payload of every `pageMarksRepainted` message, as the JSON that crosses the bridge; null without one. */
    function collectRepaints(): unknown[] {
        return mockSend.mock.calls
            .filter((c: unknown[]) => c[0] === 'pageMarksRepainted')
            .map((c: unknown[]) => (c[1] === undefined ? null : JSON.parse(JSON.stringify(c[1]))));
    }

    /** The section of 甲乙丙。丁戊己。 with 己。 on page 2, and the first text node. */
    function openBrokenSection(): { content: FakeLoadedContent<FakeOverlayer>; reader: FakeReader; node: Text } {
        const content = createContent(THREE_SENTENCES_HTML);
        const reader = new FakeReader([content]);
        reader.isPageCountKnown = true;
        buildReadAloudServiceOverReader(reader);
        const node = findFirstText(content.doc, '#a');
        layOutPageBreakAt(content.doc, node, 6);
        return { content, reader, node };
    }

    const sectionCfi = buildSectionCfi(SECTION_INDEX);

    it('tells the pages a first mark is on, before the page moves', () => {
        const { node } = openBrokenSection();

        sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));

        expect(collectRepaints()).toEqual([{ sectionCfi, pages: [1, 2] }]);
    });

    it('tells once of the pages a mark left and those the next came to', () => {
        const { node } = openBrokenSection();
        sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 4));
        mockSend.mockClear();

        sendHighlight(writeCfiAt(node, 6), writeCfiAt(node, 8));

        expect(collectRepaints()).toEqual([{ sectionCfi, pages: [1, 2] }]);
    });

    it('tells the pages a cleared mark was on, once it is gone', () => {
        const { content, node } = openBrokenSection();
        sendHighlight(writeCfiAt(node, 4), writeCfiAt(node, 8));
        mockSend.mockReset();
        const marksWhenTold: number[] = [];
        mockSend.mockImplementation(() => marksWhenTold.push(findReadAloudMarks(content).length));

        sendClear();

        expect(collectRepaints()).toEqual([{ sectionCfi, pages: [1, 2] }]);
        expect(marksWhenTold).toEqual([0]);
        mockSend.mockReset();
    });

    it('tells the pages the mark left when the next position can\'t be read', () => {
        const { node } = openBrokenSection();
        sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 4));
        mockSend.mockClear();

        sendHighlight(UNREADABLE_CFI, UNREADABLE_CFI);

        expect(collectRepaints()).toEqual([{ sectionCfi, pages: [1] }]);
    });

    it('tells nothing when there is no mark to clear', () => {
        openBrokenSection();

        sendClear();
        sendHighlight(UNREADABLE_CFI, UNREADABLE_CFI);

        expect(collectRepaints()).toEqual([]);
    });

    it('tells nothing for another sentence of the element marked', async () => {
        const { node } = openBrokenSection();
        mockFollowAnchor.mockResolvedValue(undefined);
        const highlight = findHandler('readAloudHighlight');
        highlight({ startCfi: writeCfiAt(node, 0), endCfi: writeCfiAt(node, 4), elementId: 'a' });
        await waitForPageTurnsAsync();
        mockSend.mockClear();

        highlight({ startCfi: writeCfiAt(node, 4), endCfi: writeCfiAt(node, 8), elementId: 'a' });
        await waitForPageTurnsAsync();

        expect(collectRepaints()).toEqual([]);
    });

    it('names no page when the pages can\'t be told', () => {
        const { reader, node } = openBrokenSection();
        reader.isPageCountKnown = false;

        sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 4));

        expect(collectRepaints()).toEqual([null]);
    });

    it('names no page when the section is not laid out', () => {
        const { content, reader, node } = openBrokenSection();
        const [startCfi, endCfi] = [writeCfiAt(node, 0), writeCfiAt(node, 4)];
        reader.loaded.splice(reader.loaded.indexOf(content), 1);

        sendHighlight(startCfi, endCfi);

        expect(collectRepaints()).toEqual([null]);
    });

    it('names no page when the mark goes on to another section', () => {
        const { reader, node } = openBrokenSection();
        const other = createContent(THREE_SENTENCES_HTML, OTHER_SECTION_INDEX);
        reader.loaded.push(other);
        sendHighlight(writeCfiAt(node, 0), writeCfiAt(node, 4));
        mockSend.mockClear();

        const otherNode = findFirstText(other.doc, '#a');
        sendHighlight(writeCfiAt(otherNode, 0, OTHER_SECTION_INDEX), writeCfiAt(otherNode, 4, OTHER_SECTION_INDEX));

        expect(collectRepaints()).toEqual([null]);
    });
});
