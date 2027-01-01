import * as CFI from '@foliate/epubcfi.js';
import { buildBookTextDocumentRepository, buildBookTextBlockDataSource } from '../../../../support/CoreParts';

import type { ReadAloudSentencesEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSentencesEntity';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { buildReadAloudServiceReading } from '../../../../support/ReadAloudServiceBuilder';
import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { BookTextBlockDataSource } from '@src/core/book-text/data/data_sources/BookTextBlockDataSource';
import type { BookTextReadingEntity } from '@src/core/book-text/domain/entities/BookTextReadingEntity';
import { cutSentences } from '../../../../support/ReadAloudRawSections';
import { SharedSignalEntity } from '@src/core/shared/domain/entities/SharedSignalEntity';
import { buildFoliateCfiAt, buildSectionCfi } from '../../../../support/FoliateCfi';
import { UNLINKED_BOOK } from '../../../../support/LinkedBookFake';
import {
    FakeLaidOutSectionReaderRepository, FakeLinklessSpineBook, FakeSpineSection,
} from '../../../../support/FakeLaidOutSectionReaderRepository';
import {
    layOut, tearDownLayout, buildTextNode, type FakeSheet, FakeStyle,
} from '../../../../support/FakeLayout';

/**
 * `ReadAloudService` (`src/features/read-aloud/domain/services/ReadAloudService.ts`) serving
 * `readAloudSentences` and `readAloudSentenceBefore` on laid-out
 * section documents: which sentences, their text, and the CFI of their first
 * character and of the place after their last.
 *
 * Every expected CFI is written by foliate's own functions
 * (`foliateCfiAt`), never by hand, and every position the service is asked
 * about is resolved the way foliate's `View.resolveCFI` does for a book
 * without its own resolver.
 *
 * A tag in a test name names the behaviour it pins:
 * - the section is the one its href names; an unknown href is answered as failed.
 * - the read blocks are the ones `BookTextDocumentRepositoryImpl` judges.
 * - each block is split on its own: no sentence spans two blocks.
 * - startCfi is a sentence's first character, endCfi the place after its last.
 * - with no position (cfi null): the section's first sentences, readFromOffset 0.
 * - from a position: the sentence holding the first read character not
 *   before it; readFromOffset is that character's offset in the cleaned
 *   sentence text, in UTF-16 code units.
 * - nothing read after the position: an empty window at the section end.
 * - isSectionEnd: no sentence of the section follows the window's last.
 * - only the blocks the answer needs are split.
 * - a section with nothing to read: an empty window, not a failure.
 * - a section that cannot be laid out, or a position that cannot be
 *   resolved: answered as failed, with a warning.
 * - `readAloudSentenceBefore` at a position: the last sentence starting before it.
 * - `readAloudSentenceBefore` with no position: the section's last sentence.
 * - a malformed request: dropped with a warning, never answered.
 * - requests in flight are each answered under their own requestId.
 * - a sentence's text is the cleaned text a voice reads.
 */

/**
 * Builds the service over [foliateReaderRepository]. It registers its routes when built, and the
 * tests reach it through them.
 */
function buildReadAloudServiceOver(foliateReaderRepository: FakeLaidOutSectionReaderRepository): void {
    buildReadAloudServiceReading(flutterChannelDataSource, foliateReaderRepository as never, bookTextDocumentRepository);
}

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const mockRegister = flutterChannelDataSource.registerMock;
const mockSend = flutterChannelDataSource.sendMock;

/** The readable-text finder the service under test is built with; each case gets a fresh one. */
let bookTextDocumentRepository: BookTextDocumentRepositoryImpl;

/** The book's spine; a section's href is its file name. */
const SECTIONS = [
    new FakeSpineSection('OEBPS/ch0.xhtml'),
    new FakeSpineSection('OEBPS/ch1.xhtml'),
    new FakeSpineSection('OEBPS/ch2.xhtml'),
];

/** The section most tests read: its index in [SECTIONS] and its href. */
const INDEX = 1;
const HREF = 'OEBPS/ch1.xhtml';

/*
 * jsdom lays nothing out. Every style and rect read comes from `FakeLayout`,
 * which answers per node from this sheet.
 */
const sheet: FakeSheet = {
    gone: new FakeStyle({ display: 'none' }),
    invisible: new FakeStyle({ visibility: 'hidden' }),
};

/**
 * How many timer rounds {@link waitForReplyAsync} waits at most: a safety net far
 * past the slices a test's chapter is measured in, never the expected path.
 */
const ANSWER_ROUNDS_LIMIT = 10_000;

/** A section document laid out from [bodyHtml]. */
function layOutSectionDoc(bodyHtml: string): Document {
    return layOut(bodyHtml, sheet).doc;
}

/**
 * A reader API over [SECTIONS] whose `readLaidOutSectionAsync` hands a read
 * the document [layOutAsync] gives for the section, or rejects as it does.
 */
function buildFoliateReaderRepository(layOutAsync: (index: number) => Promise<Document>): FakeLaidOutSectionReaderRepository {
    return new FakeLaidOutSectionReaderRepository(new FakeLinklessSpineBook(SECTIONS), layOutAsync);
}

/** A reader API whose section [INDEX] is [doc]; every other section fails to lay out. */
function buildFoliateReaderRepositoryWith(doc: Document): FakeLaidOutSectionReaderRepository {
    return buildFoliateReaderRepository(async (index) => {
        if (index !== INDEX) {
            throw new Error('section could not be laid out');
        }
        return doc;
    });
}

/** Builds the service over [doc] as section [INDEX]. */
function serve(doc: Document): void {
    buildReadAloudServiceOver(buildFoliateReaderRepositoryWith(doc));
}

function findHandler(route: string): (data: unknown) => void {
    const call = mockRegister.mock.calls.find((c: unknown[]) => c[0] === route);
    return call?.[1] as (data: unknown) => void;
}

function askSentences(payload: unknown): void {
    findHandler('readAloudSentences')(payload);
}

function askSentenceBefore(payload: unknown): void {
    findHandler('readAloudSentenceBefore')(payload);
}

/** Each message sent on [route], as the JSON that crosses the bridge. */
function collectSent(route: string): any[] {
    return mockSend.mock.calls
        .filter((c: unknown[]) => c[0] === route)
        .map((c: unknown[]) => JSON.parse(JSON.stringify(c[1])));
}

const REPLY_ROUTES = ['readAloudSentences', 'readAloudSentenceBefore', 'readAloudSentencesFailed'];

/** Every reply that carries [requestId], on any of the three reply routes. */
function collectRepliesTo(requestId: string): ReadAloudSentReply[] {
    return REPLY_ROUTES.flatMap((route) => collectSent(route)
        .filter((data) => data?.requestId === requestId)
        .map((data) => new ReadAloudSentReply(route, data)));
}

/** A reply the service sent: its route and its data as JSON. */
class ReadAloudSentReply {
    constructor(readonly route: string, readonly data: any) {}
}

/** Waits for the one reply to [requestId]; fails when none or more than one comes. */
async function waitForReplyAsync(requestId: string): Promise<ReadAloudSentReply> {
    for (let round = 0; collectRepliesTo(requestId).length === 0 && round < ANSWER_ROUNDS_LIMIT; round++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
    const replies = collectRepliesTo(requestId);
    expect(replies).toHaveLength(1);
    return replies[0];
}

/** Lets every queued microtask and timer callback run, for a test asserting nothing came. */
async function flushAsync(): Promise<void> {
    for (let i = 0; i < 50; i++) {
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
    }
}

/** The data of the `readAloudSentences` reply to [requestId]. */
async function waitForSentencesAsync(requestId: string): Promise<ReadAloudSentencesEntity> {
    const reply = await waitForReplyAsync(requestId);
    expect(reply.route).toBe('readAloudSentences');
    return reply.data;
}

/** The data of the `readAloudSentenceBefore` reply to [requestId]. */
async function waitForSentenceBeforeAsync(requestId: string): Promise<any> {
    const reply = await waitForReplyAsync(requestId);
    expect(reply.route).toBe('readAloudSentenceBefore');
    return reply.data;
}

/** The CFI foliate writes for [offset] in [node] of section [INDEX]. */
function writeCfiAt(node: Node, offset: number): string {
    return buildFoliateCfiAt(buildSectionCfi(INDEX), node, offset);
}

/**
 * The CFI foliate writes for the range of section [INDEX] from [startOffset]
 * in [startNode] to [endOffset] in [endNode]: the form the reader reports a
 * page in, `epubcfi(parent,/start,/end)`.
 */
function writeRangeCfi(startNode: Node, startOffset: number, endNode: Node, endOffset: number): string {
    const range = startNode.ownerDocument!.createRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);
    return CFI.joinIndir(buildSectionCfi(INDEX), CFI.fromRange(range));
}

/**
 * A sentence as it crosses the bridge: [text], from the character at
 * [startOffset] of [startNode] to the place after the last, at [endOffset]
 * of [endNode].
 */
function buildWireSentence(
    text: string,
    startNode: Node,
    startOffset: number,
    endNode: Node,
    endOffset: number,
) {
    return { text, startCfi: writeCfiAt(startNode, startOffset), endCfi: writeCfiAt(endNode, endOffset), readings: [] };
}

/** A request for [count] sentences of section [INDEX] from its start. */
function buildRequestFromSectionStart(requestId: string, count: number) {
    return { requestId, sectionHref: HREF, cfi: null as string | null, count };
}

/** A request for [count] sentences of section [INDEX] from [cfi]. */
function buildRequestFromCfi(requestId: string, cfi: string, count: number) {
    return { requestId, sectionHref: HREF, cfi, count };
}

/** A request for the sentence of section [INDEX] before [cfi]; null asks for the last. */
function buildRequestBefore(requestId: string, cfi: string | null) {
    return { requestId, sectionHref: HREF, cfi };
}

/** A section whose one block holds two text nodes with no element between them. */
function layOutAdjacentTextNodesDoc(): Document {
    const doc = layOutSectionDoc('<p id="pair"></p><p>Third.</p>');
    doc.getElementById('pair')!.append(doc.createTextNode('他問。'), doc.createTextNode('我說。'));
    return doc;
}

/** The text node at [index] among [element]'s children. */
function findChildText(element: Element, index: number): Text {
    return element.childNodes[index] as Text;
}

let warn: jest.SpyInstance;

beforeEach(() => {
    // The readable-text finder is one per page; each case judges afresh.
    bookTextDocumentRepository = buildBookTextDocumentRepository();
    jest.clearAllMocks();
    warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
    jest.restoreAllMocks();
    tearDownLayout();
});

describe('ReadAloudService — readAloudSentences from the section start', () => {
    it('reads the named section, block by block, a sentence spanning several text nodes', async () => {
        const doc = layOutSectionDoc(
            '<h1>Chapter <b>One</b></h1>'
            + '<p>He <b>came</b> home. She <a href="#x">left</a> early.</p>',
        );
        const other = layOutSectionDoc('<p>Another section.</p>');
        buildReadAloudServiceOver(buildFoliateReaderRepository(async (index) => (index === INDEX ? doc : other)));

        askSentences(buildRequestFromSectionStart('r-1', 10));

        expect(await waitForSentencesAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentences: [
                buildWireSentence('Chapter One', buildTextNode(doc, 'Chapter '), 0, buildTextNode(doc, 'One'), 3),
                buildWireSentence('He came home.', buildTextNode(doc, 'He '), 0, buildTextNode(doc, ' home. She '), 6),
                buildWireSentence('She left early.', buildTextNode(doc, ' home. She '), 7, buildTextNode(doc, ' early.'), 7),
            ],
            readFromOffset: 0,
            isSectionStart: true,
            isSectionEnd: true,
        });
    });

    it('cuts two sentences of one text node where the first ends and the second starts', async () => {
        const doc = layOutSectionDoc('<p>他問。我說。</p>');
        serve(doc);
        const node = buildTextNode(doc, '他問。我說。');

        askSentences(buildRequestFromSectionStart('r-1', 10));

        const { sentences } = await waitForSentencesAsync('r-1');
        expect(sentences).toStrictEqual([
            buildWireSentence('他問。', node, 0, node, 3),
            buildWireSentence('我說。', node, 3, node, 6),
        ]);
        expect(sentences[0].endCfi).toBe(sentences[1].startCfi);
    });

    it('leaves hidden text out of a sentence and between sentences, and still points at the read characters', async () => {
        const doc = layOutSectionDoc(
            '<p>He <span class="gone">secretly </span>came. <span aria-hidden="true">Shh. </span>'
            + 'She <span class="invisible">really </span>left.</p>'
            + '<p><ruby>漢<rt>かん</rt></ruby>字を<ruby>読<rt>よ</rt></ruby>む。</p>',
        );
        serve(doc);

        askSentences(buildRequestFromSectionStart('r-1', 10));

        expect((await waitForSentencesAsync('r-1')).sentences).toStrictEqual([
            buildWireSentence('He came.', buildTextNode(doc, 'He '), 0, buildTextNode(doc, 'came. '), 5),
            buildWireSentence('She left.', buildTextNode(doc, 'She '), 0, buildTextNode(doc, 'left.'), 5),
            buildWireSentence('漢字を読む。', buildTextNode(doc, '漢'), 0, buildTextNode(doc, 'む。'), 2),
        ]);
    });

    it('drops a symbol-only first sentence and places the next one at its own characters', async () => {
        const doc = layOutSectionDoc('<p>……。He came.</p>');
        serve(doc);
        const node = buildTextNode(doc, '……。He came.');

        askSentences(buildRequestFromSectionStart('r-1', 10));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences).toStrictEqual([buildWireSentence('He came.', node, 3, node, 11)]);
        expect(reply.isSectionStart).toBe(true);
    });

    it('ends a sentence at a <br>, the next line starting at its first read character', async () => {
        const doc = layOutSectionDoc('<p>First line<br/>  Second line</p>');
        serve(doc);

        askSentences(buildRequestFromSectionStart('r-1', 10));

        expect((await waitForSentencesAsync('r-1')).sentences).toStrictEqual([
            buildWireSentence('First line', buildTextNode(doc, 'First line'), 0, buildTextNode(doc, 'First line'), 10),
            buildWireSentence('Second line', buildTextNode(doc, '  Second line'), 2, buildTextNode(doc, '  Second line'), 13),
        ]);
    });

    it('writes the end of one text node and the start of the next, with no element between, as one CFI', async () => {
        const doc = layOutAdjacentTextNodesDoc();
        serve(doc);
        const pair = doc.getElementById('pair')!;

        askSentences(buildRequestFromSectionStart('r-1', 2));

        expect((await waitForSentencesAsync('r-1')).sentences).toStrictEqual([
            buildWireSentence('他問。', findChildText(pair, 0), 0, findChildText(pair, 0), 3),
            buildWireSentence('我說。', findChildText(pair, 1), 0, findChildText(pair, 1), 3),
        ]);
        expect(writeCfiAt(findChildText(pair, 0), 3)).toBe(writeCfiAt(findChildText(pair, 1), 0));
    });

    it('a chapter of one sentence is both its start and its end', async () => {
        const doc = layOutSectionDoc('<p>Only one.</p>');
        serve(doc);
        const node = buildTextNode(doc, 'Only one.');

        askSentences(buildRequestFromSectionStart('r-1', 40));

        expect(await waitForSentencesAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentences: [buildWireSentence('Only one.', node, 0, node, 9)],
            readFromOffset: 0,
            isSectionStart: true,
            isSectionEnd: true,
        });
    });

    it.each<[string, number, string[], boolean]>([
        ['stops at count before the last sentence', 2, ['One.', 'Two.'], false],
        ['reaches the last sentence exactly at count', 3, ['One.', 'Two.', 'Three.'], true],
        ['gives what is left when count is larger', 5, ['One.', 'Two.', 'Three.'], true],
    ])('%s', async (_, count, texts, isSectionEnd) => {
        serve(layOutSectionDoc('<p>One. Two.</p><p>Three.</p>'));

        askSentences(buildRequestFromSectionStart('r-1', count));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences.map((sentence) => sentence.text)).toEqual(texts);
        expect(reply.isSectionEnd).toBe(isSectionEnd);
    });

    it('the last sentence is the section end though a symbol-only block follows it', async () => {
        serve(layOutSectionDoc('<p>One.</p><p>Two.</p><p>◇◆◇</p>'));

        askSentences(buildRequestFromSectionStart('r-1', 2));

        expect((await waitForSentencesAsync('r-1')).isSectionEnd).toBe(true);
    });

    it.each<[string, string]>([
        ['an empty body', '<div></div>'],
        ['only hidden and symbol-only text', '<p class="gone">Hidden.</p><p aria-hidden="true">Also.</p><p>◇◆◇</p>'],
    ])('answers a chapter with %s as an empty end, not a failure', async (_, bodyHtml) => {
        serve(layOutSectionDoc(bodyHtml));

        askSentences(buildRequestFromSectionStart('r-1', 40));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences).toEqual([]);
        expect(reply.isSectionEnd).toBe(true);
    });
});

describe('ReadAloudService — readAloudSentences from a position', () => {
    it('starts with the sentence a mid-sentence position falls in, readFromOffset at that character', async () => {
        const doc = layOutSectionDoc('<p>First.</p><p>He <b>came</b> home. Then more.</p>');
        serve(doc);
        const tail = buildTextNode(doc, ' home. Then more.');

        // The "o" of "home": the tenth character of "He came home.".
        askSentences(buildRequestFromCfi('r-1', writeCfiAt(tail, 2), 1));

        expect(await waitForSentencesAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentences: [buildWireSentence('He came home.', buildTextNode(doc, 'He '), 0, tail, 6)],
            readFromOffset: 9,
            isSectionStart: false,
            isSectionEnd: false,
        });
    });

    // The reader reports the page on screen as a range, and read-aloud asks
    // from it as it is: the range's start is the position.
    it('from a page\'s range CFI, starts where the range starts', async () => {
        const doc = layOutSectionDoc('<p>First.</p><p>He <b>came</b> home. Then more.</p><p>Last.</p>');
        serve(doc);
        const tail = buildTextNode(doc, ' home. Then more.');
        const page = writeRangeCfi(tail, 2, buildTextNode(doc, 'Last.'), 2);
        expect(page).toMatch(/^epubcfi\(.+,.+,.+\)$/);

        askSentences(buildRequestFromCfi('r-1', page, 1));

        expect(await waitForSentencesAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentences: [buildWireSentence('He came home.', buildTextNode(doc, 'He '), 0, tail, 6)],
            readFromOffset: 9,
            isSectionStart: false,
            isSectionEnd: false,
        });
    });

    it('counts readFromOffset in the cleaned sentence text', async () => {
        const doc = layOutSectionDoc('<p id="c">x</p>');
        const node = doc.getElementById('c')!.firstChild as Text;
        // U+0001 is cleaned away: "w" is the eighth character of the
        // block's text and the seventh of the sentence "Hello world.".
        node.data = 'Hello\u0001 world. Next.';
        serve(doc);

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(node, 7), 1));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences).toStrictEqual([buildWireSentence('Hello world.', node, 0, node, 13)]);
        expect(reply.readFromOffset).toBe(6);
    });

    // Each row puts a character the cleaning changes before "w", the seventh
    // character of the sentence "Hello world.".
    it.each<[string, string, number]>([
        ['a removed C1 control', 'Hello\u009F world. Next.', 7],
        ['a removed private-use character', 'Hello world. Next.', 7],
        ['a tab, read as a space', 'Hello\tworld. Next.', 6],
        ['U+0085, read as a space', 'Hello\u0085world. Next.', 6],
    ])('with %s before the position, counts readFromOffset in the cleaned sentence text', async (_, data, offset) => {
        const doc = layOutSectionDoc('<p id="c">x</p>');
        const node = doc.getElementById('c')!.firstChild as Text;
        node.data = data;
        serve(doc);

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(node, offset), 1));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences).toStrictEqual([
            buildWireSentence('Hello world.', node, 0, node, data.indexOf(' Next.')),
        ]);
        expect(reply.readFromOffset).toBe(6);
    });

    // "𠀋" is one character of two UTF-16 code units: the offset counts both.
    it.each<[string, number, number]>([
        ['at the astral character 𠀋', 3, 0],
        ['two characters after the astral character 𠀋', 6, 3],
    ])('%s, counts readFromOffset in UTF-16 code units', async (_, offset, readFromOffset) => {
        const doc = layOutSectionDoc('<p>他問。𠀋字說了。</p>');
        serve(doc);
        const node = buildTextNode(doc, '他問。𠀋字說了。');

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(node, offset), 1));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences).toStrictEqual([buildWireSentence('𠀋字說了。', node, 3, node, 9)]);
        expect(reply.readFromOffset).toBe(readFromOffset);
    });

    it('at a sentence start, starts with that sentence whole', async () => {
        const doc = layOutSectionDoc('<p>他問。我說。</p>');
        serve(doc);
        const node = buildTextNode(doc, '他問。我說。');

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(node, 3), 5));

        expect(await waitForSentencesAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentences: [buildWireSentence('我說。', node, 3, node, 6)],
            readFromOffset: 0,
            isSectionStart: false,
            isSectionEnd: true,
        });
    });

    it('at the start of the section\'s first sentence, the reply is the section start', async () => {
        const doc = layOutSectionDoc('<p>他問。我說。</p>');
        serve(doc);

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(buildTextNode(doc, '他問。我說。'), 0), 1));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.isSectionStart).toBe(true);
        expect(reply.readFromOffset).toBe(0);
    });

    // A fixed-layout page reports its place as the section's own CFI, with
    // no point inside the document: it reads as the section's start.
    it('from the section\'s own CFI, reads from the section start', async () => {
        const doc = layOutSectionDoc('<p>他問。我說。</p>');
        serve(doc);

        askSentences(buildRequestFromCfi('r-1', buildSectionCfi(INDEX), 1));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences.map((s) => s.text)).toStrictEqual(['他問。']);
        expect(reply.isSectionStart).toBe(true);
        expect(reply.readFromOffset).toBe(0);
    });

    it('from the section\'s own CFI in a section with nothing to read, gives an empty window, not a failure', async () => {
        const doc = layOutSectionDoc('<svg xmlns="http://www.w3.org/2000/svg"><text>1</text></svg>');
        serve(doc);

        askSentences(buildRequestFromCfi('r-1', buildSectionCfi(INDEX), 1));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences).toStrictEqual([]);
        expect(reply.isSectionEnd).toBe(true);
    });

    it('from the end of one text node, which reads as the start of the next, takes the next sentence whole', async () => {
        const doc = layOutAdjacentTextNodesDoc();
        serve(doc);
        const pair = doc.getElementById('pair')!;

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(findChildText(pair, 0), 3), 1));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences).toStrictEqual([
            buildWireSentence('我說。', findChildText(pair, 1), 0, findChildText(pair, 1), 3),
        ]);
        expect(reply.readFromOffset).toBe(0);
        expect(reply.isSectionStart).toBe(false);
    });

    it('between two blocks, starts with the next block\'s first sentence', async () => {
        const doc = layOutSectionDoc('<p>One.</p>\n<p>Two.</p>');
        serve(doc);
        const between = doc.body.childNodes[1];

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(between, 0), 1));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences).toStrictEqual([
            buildWireSentence('Two.', buildTextNode(doc, 'Two.'), 0, buildTextNode(doc, 'Two.'), 4),
        ]);
        expect(reply.readFromOffset).toBe(0);
        expect(reply.isSectionStart).toBe(false);
        expect(reply.isSectionEnd).toBe(true);
    });

    it('inside hidden text, starts at the first read character after it', async () => {
        const doc = layOutSectionDoc('<p>He <span class="gone">secretly </span>came home.</p>');
        serve(doc);

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(buildTextNode(doc, 'secretly '), 2), 1));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences).toStrictEqual([
            buildWireSentence('He came home.', buildTextNode(doc, 'He '), 0, buildTextNode(doc, 'came home.'), 10),
        ]);
        expect(reply.readFromOffset).toBe(3);
        expect(reply.isSectionStart).toBe(true);
    });

    it.each<[string, string, (doc: Document) => string]>([
        ['after the last character', '<p>One.</p><p>Two.</p>', (doc) => writeCfiAt(buildTextNode(doc, 'Two.'), 4)],
        ['with only a symbol-only block after it', '<p>One.</p><p>◇◆◇</p>', (doc) => writeCfiAt(buildTextNode(doc, 'One.'), 4)],
    ])('from a position %s, answers an empty end', async (_, bodyHtml, writeCfiIn) => {
        const doc = layOutSectionDoc(bodyHtml);
        serve(doc);

        askSentences(buildRequestFromCfi('r-1', writeCfiIn(doc), 3));

        expect(await waitForSentencesAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentences: [],
            readFromOffset: 0,
            isSectionStart: false,
            isSectionEnd: true,
        });
    });

    it('windows chained by the last endCfi skip and repeat nothing', async () => {
        const doc = layOutSectionDoc('<p>他問。我說。</p><p>Third.</p>');
        serve(doc);

        askSentences(buildRequestFromSectionStart('r-1', 1));
        const first = await waitForSentencesAsync('r-1');
        askSentences(buildRequestFromCfi('r-2', first.sentences[0].endCfi, 1));
        const second = await waitForSentencesAsync('r-2');
        askSentences(buildRequestFromCfi('r-3', second.sentences[0].endCfi, 1));
        const third = await waitForSentencesAsync('r-3');

        expect([first, second, third].map(({ sentences }) => sentences[0].text))
            .toEqual(['他問。', '我說。', 'Third.']);
        expect([first, second, third].map(({ readFromOffset }) => readFromOffset)).toEqual([0, 0, 0]);
        expect([first, second, third].map(({ isSectionStart }) => isSectionStart)).toEqual([true, false, false]);
        expect([first, second, third].map(({ isSectionEnd }) => isSectionEnd)).toEqual([false, false, true]);
    });
});

describe('ReadAloudService — reads only the blocks it needs', () => {
    /** Every block text read to be cut into sentences. */
    function collectSplitTexts(split: jest.SpyInstance): string[] {
        return split.mock.results.map((result) => (result.value as BookTextReadingEntity).text);
    }

    it('cuts no block after the window\'s last', async () => {
        serve(layOutSectionDoc('<p>One.</p><p>Two.</p><p>Three.</p><p>Four.</p><p>Five.</p>'));
        const split = jest.spyOn(BookTextBlockDataSource.prototype, 'readBlock');

        askSentences(buildRequestFromSectionStart('r-1', 2));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.isSectionEnd).toBe(false);
        expect(collectSplitTexts(split)).toEqual(expect.arrayContaining(['One.', 'Two.']));
        expect(collectSplitTexts(split)).not.toContain('Four.');
        expect(collectSplitTexts(split)).not.toContain('Five.');
    });

    it('looks past blocks with no sentence only as far as the next block that has one', async () => {
        serve(layOutSectionDoc('<p>One.</p><p>Two.</p><p>◇◆◇</p><p>Three.</p><p>Four.</p>'));
        const split = jest.spyOn(BookTextBlockDataSource.prototype, 'readBlock');

        askSentences(buildRequestFromSectionStart('r-1', 2));

        expect((await waitForSentencesAsync('r-1')).isSectionEnd).toBe(false);
        expect(collectSplitTexts(split)).not.toContain('Four.');
    });

    it('from a position, cuts no block after the window\'s last either', async () => {
        const doc = layOutSectionDoc('<p>One.</p><p>Two.</p><p>Three.</p><p>Four.</p><p>Five.</p><p>Six.</p>');
        serve(doc);
        const split = jest.spyOn(BookTextBlockDataSource.prototype, 'readBlock');

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(buildTextNode(doc, 'Three.'), 0), 1));

        expect((await waitForSentencesAsync('r-1')).sentences).toHaveLength(1);
        expect(collectSplitTexts(split)).not.toContain('Five.');
        expect(collectSplitTexts(split)).not.toContain('Six.');
    });
});

describe('ReadAloudService — readAloudSentenceBefore', () => {
    it('before a sentence start, gives the sentence ending there', async () => {
        const doc = layOutSectionDoc('<p>他問。我說。</p><p>Third.</p>');
        serve(doc);
        const node = buildTextNode(doc, '他問。我說。');

        askSentenceBefore(buildRequestBefore('r-1', writeCfiAt(node, 3)));
        askSentenceBefore(buildRequestBefore('r-2', writeCfiAt(buildTextNode(doc, 'Third.'), 0)));

        expect(await waitForSentenceBeforeAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentence: buildWireSentence('他問。', node, 0, node, 3),
            isSectionStart: true,
        });
        expect(await waitForSentenceBeforeAsync('r-2')).toStrictEqual({
            requestId: 'r-2',
            sentence: buildWireSentence('我說。', node, 3, node, 6),
            isSectionStart: false,
        });
    });

    it('before a position inside a sentence, gives the sentence that straddles it', async () => {
        const doc = layOutSectionDoc('<p>他問。我說。</p>');
        serve(doc);
        const node = buildTextNode(doc, '他問。我說。');

        askSentenceBefore(buildRequestBefore('r-1', writeCfiAt(node, 4)));

        expect(await waitForSentenceBeforeAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentence: buildWireSentence('我說。', node, 3, node, 6),
            isSectionStart: false,
        });
    });

    it('before the next text node\'s start, which reads as the end of the one before, gives the sentence ending there', async () => {
        const doc = layOutAdjacentTextNodesDoc();
        serve(doc);
        const pair = doc.getElementById('pair')!;

        askSentenceBefore(buildRequestBefore('r-1', writeCfiAt(findChildText(pair, 1), 0)));

        expect((await waitForSentenceBeforeAsync('r-1')).sentence).toStrictEqual(
            buildWireSentence('他問。', findChildText(pair, 0), 0, findChildText(pair, 0), 3),
        );
    });

    it('before the section\'s first sentence, gives none', async () => {
        const doc = layOutSectionDoc('<p>他問。我說。</p>');
        serve(doc);

        askSentenceBefore(buildRequestBefore('r-1', writeCfiAt(buildTextNode(doc, '他問。我說。'), 0)));

        expect(await waitForSentenceBeforeAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentence: null,
            isSectionStart: false,
        });
    });

    it('with no position, gives the section\'s last sentence', async () => {
        const doc = layOutSectionDoc('<p>他問。我說。</p><p>Third.</p><p>◇◆◇</p>');
        serve(doc);
        const third = buildTextNode(doc, 'Third.');

        askSentenceBefore(buildRequestBefore('r-1', null));

        expect(await waitForSentenceBeforeAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentence: buildWireSentence('Third.', third, 0, third, 6),
            isSectionStart: false,
        });
    });

    it('with no position in a chapter of one sentence, gives it as the section start', async () => {
        const doc = layOutSectionDoc('<p>Only one.</p>');
        serve(doc);
        const node = buildTextNode(doc, 'Only one.');

        askSentenceBefore(buildRequestBefore('r-1', null));

        expect(await waitForSentenceBeforeAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentence: buildWireSentence('Only one.', node, 0, node, 9),
            isSectionStart: true,
        });
    });

    it('with no position in a chapter with no sentence, gives none', async () => {
        serve(layOutSectionDoc('<p class="gone">Hidden.</p><p>◇◆◇</p>'));

        askSentenceBefore(buildRequestBefore('r-1', null));

        expect(await waitForSentenceBeforeAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentence: null,
            isSectionStart: false,
        });
    });
});

describe('ReadAloudService — failures and malformed requests', () => {
    /** Makes reading any block to cut it throw [programmingError]. */
    function failSplitWith(programmingError: TypeError): void {
        jest.spyOn(BookTextBlockDataSource.prototype, 'readBlock').mockImplementation(() => {
            throw programmingError;
        });
    }

    /** Makes judging a document's read blocks reject with [programmingError]. */
    function failJudgingWith(programmingError: TypeError): void {
        jest.spyOn(BookTextDocumentRepositoryImpl.prototype, 'listBlocksAsync').mockRejectedValue(programmingError);
    }

    it('answers a section href the book does not have as failed', async () => {
        serve(layOutSectionDoc('<p>One.</p>'));

        askSentences({ ...buildRequestFromSectionStart('r-1', 1), sectionHref: 'OEBPS/missing.xhtml' });

        const reply = await waitForReplyAsync('r-1');
        expect(reply.route).toBe('readAloudSentencesFailed');
        expect(reply.data).toStrictEqual({ requestId: 'r-1' });
    });

    it.each<[string, (requestId: string) => unknown]>([
        ['readAloudSentences', (requestId) => buildRequestFromSectionStart(requestId, 1)],
        ['readAloudSentenceBefore', (requestId) => buildRequestBefore(requestId, null)],
    ])('answers %s on a section that cannot be laid out as failed, with a warning', async (route, buildRequest) => {
        buildReadAloudServiceOver(buildFoliateReaderRepository(async () => { throw new Error('section could not be laid out'); }));

        findHandler(route)(buildRequest('r-1'));

        const reply = await waitForReplyAsync('r-1');
        expect(reply.route).toBe('readAloudSentencesFailed');
        expect(reply.data).toStrictEqual({ requestId: 'r-1' });
        expect(warn).toHaveBeenCalled();
    });

    it.each<[string, (requestId: string) => unknown]>([
        ['readAloudSentences', (requestId) => buildRequestFromCfi(requestId, 'not-a-cfi', 1)],
        ['readAloudSentenceBefore', (requestId) => buildRequestBefore(requestId, 'not-a-cfi')],
    ])('answers %s with an unreadable position as failed, with a warning', async (route, buildRequest) => {
        serve(layOutSectionDoc('<p>One.</p>'));

        findHandler(route)(buildRequest('r-1'));

        const reply = await waitForReplyAsync('r-1');
        expect(reply.route).toBe('readAloudSentencesFailed');
        expect(reply.data).toStrictEqual({ requestId: 'r-1' });
        expect(warn).toHaveBeenCalled();
    });

    it.each<[string, (requestId: string) => unknown]>([
        ['readAloudSentences', (requestId) => buildRequestFromCfi(requestId, 'epubcfi(/6/4!/4/99/1:0)', 1)],
        ['readAloudSentenceBefore', (requestId) => buildRequestBefore(requestId, 'epubcfi(/6/4!/4/99/1:0)')],
    ])('answers %s with a well-formed position the laid-out document does not have as failed, with a warning', async (route, buildRequest) => {
        serve(layOutSectionDoc('<p>One.</p>'));

        findHandler(route)(buildRequest('r-1'));

        const reply = await waitForReplyAsync('r-1');
        expect(reply.route).toBe('readAloudSentencesFailed');
        expect(reply.data).toStrictEqual({ requestId: 'r-1' });
        expect(warn).toHaveBeenCalledWith(`${route}: section unreadable`, expect.anything());
    });

    it.each<[string, string, (requestId: string) => unknown, (programmingError: TypeError) => void]>([
        ['readAloudSentences', 'splitting a block', (requestId) => buildRequestFromSectionStart(requestId, 1), failSplitWith],
        ['readAloudSentenceBefore', 'splitting a block', (requestId) => buildRequestBefore(requestId, null), failSplitWith],
        ['readAloudSentences', 'judging the read blocks', (requestId) => buildRequestFromSectionStart(requestId, 1), failJudgingWith],
        ['readAloudSentenceBefore', 'judging the read blocks', (requestId) => buildRequestBefore(requestId, null), failJudgingWith],
    ])('a programming error while building the %s reply, in %s, is no failed section: nothing is sent, and it is logged as it was for Flutter to report', async (route, _, buildRequest, failWith) => {
        serve(layOutSectionDoc('<p>One.</p>'));
        const programmingError = new TypeError('a bug of our own');
        failWith(programmingError);
        // The handler drops the answer's promise, so the rejection is read off `console.error`, which `FlutterLogDataSource` reports.
        const logError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

        findHandler(route)(buildRequest('r-1'));
        await flushAsync();

        expect(logError).toHaveBeenCalledWith(programmingError);
        logError.mockRestore();
        expect(mockSend).not.toHaveBeenCalled();
        expect(warn).not.toHaveBeenCalled();
    });

    it.each<[string, string, unknown]>([
        ['readAloudSentences', 'a count of 0', { ...buildRequestFromSectionStart('r-1', 0) }],
        ['readAloudSentences', 'an empty requestId', { ...buildRequestFromSectionStart('', 1) }],
        ['readAloudSentences', 'a null payload', null],
        ['readAloudSentenceBefore', 'no cfi field', { requestId: 'r-1', sectionHref: HREF }],
        ['readAloudSentenceBefore', 'a string payload', 'r-1'],
    ])('drops a malformed %s request (%s) with a warning and no reply', async (route, _case, payload) => {
        serve(layOutSectionDoc('<p>One.</p>'));

        findHandler(route)(payload);
        await flushAsync();

        expect(mockSend).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith(`${route}: malformed payload`);
    });
});

describe('ReadAloudService — overlapping requests', () => {
    it('answers two requests in flight at once, each under its own requestId', async () => {
        const slow = layOutSectionDoc('<p>Slow section.</p>');
        const fast = layOutSectionDoc('<p>Fast section.</p>');
        const slowSectionSignal = new SharedSignalEntity();
        buildReadAloudServiceOver(buildFoliateReaderRepository(async (index) => {
            if (index === 0) {
                await slowSectionSignal.promise;
                return slow;
            }
            return fast;
        }));

        askSentences({ ...buildRequestFromSectionStart('r-slow', 1), sectionHref: 'OEBPS/ch0.xhtml' });
        askSentences({ ...buildRequestFromSectionStart('r-fast', 1), sectionHref: 'OEBPS/ch1.xhtml' });

        const fastReply = await waitForSentencesAsync('r-fast');
        expect(collectRepliesTo('r-slow')).toEqual([]);
        slowSectionSignal.resolve();
        const slowReply = await waitForSentencesAsync('r-slow');

        expect(fastReply.sentences.map((sentence) => sentence.text)).toEqual(['Fast section.']);
        expect(slowReply.sentences).toStrictEqual([{
            text: 'Slow section.',
            startCfi: buildFoliateCfiAt(buildSectionCfi(0), buildTextNode(slow, 'Slow section.'), 0),
            readings: [],
            endCfi: buildFoliateCfiAt(buildSectionCfi(0), buildTextNode(slow, 'Slow section.'), 13),
        }]);
    });
});

describe('ReadAloudService — the sentences are the ones the splitter cuts', () => {
    /**
     * Headings, two sentences in one text node, a sentence over three text
     * nodes, a symbol-only block, a quotation, hidden text and a line break.
     */
    const BODY = '<h1>第一章　出發</h1>'
        + '<p>他問。我說：「好。」然後<b>走了</b>。</p>'
        + '<p>◇◆◇</p>'
        + '<p>“Wait!” she said. He <span class="gone">quietly </span>left.</p>'
        + '<p>First line<br/>Second line</p>';

    /** What a voice sends for [BODY], sentence by sentence. */
    const SPLIT_SENTENCES = [
        '第一章 出發',
        '他問。',
        '我說：「好。」',
        '然後走了。',
        '“Wait!”',
        'she said.',
        'He left.',
        'First line',
        'Second line',
    ];

    it('windows chained by their last endCfi give, in order, exactly the sentences the splitter cuts', async () => {
        serve(layOutSectionDoc(BODY));

        const texts: string[] = [];
        let reply: ReadAloudSentencesEntity | null = null;
        for (let window = 0; reply === null || !reply.isSectionEnd; window++) {
            const requestId = `r-${window}`;
            askSentences(reply === null
                ? buildRequestFromSectionStart(requestId, 2)
                : buildRequestFromCfi(requestId, reply.sentences[reply.sentences.length - 1].endCfi, 2));
            reply = await waitForSentencesAsync(requestId);
            expect(reply.readFromOffset).toBe(0);
            texts.push(...reply.sentences.map((sentence) => sentence.text));
        }

        expect(texts).toEqual(SPLIT_SENTENCES);
    });

    it('the same sentences as the splitter cuts from each block\'s reading text', async () => {
        const doc = layOutSectionDoc(BODY);
        const blocks = await buildBookTextDocumentRepository().listBlocksAsync(doc, UNLINKED_BOOK, INDEX);
        const blockReader = buildBookTextBlockDataSource();

        const cut = blocks.flatMap(
            (block) => cutSentences(blockReader.readBlock(block).text).map(({ text }) => text),
        );

        expect(cut).toEqual(SPLIT_SENTENCES);
    });
});

describe('ReadAloudService — where a position falls among the sentences', () => {
    it.each<[string, string, (node: Text) => number]>([
        ['in the blank between two sentences', '他問。 我說。', () => 3],
        ['inside a dropped symbol-only sentence', '他問。……。我說。', () => 4],
    ])('%s, starts with the next sentence whole', async (_, text, findOffsetIn) => {
        const doc = layOutSectionDoc(`<p>${text}</p>`);
        serve(doc);
        const node = buildTextNode(doc, text);

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(node, findOffsetIn(node)), 1));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences).toStrictEqual([
            buildWireSentence('我說。', node, text.length - 3, node, text.length),
        ]);
        expect(reply.readFromOffset).toBe(0);
        expect(reply.isSectionStart).toBe(false);
    });

    it('at a sentence\'s last character, starts with that sentence, readFromOffset at it', async () => {
        const doc = layOutSectionDoc('<p>他問。我說。</p>');
        serve(doc);
        const node = buildTextNode(doc, '他問。我說。');

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(node, 2), 1));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences).toStrictEqual([buildWireSentence('他問。', node, 0, node, 3)]);
        expect(reply.readFromOffset).toBe(2);
        expect(reply.isSectionStart).toBe(true);
    });

    it('inside a block\'s second sentence, readFromOffset counts from that sentence\'s start', async () => {
        const doc = layOutSectionDoc('<p>他問。我說。</p>');
        serve(doc);
        const node = buildTextNode(doc, '他問。我說。');

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(node, 4), 1));

        const reply = await waitForSentencesAsync('r-1');
        expect(reply.sentences).toStrictEqual([buildWireSentence('我說。', node, 3, node, 6)]);
        expect(reply.readFromOffset).toBe(1);
    });

    // A <br> ends a sentence inside its block, so the next line opens a
    // sentence of its own; any blank the source put before it is not read.
    it.each<[string, string, number]>([
        ['at its first character', 'Second line', 0],
        ['at the start of the blank before its first character', '  Second line', 0],
        ['inside the blank before its first character', '  Second line', 1],
    ])('at the line after a <br>, %s, starts with that line\'s sentence whole', async (_, line, offset) => {
        const doc = layOutSectionDoc(`<p>First line<br/>${line}</p>`);
        serve(doc);
        const node = buildTextNode(doc, line);

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(node, offset), 1));

        expect(await waitForSentencesAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentences: [buildWireSentence('Second line', node, line.length - 11, node, line.length)],
            readFromOffset: 0,
            isSectionStart: false,
            isSectionEnd: true,
        });
    });

    // The source indents a block's text with a line break and spaces that
    // are never read: a position there reads the block from its first sentence.
    it.each<[string, number]>([
        ['at the start of the indentation', 0],
        ['inside the indentation', 3],
        ['just before the first character', 4],
    ])('in the white space before a block\'s first character, %s, starts with that block\'s first sentence whole', async (_, offset) => {
        const indented = '\n    Indented text. More.';
        const doc = layOutSectionDoc(`<p>One.</p><p>${indented}</p>`);
        serve(doc);
        const node = buildTextNode(doc, indented);

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(node, offset), 1));

        expect(await waitForSentencesAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentences: [buildWireSentence('Indented text.', node, 5, node, 19)],
            readFromOffset: 0,
            isSectionStart: false,
            isSectionEnd: false,
        });
    });

    it('at the first character of a chapter of several blocks, starts with its first sentence', async () => {
        const doc = layOutSectionDoc('<p>One.</p><p>Two.</p>');
        serve(doc);
        const one = buildTextNode(doc, 'One.');

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(one, 0), 1));

        expect(await waitForSentencesAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentences: [buildWireSentence('One.', one, 0, one, 4)],
            readFromOffset: 0,
            isSectionStart: true,
            isSectionEnd: false,
        });
    });

    it('before a position in a dropped symbol-only sentence that opens a block, gives the last sentence of the block before', async () => {
        const doc = layOutSectionDoc('<p>One. Two.</p><p>……。Three.</p>');
        serve(doc);
        const first = buildTextNode(doc, 'One. Two.');

        askSentenceBefore(buildRequestBefore('r-1', writeCfiAt(buildTextNode(doc, '……。Three.'), 1)));

        expect(await waitForSentenceBeforeAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentence: buildWireSentence('Two.', first, 5, first, 9),
            isSectionStart: false,
        });
    });
});

describe('ReadAloudService — empty replies and unknown sections', () => {
    it('answers a chapter with no sentence from its start with readFromOffset 0, not the section start', async () => {
        serve(layOutSectionDoc('<p>◇◆◇</p>'));

        askSentences(buildRequestFromSectionStart('r-1', 40));

        expect(await waitForSentencesAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentences: [],
            readFromOffset: 0,
            isSectionStart: false,
            isSectionEnd: true,
        });
    });

    it.each<[string, (requestId: string) => unknown]>([
        ['readAloudSentences', (requestId) => ({ ...buildRequestFromSectionStart(requestId, 1), sectionHref: 'OEBPS/missing.xhtml' })],
        ['readAloudSentenceBefore', (requestId) => ({ ...buildRequestBefore(requestId, null), sectionHref: 'OEBPS/missing.xhtml' })],
    ])('answers %s for a section href the book does not have as failed, with a warning', async (route, buildRequest) => {
        const foliateReaderRepository = buildFoliateReaderRepositoryWith(layOutSectionDoc('<p>One.</p>'));
        buildReadAloudServiceOver(foliateReaderRepository);

        findHandler(route)(buildRequest('r-1'));

        const reply = await waitForReplyAsync('r-1');
        expect(reply.route).toBe('readAloudSentencesFailed');
        expect(reply.data).toStrictEqual({ requestId: 'r-1' });
        expect(warn).toHaveBeenCalledWith(`${route}: no section named by the href`);
        expect(foliateReaderRepository.readLaidOutSectionAsync).not.toHaveBeenCalled();
    });

    it.each<[string, (requestId: string) => unknown]>([
        ['readAloudSentences', (requestId) => buildRequestFromSectionStart(requestId, 1)],
        ['readAloudSentenceBefore', (requestId) => buildRequestBefore(requestId, null)],
    ])('warns on %s that the section was unreadable, with the cause', async (route, buildRequest) => {
        const cause = new Error('section could not be laid out');
        buildReadAloudServiceOver(buildFoliateReaderRepository(async () => { throw cause; }));

        findHandler(route)(buildRequest('r-1'));
        await waitForReplyAsync('r-1');

        expect(warn).toHaveBeenCalledWith(`${route}: section unreadable`, cause);
    });

    it.each<[string, unknown]>([
        ['an empty', { ...buildRequestFromCfi('r-1', '', 1) }],
        ['no', { requestId: 'r-1', sectionHref: HREF, count: 1 }],
        ['a numeric', { ...buildRequestFromSectionStart('r-1', 1), cfi: 7 }],
    ])('drops a readAloudSentences request with %s cfi, with a warning and no reply', async (_, payload) => {
        const route = 'readAloudSentences';
        serve(layOutSectionDoc('<p>One.</p>'));

        findHandler(route)(payload);
        await flushAsync();

        expect(mockSend).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith(`${route}: malformed payload`);
    });
});

describe('ReadAloudService — looks back only as far as it needs', () => {
    /** Every block text read to be cut into sentences. */
    function collectSplitTexts(split: jest.SpyInstance): string[] {
        return split.mock.results.map((result) => (result.value as BookTextReadingEntity).text);
    }

    it('to tell the section start, cuts back only to the previous block that has a sentence', async () => {
        const doc = layOutSectionDoc('<p>One.</p><p>Two.</p><p>◇◆◇</p><p>Three.</p>');
        serve(doc);
        const split = jest.spyOn(BookTextBlockDataSource.prototype, 'readBlock');

        askSentences(buildRequestFromCfi('r-1', writeCfiAt(buildTextNode(doc, 'Three.'), 0), 1));

        expect((await waitForSentencesAsync('r-1')).isSectionStart).toBe(false);
        expect(collectSplitTexts(split)).toEqual(expect.arrayContaining(['Two.', '◇◆◇', 'Three.']));
        expect(collectSplitTexts(split)).not.toContain('One.');
    });

    it('for the section\'s last sentence, cuts back from the end only to the block before it that has one', async () => {
        serve(layOutSectionDoc('<p>One.</p><p>Two.</p><p>Three.</p><p>◇◆◇</p>'));
        const split = jest.spyOn(BookTextBlockDataSource.prototype, 'readBlock');

        askSentenceBefore(buildRequestBefore('r-1', null));

        expect((await waitForSentenceBeforeAsync('r-1')).sentence.text).toBe('Three.');
        expect(collectSplitTexts(split)).not.toContain('One.');
    });
});

describe('ReadAloudService — finding the block a position falls in', () => {
    /**
     * A section of [count] blocks of two sentences each, a line break between
     * every two, after a hidden paragraph and before another.
     */
    function layOutBlocksDoc(count: number): Document {
        const blocks = Array.from(
            { length: count },
            (_, index) => `<p>Block ${index} starts. Block ${index} ends.</p>`,
        );
        return layOutSectionDoc(['<p class="gone">Hidden before.</p>', ...blocks, '<p class="gone">Hidden after.</p>'].join('\n'));
    }

    /** The text node of block [index] of a {@link layOutBlocksDoc} section. */
    function findBlockText(doc: Document, index: number): Text {
        return doc.body.children[index + 1].firstChild as Text;
    }

    function writeFirstSentenceText(index: number): string {
        return `Block ${index} starts.`;
    }

    function writeSecondSentenceText(index: number): string {
        return `Block ${index} ends.`;
    }

    /**
     * What both requests answer at [cfi]: the first sentence from it and
     * its readFromOffset, and the sentence before it.
     */
    async function askBothAtAsync(requestId: string, cfi: string): Promise<string> {
        askSentences(buildRequestFromCfi(`${requestId}-from`, cfi, 1));
        const from = await waitForSentencesAsync(`${requestId}-from`);
        askSentenceBefore(buildRequestBefore(`${requestId}-before`, cfi));
        const { sentence } = await waitForSentenceBeforeAsync(`${requestId}-before`);
        return `from ${from.sentences[0]?.text ?? 'none'} at ${from.readFromOffset}, before ${sentence?.text ?? 'none'}`;
    }

    it.each([1, 2, 3, 8, 9])('in a section of %i blocks, answers a position in, on the edge of, between, before and after every block', async (count) => {
        const doc = layOutBlocksDoc(count);
        serve(doc);
        const hiddenBefore = buildTextNode(doc, 'Hidden before.');
        const hiddenAfter = buildTextNode(doc, 'Hidden after.');

        expect(`before the first block: ${await askBothAtAsync('first', writeCfiAt(hiddenBefore, 3))}`)
            .toBe(`before the first block: from ${writeFirstSentenceText(0)} at 0, before none`);
        for (let index = 0; index < count; index++) {
            const node = findBlockText(doc, index);
            const gapAfter = node.parentNode!.nextSibling!;
            const previousSecond = index > 0 ? writeSecondSentenceText(index - 1) : 'none';
            const nextFirst = index + 1 < count ? writeFirstSentenceText(index + 1) : 'none';
            const secondStart = node.data.indexOf(writeSecondSentenceText(index));

            expect(`block ${index} start: ${await askBothAtAsync(`${index}-start`, writeCfiAt(node, 0))}`)
                .toBe(`block ${index} start: from ${writeFirstSentenceText(index)} at 0, before ${previousSecond}`);
            expect(`block ${index} second character: ${await askBothAtAsync(`${index}-character`, writeCfiAt(node, 1))}`)
                .toBe(`block ${index} second character: from ${writeFirstSentenceText(index)} at 1, before ${writeFirstSentenceText(index)}`);
            expect(`block ${index} first sentence: ${await askBothAtAsync(`${index}-first`, writeCfiAt(node, 3))}`)
                .toBe(`block ${index} first sentence: from ${writeFirstSentenceText(index)} at 3, before ${writeFirstSentenceText(index)}`);
            expect(`block ${index} second sentence: ${await askBothAtAsync(`${index}-second`, writeCfiAt(node, secondStart + 2))}`)
                .toBe(`block ${index} second sentence: from ${writeSecondSentenceText(index)} at 2, before ${writeSecondSentenceText(index)}`);
            expect(`block ${index} end: ${await askBothAtAsync(`${index}-end`, writeCfiAt(node, node.length))}`)
                .toBe(`block ${index} end: from ${nextFirst} at 0, before ${writeSecondSentenceText(index)}`);
            expect(`after block ${index}: ${await askBothAtAsync(`${index}-gap`, writeCfiAt(gapAfter, 0))}`)
                .toBe(`after block ${index}: from ${nextFirst} at 0, before ${writeSecondSentenceText(index)}`);
        }
        expect(`after the last block: ${await askBothAtAsync('last', writeCfiAt(hiddenAfter, 3))}`)
            .toBe(`after the last block: from none at 0, before ${writeSecondSentenceText(count - 1)}`);
    });

    it('compares a position with as many places as the log of the section\'s blocks, not with every block before it', async () => {
        const count = 1000;
        const doc = layOutBlocksDoc(count);
        serve(doc);
        const cfi = writeCfiAt(findBlockText(doc, 700), 3);
        // Lays the section out and judges it before counting.
        askSentences(buildRequestFromSectionStart('r-0', 1));
        await waitForSentencesAsync('r-0');
        const comparePoint = jest.spyOn(doc.defaultView!.Range.prototype, 'comparePoint');

        askSentences(buildRequestFromCfi('r-1', cfi, 1));
        expect((await waitForSentencesAsync('r-1')).sentences[0].text).toBe(writeFirstSentenceText(700));
        const fromComparisons = comparePoint.mock.calls.length;
        comparePoint.mockClear();
        askSentenceBefore(buildRequestBefore('r-2', cfi));
        expect((await waitForSentenceBeforeAsync('r-2')).sentence.text).toBe(writeFirstSentenceText(700));
        const beforeComparisons = comparePoint.mock.calls.length;

        // Walking the blocks would compare 700 times. Halving takes about
        // log2 of the blocks, then of the block's sentences and of the
        // sentence's characters.
        const bound = 2 * Math.ceil(Math.log2(count)) + 10;
        expect(fromComparisons).toBeGreaterThan(0);
        expect(fromComparisons).toBeLessThanOrEqual(bound);
        expect(beforeComparisons).toBeGreaterThan(0);
        expect(beforeComparisons).toBeLessThanOrEqual(bound);
    });
});

/*
 * Whether a chapter has a sentence to read is how Dart tells a chapter with
 * text from one without: it asks for one sentence from the start and turns
 * past a chapter whose reply has none.
 */
describe('ReadAloudService — which chapters have a sentence to read', () => {
    const OPS = 'http://www.idpf.org/2007/ops';

    /**
     * A laid-out section whose body is [bodyHtml] parsed as the book's XHTML,
     * so `epub:type` keeps its namespace.
     */
    function layOutEpubDoc(bodyHtml: string): Document {
        const parsed = new DOMParser().parseFromString(
            `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="${OPS}">`
            + `<head><title>t</title></head><body>${bodyHtml}</body></html>`,
            'application/xhtml+xml',
        );
        const doc = layOutSectionDoc('');
        doc.body.replaceChildren(...Array.from(parsed.body.childNodes, (node) => doc.importNode(node, true)));
        return doc;
    }

    /** The texts of the sentences [doc] answers for one sentence from its start. */
    async function readFirstSentenceTextsAsync(doc: Document): Promise<string[]> {
        serve(doc);

        askSentences(buildRequestFromSectionStart('r-1', 1));

        const reply = await waitForSentencesAsync('r-1');
        return reply.sentences.map((sentence) => sentence.text);
    }

    it.each<[string, () => Document]>([
        ['only a blank paragraph and an image', () => layOutSectionDoc('<p> </p><img/>')],
        [
            'only footnote markers',
            () => layOutEpubDoc('<p><a epub:type="noteref">1</a></p><p><sup><a role="doc-noteref">2</a></sup></p>'),
        ],
        [
            'only aria-hidden text and a footnote marker',
            () => layOutEpubDoc('<p aria-hidden="true">※</p><p><a epub:type="noteref">1</a></p>'),
        ],
        [
            'only endnotes',
            () => layOutEpubDoc(
                '<section epub:type="endnotes"><ol><li epub:type="endnote"><p>One.</p></li>'
                + '<li epub:type="rearnote"><p>Two.</p></li><li role="doc-endnote"><p>Three.</p></li></ol></section>',
            ),
        ],
        [
            'only text a style hides',
            () => layOutSectionDoc('<p class="gone">only line</p><p class="invisible">and this</p>'),
        ],
    ])('a chapter of %s has no sentence, and is not a failure', async (_, buildDoc) => {
        expect(await readFirstSentenceTextsAsync(buildDoc())).toEqual([]);
        expect(collectSent('readAloudSentencesFailed')).toEqual([]);
    });

    it('a chapter of one real line among its footnote markers has that sentence', async () => {
        const doc = layOutEpubDoc('<p><a epub:type="noteref">1</a></p><p>Real line.</p>');

        expect(await readFirstSentenceTextsAsync(doc)).toEqual(['Real line.']);
    });

    it('answers no sentence for each of five end chapters of only images, each laid out for its read', async () => {
        const ids = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5'];
        const laidOut: number[] = [];
        const foliateReaderRepository = buildFoliateReaderRepository(async (index) => {
            laidOut.push(index);
            return layOutSectionDoc(`<p><img alt=""/></p><p class="gone">ad ${index}</p>`);
        });
        foliateReaderRepository.view.book.sections = ids.map((id) => new FakeSpineSection(id));
        buildReadAloudServiceOver(foliateReaderRepository);

        const sentencesPerChapter: unknown[][] = [];
        for (const [i, sectionHref] of ids.slice(1).entries()) {
            const requestId = `r-${i}`;
            askSentences({ ...buildRequestFromSectionStart(requestId, 1), sectionHref });
            const reply = await waitForSentencesAsync(requestId);
            sentencesPerChapter.push(reply.sentences);
        }

        expect(laidOut).toEqual([1, 2, 3, 4, 5]);
        expect(sentencesPerChapter).toEqual([[], [], [], [], []]);
        expect(collectSent('readAloudSentencesFailed')).toEqual([]);
    });

    it('reads the laid-out document, never the parsed one', async () => {
        const laidOut = layOutSectionDoc('<p>laid out</p>');
        const foliateReaderRepository = buildFoliateReaderRepositoryWith(laidOut);
        const createDocument = jest.fn(async () => layOutSectionDoc('<p>parsed, never sent</p>'));
        foliateReaderRepository.view.book.sections = SECTIONS.map(({ id }) => new FakeSpineSection(id, createDocument));
        buildReadAloudServiceOver(foliateReaderRepository);

        askSentences(buildRequestFromSectionStart('r-1', 1));

        expect((await waitForSentencesAsync('r-1')).sentences.map((sentence) => sentence.text))
            .toEqual(['laid out']);
        expect(createDocument).not.toHaveBeenCalled();
    });

    it('finds a section whose file name foliate keeps escaped', async () => {
        const doc = layOutSectionDoc('<p>q</p>');
        const foliateReaderRepository = buildFoliateReaderRepository(async () => doc);
        foliateReaderRepository.view.book.sections = [new FakeSpineSection('OEBPS/q%26a.xhtml')];
        buildReadAloudServiceOver(foliateReaderRepository);

        askSentences({ ...buildRequestFromSectionStart('r-1', 1), sectionHref: 'OEBPS/q&a.xhtml' });

        expect(await waitForSentencesAsync('r-1')).toStrictEqual({
            requestId: 'r-1',
            sentences: [{
                text: 'q',
                startCfi: buildFoliateCfiAt(buildSectionCfi(0), buildTextNode(doc, 'q'), 0),
                readings: [],
                endCfi: buildFoliateCfiAt(buildSectionCfi(0), buildTextNode(doc, 'q'), 1),
            }],
            readFromOffset: 0,
            isSectionStart: true,
            isSectionEnd: true,
        });
        expect(foliateReaderRepository.readLaidOutSectionAsync).toHaveBeenCalledWith(0, expect.any(Function));
    });
});

describe('ReadAloudService — a hidden block between two read ones', () => {
    it('places the sentence after a hidden block at its own first character', async () => {
        const doc = layOutSectionDoc('<p>first</p><p class="gone">hidden</p><p>third</p>');
        serve(doc);

        askSentences(buildRequestFromSectionStart('r-1', 2));

        expect((await waitForSentencesAsync('r-1')).sentences).toStrictEqual([
            buildWireSentence('first', buildTextNode(doc, 'first'), 0, buildTextNode(doc, 'first'), 5),
            buildWireSentence('third', buildTextNode(doc, 'third'), 0, buildTextNode(doc, 'third'), 5),
        ]);
    });
});
