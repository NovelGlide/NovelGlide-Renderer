import * as CFI from '@foliate/epubcfi.js';
import { buildBookTextDocumentRepository } from '../../../../support/CoreParts';

import type { ReadAloudElementRangeEntity } from '@src/features/read-aloud/domain/entities/ReadAloudElementRangeEntity';
import type { ReadAloudSentenceEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSentenceEntity';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { buildReadAloudServiceReading } from '../../../../support/ReadAloudServiceBuilder';
import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { BookTextBlockDataSource } from '@src/core/book-text/data/data_sources/BookTextBlockDataSource';
import { buildFoliateCfiAt, buildSectionCfi } from '../../../../support/FoliateCfi';
import { FakeLaidOutSectionReaderRepository, FakeSpineBook, FakeSpineSection } from '../../../../support/FakeLaidOutSectionReaderRepository';
import {
    layOut, tearDownLayout, buildTextNode, type FakeSheet, FakeStyle,
} from '../../../../support/FakeLayout';

/**
 * `ReadAloudService` (`src/features/read-aloud/domain/services/ReadAloudService.ts`) serving
 * `readAloudElementRanges` and `readAloudOffsetInRange`, which let
 * Dart place a recorded clip, named by the id of the element its text is in,
 * among the sentences `readAloudSentences` gives.
 *
 * Every expected CFI is written by foliate's own functions, and every
 * ordering is foliate's `compare`, which the consumer ports.
 *
 * A tag in a test name names the behaviour it pins:
 * - an element's startCfi and endCfi compare directly with a
 *   sentence's: a sentence inside the element sorts between them, one
 *   outside does not.
 * - startCfi is the element's first read character, endCfi the place
 *   after its last; length counts its read characters as a sentence's text
 *   does: hidden text left out, cleaned, in UTF-16 code units.
 * - one entry per asked id, in order; null for an id the section lacks
 *   or an element none of whose text is read.
 * - the section asked about is read whether on screen or not, and its
 *   CFIs are its own.
 * - an element spanning several blocks, or a block resumed after a
 *   nested one.
 * - one request reads each block's text once, however many of the
 *   elements it asks for that block holds.
 * - offset: the read characters from startCfi up to cfi, counted as
 *   length counts them.
 * - offset: none past endCfi, none before startCfi.
 * - an unknown section, a section that cannot be laid out, or a CFI
 *   that cannot be resolved: answered with `readAloudSentencesFailed`.
 * - a malformed request: dropped with a warning, never answered, as
 *   the other read-aloud requests are.
 */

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

const sheet: FakeSheet = {
    gone: new FakeStyle({ display: 'none' }),
    invisible: new FakeStyle({ visibility: 'hidden' }),
};

/** How many timer rounds a reply is waited for at most: a safety net, never the expected path. */
const ANSWER_ROUNDS_LIMIT = 10_000;

const REPLY_ROUTES = [
    'readAloudSentences',
    'readAloudElementRanges',
    'readAloudOffsetInRange',
    'readAloudSentencesFailed',
];

/** A reply the service sent: its route and its data as JSON. */
class ReadAloudSentReply {
    constructor(readonly route: string, readonly data: any) {}
}

function layOutSectionDoc(bodyHtml: string): Document {
    return layOut(bodyHtml, sheet).doc;
}

/**
 * A reader API over [SECTIONS] whose `readLaidOutSectionAsync` hands a read
 * the document [layOutAsync] gives for the section, or rejects as it does.
 */
function buildFoliateReaderRepository(layOutAsync: (index: number) => Promise<Document>): FakeLaidOutSectionReaderRepository {
    return new FakeLaidOutSectionReaderRepository(new FakeSpineBook(SECTIONS), layOutAsync);
}

/** Builds the service over [doc] as section [INDEX]; every other section fails to lay out. */
function serve(doc: Document): FakeLaidOutSectionReaderRepository {
    const foliateReaderRepository = buildFoliateReaderRepository(async (index) => {
        if (index !== INDEX) {
            throw new Error('section could not be laid out');
        }
        return doc;
    });
    buildReadAloudServiceReading(flutterChannelDataSource, foliateReaderRepository as never, bookTextDocumentRepository);
    return foliateReaderRepository;
}

function findHandler(route: string): (data: unknown) => void {
    const call = mockRegister.mock.calls.find((c: unknown[]) => c[0] === route);
    return call?.[1] as (data: unknown) => void;
}

function collectRepliesTo(requestId: string): ReadAloudSentReply[] {
    return REPLY_ROUTES.flatMap((route) => mockSend.mock.calls
        .filter((c: unknown[]) => c[0] === route)
        .map((c: unknown[]) => JSON.parse(JSON.stringify(c[1])))
        .filter((data) => data?.requestId === requestId)
        .map((data) => new ReadAloudSentReply(route, data)));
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

/** How many requests the helpers below have sent, so each has its own requestId. */
let sentRequestCount = 0;

function createRequestId(): string {
    sentRequestCount += 1;
    return `asked-${sentRequestCount}`;
}

/** The ranges of the elements [elementIds] names in section [sectionHref]. */
async function askElementRangesAsync(
    elementIds: string[],
    sectionHref = HREF,
): Promise<(ReadAloudElementRangeEntity | null)[]> {
    const requestId = createRequestId();
    findHandler('readAloudElementRanges')({ requestId, sectionHref, elementIds });
    const reply = await waitForReplyAsync(requestId);
    expect(reply.route).toBe('readAloudElementRanges');
    return reply.data.ranges;
}

/** The sentences of section [INDEX] from its start. */
async function askSentencesAsync(): Promise<ReadAloudSentenceEntity[]> {
    const requestId = createRequestId();
    findHandler('readAloudSentences')({
        requestId, sectionHref: HREF, cfi: null, count: 100,
    });
    const reply = await waitForReplyAsync(requestId);
    expect(reply.route).toBe('readAloudSentences');
    return reply.data.sentences;
}

/** The offset of [cfi] in the range from [startCfi] to [endCfi] of section [INDEX]. */
async function askOffsetAsync(startCfi: string, endCfi: string, cfi: string): Promise<number> {
    const requestId = createRequestId();
    findHandler('readAloudOffsetInRange')({
        requestId, sectionHref: HREF, startCfi, endCfi, cfi,
    });
    const reply = await waitForReplyAsync(requestId);
    expect(reply.route).toBe('readAloudOffsetInRange');
    expect(Object.keys(reply.data)).toEqual(['requestId', 'offset']);
    return reply.data.offset;
}

/** The CFI foliate writes for [offset] in [node] of section [index]. */
function writeCfiAt(node: Node, offset: number, index = INDEX): string {
    return buildFoliateCfiAt(buildSectionCfi(index), node, offset);
}

/** Whether [sentence] lies inside [range], by foliate's `compare`. */
function isSentenceInside(sentence: ReadAloudSentenceEntity, range: ReadAloudElementRangeEntity): boolean {
    return CFI.compare(range.startCfi, sentence.startCfi) <= 0
        && CFI.compare(sentence.endCfi, range.endCfi) <= 0;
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

describe('ReadAloudService — readAloudElementRanges against readAloudSentences', () => {
    it('places each sentence between the start and end of exactly the elements that hold it', async () => {
        serve(layOutSectionDoc(
            '<h1 id="title">Chapter <b>One</b></h1>'
            + '<p id="p1"><span id="s1">He came home.</span> '
            + '<span id="s2">She left. He stayed.</span></p>'
            + '<p id="p2">Next <i>one</i>. And the last.</p>',
        ));

        const sentences = await askSentencesAsync();
        const ranges = await askElementRangesAsync(['title', 's1', 's2', 'p1', 'p2']);

        const [title, s1, s2, p1, p2] = ranges as ReadAloudElementRangeEntity[];
        expect(sentences.map((sentence) => sentence.text)).toEqual([
            'Chapter One', 'He came home.', 'She left.', 'He stayed.', 'Next one.', 'And the last.',
        ]);
        // Which elements hold each sentence, judged only by comparing CFIs.
        const holders = sentences.map((sentence) => [title, s1, s2, p1, p2]
            .filter((range) => isSentenceInside(sentence, range))
            .map((range) => range.elementId));
        expect(holders).toEqual([
            ['title'],
            ['s1', 'p1'],
            ['s2', 'p1'],
            ['s2', 'p1'],
            ['p2'],
            ['p2'],
        ]);
    });

    it('starts an element where its first sentence starts and ends it where its last sentence ends', async () => {
        const doc = layOutSectionDoc(
            '<p><span id="s1">He came home.</span> <span id="s2">She left.</span></p>',
        );
        serve(doc);

        const sentences = await askSentencesAsync();
        const ranges = await askElementRangesAsync(['s1', 's2']);

        expect(ranges).toStrictEqual([
            {
                elementId: 's1',
                startCfi: writeCfiAt(buildTextNode(doc, 'He came home.'), 0),
                endCfi: writeCfiAt(buildTextNode(doc, 'He came home.'), 13),
                length: 13,
            },
            {
                elementId: 's2',
                startCfi: writeCfiAt(buildTextNode(doc, 'She left.'), 0),
                endCfi: writeCfiAt(buildTextNode(doc, 'She left.'), 9),
                length: 9,
            },
        ]);
        expect(ranges[0]!.startCfi).toBe(sentences[0].startCfi);
        expect(ranges[0]!.endCfi).toBe(sentences[0].endCfi);
        expect(ranges[1]!.startCfi).toBe(sentences[1].startCfi);
        expect(ranges[1]!.endCfi).toBe(sentences[1].endCfi);
    });

    it('counts the read text as the sentence reads it: hidden and unread text out, the cleaned text in', async () => {
        const doc = layOutSectionDoc(
            '<p id="a">He <span class="gone">secretly </span>came <span aria-hidden="true">x</span>'
            + 'home<span class="invisible"> really</span>.</p>'
            + '<p id="b">A\u0007B.</p>',
        );
        serve(doc);

        const sentences = await askSentencesAsync();
        const ranges = await askElementRangesAsync(['a', 'b']);

        expect(sentences.map((sentence) => sentence.text)).toEqual(['He came home.', 'AB.']);
        expect(ranges.map((range) => range!.length))
            .toEqual(sentences.map((sentence) => sentence.text.length));
        expect(ranges[0]!.startCfi).toBe(writeCfiAt(buildTextNode(doc, 'He '), 0));
        expect(ranges[0]!.endCfi).toBe(writeCfiAt(buildTextNode(doc, '.'), 1));
    });

    it('answers null, in its place, for an id the section lacks and for an element none of whose text is read', async () => {
        serve(layOutSectionDoc(
            '<p id="shown">One.</p>'
            + '<p id="gone" class="gone">Two.</p>'
            + '<p id="aria" aria-hidden="true">Three.</p>'
            + '<p id="hidden" class="invisible">Four.</p>'
            + '<p id="empty"> </p>'
            + '<p id="last">Five.</p>',
        ));

        const ranges = await askElementRangesAsync(['missing', 'shown', 'gone', 'aria', 'hidden', 'empty', 'last']);

        expect(ranges.map((range) => (range === null ? null : range.elementId)))
            .toEqual([null, 'shown', null, null, null, null, 'last']);
    });

    it('answers an empty list for no ids, and an entry for each repeat of one', async () => {
        serve(layOutSectionDoc('<p id="a">One.</p>'));

        expect(await askElementRangesAsync([])).toEqual([]);
        const ranges = await askElementRangesAsync(['a', 'a']);
        expect(ranges).toHaveLength(2);
        expect(ranges[1]).toStrictEqual(ranges[0]);
    });

    it('reads a block\'s text once for one request, however many of the elements asked it holds', async () => {
        serve(layOutSectionDoc(
            '<p id="a"><span id="s1">One.</span> <span id="s2">Two.</span> <span id="s3">Three.</span></p>',
        ));
        const readBlock = jest.spyOn(BookTextBlockDataSource.prototype, 'readBlock');

        const ranges = await askElementRangesAsync(['s1', 's2', 's3']);

        expect(ranges.map((range) => range?.length)).toEqual([4, 4, 6]);
        expect(readBlock).toHaveBeenCalledTimes(1);
    });

    it('reads a section that is not on screen, by its href, and writes its own CFIs', async () => {
        const onScreen = layOutSectionDoc('<p id="a">On screen.</p>');
        const offScreen = layOutSectionDoc('<p id="a">Off screen.</p>');
        const foliateReaderRepository = buildFoliateReaderRepository(async (index) => (index === 2 ? offScreen : onScreen));
        buildReadAloudServiceReading(flutterChannelDataSource, foliateReaderRepository as never, bookTextDocumentRepository);

        const ranges = await askElementRangesAsync(['a'], 'OEBPS/ch2.xhtml');

        expect(foliateReaderRepository.readLaidOutSectionAsync).toHaveBeenCalledTimes(1);
        expect(foliateReaderRepository.readLaidOutSectionAsync.mock.calls[0][0]).toBe(2);
        expect(ranges).toStrictEqual([{
            elementId: 'a',
            startCfi: writeCfiAt(buildTextNode(offScreen, 'Off screen.'), 0, 2),
            endCfi: writeCfiAt(buildTextNode(offScreen, 'Off screen.'), 11, 2),
            length: 11,
        }]);
    });

    it('spans every block under an element, and finds an inline element of a block resumed after a nested one', async () => {
        const doc = layOutSectionDoc(
            '<div id="both"><p>One.</p><p>Two.</p></div>'
            + '<div>Lead. <p id="inner">Inner.</p> <span id="tail">Tail.</span></div>',
        );
        serve(doc);

        const ranges = await askElementRangesAsync(['both', 'inner', 'tail']);

        expect(ranges).toStrictEqual([
            {
                elementId: 'both',
                startCfi: writeCfiAt(buildTextNode(doc, 'One.'), 0),
                endCfi: writeCfiAt(buildTextNode(doc, 'Two.'), 4),
                length: 8,
            },
            {
                elementId: 'inner',
                startCfi: writeCfiAt(buildTextNode(doc, 'Inner.'), 0),
                endCfi: writeCfiAt(buildTextNode(doc, 'Inner.'), 6),
                length: 6,
            },
            {
                elementId: 'tail',
                startCfi: writeCfiAt(buildTextNode(doc, 'Tail.'), 0),
                endCfi: writeCfiAt(buildTextNode(doc, 'Tail.'), 5),
                length: 5,
            },
        ]);
    });
});

describe('ReadAloudService — readAloudOffsetInRange', () => {
    it('counts the read characters from the element start to a sentence start inside it', async () => {
        serve(layOutSectionDoc('<p><span id="s">She left. He stayed.</span></p>'));
        const sentences = await askSentencesAsync();
        const [range] = await askElementRangesAsync(['s']);

        const offset = await askOffsetAsync(range!.startCfi, range!.endCfi, sentences[1].startCfi);

        expect(offset).toBe('She left. '.length);
    });

    it('leaves hidden text out of the count and counts the cleaned text, as the length does', async () => {
        const doc = layOutSectionDoc(
            '<p id="a">He <span class="gone">secretly </span>came\u0007 home.</p>',
        );
        serve(doc);
        const [range] = await askElementRangesAsync(['a']);

        expect(await askOffsetAsync(range!.startCfi, range!.endCfi, writeCfiAt(buildTextNode(doc, 'came\u0007 home.'), 0)))
            .toBe('He '.length);
        expect(await askOffsetAsync(range!.startCfi, range!.endCfi, writeCfiAt(buildTextNode(doc, 'came\u0007 home.'), 6)))
            .toBe('He came '.length);
        expect(range!.length).toBe('He came home.'.length);
    });

    it('counts across the blocks of an element', async () => {
        const doc = layOutSectionDoc('<div id="both"><p>One.</p><p>Two.</p></div>');
        serve(doc);
        const [range] = await askElementRangesAsync(['both']);

        expect(await askOffsetAsync(range!.startCfi, range!.endCfi, writeCfiAt(buildTextNode(doc, 'Two.'), 2)))
            .toBe('One.Tw'.length);
    });

    it('counts the whole range for a place at or past its end, and none for one at or before its start', async () => {
        const doc = layOutSectionDoc('<p>Before. <span id="s">Inside.</span> After.</p>');
        serve(doc);
        const [range] = await askElementRangesAsync(['s']);
        const asked = [
            range!.endCfi,
            writeCfiAt(buildTextNode(doc, ' After.'), 4),
            range!.startCfi,
            writeCfiAt(buildTextNode(doc, 'Before. '), 0),
        ];

        const offsets: number[] = [];
        for (const cfi of asked) {
            offsets.push(await askOffsetAsync(range!.startCfi, range!.endCfi, cfi));
        }

        expect(offsets).toEqual([range!.length, range!.length, 0, 0]);
    });
});

describe('ReadAloudService — element and offset requests that cannot be answered', () => {
    it('answers an unknown section as failed', async () => {
        serve(layOutSectionDoc('<p id="a">One.</p>'));

        findHandler('readAloudElementRanges')({ requestId: 'r-1', sectionHref: 'OEBPS/none.xhtml', elementIds: ['a'] });
        findHandler('readAloudOffsetInRange')({
            requestId: 'r-2',
            sectionHref: 'OEBPS/none.xhtml',
            startCfi: 'epubcfi(/6/4!/4/2/1:0)',
            endCfi: 'epubcfi(/6/4!/4/2/1:4)',
            cfi: 'epubcfi(/6/4!/4/2/1:2)',
        });

        expect(await waitForReplyAsync('r-1')).toStrictEqual(
            new ReadAloudSentReply('readAloudSentencesFailed', { requestId: 'r-1' }),
        );
        expect(await waitForReplyAsync('r-2')).toStrictEqual(
            new ReadAloudSentReply('readAloudSentencesFailed', { requestId: 'r-2' }),
        );
    });

    it('an unknown section is warned about under the route that asked', async () => {
        serve(layOutSectionDoc('<p id="a">One.</p>'));

        findHandler('readAloudElementRanges')({ requestId: 'r-1', sectionHref: 'OEBPS/none.xhtml', elementIds: ['a'] });
        findHandler('readAloudOffsetInRange')({
            requestId: 'r-2',
            sectionHref: 'OEBPS/none.xhtml',
            startCfi: 'epubcfi(/6/4!/4/2/1:0)',
            endCfi: 'epubcfi(/6/4!/4/2/1:4)',
            cfi: 'epubcfi(/6/4!/4/2/1:2)',
        });
        await waitForReplyAsync('r-1');
        await waitForReplyAsync('r-2');

        expect(warn.mock.calls).toEqual([
            ['readAloudElementRanges: no section named by the href'],
            ['readAloudOffsetInRange: no section named by the href'],
        ]);
    });

    it('a section that cannot be read is warned about under the route that asked', async () => {
        serve(layOutSectionDoc('<p id="a">One.</p>'));

        findHandler('readAloudElementRanges')({ requestId: 'r-1', sectionHref: 'OEBPS/ch0.xhtml', elementIds: ['a'] });
        findHandler('readAloudOffsetInRange')({
            requestId: 'r-2',
            sectionHref: HREF,
            startCfi: 'not a cfi',
            endCfi: 'not a cfi',
            cfi: 'not a cfi',
        });
        await waitForReplyAsync('r-1');
        await waitForReplyAsync('r-2');

        expect(warn.mock.calls.map(([message]) => message).sort()).toEqual([
            'readAloudElementRanges: section unreadable',
            'readAloudOffsetInRange: section unreadable',
        ]);
    });

    it('answers a section that cannot be laid out as failed', async () => {
        serve(layOutSectionDoc('<p id="a">One.</p>'));

        findHandler('readAloudElementRanges')({ requestId: 'r-1', sectionHref: 'OEBPS/ch0.xhtml', elementIds: ['a'] });

        expect(await waitForReplyAsync('r-1')).toStrictEqual(
            new ReadAloudSentReply('readAloudSentencesFailed', { requestId: 'r-1' }),
        );
    });

    it('answers an offset request whose CFI cannot be resolved as failed', async () => {
        serve(layOutSectionDoc('<p id="a">One.</p>'));

        findHandler('readAloudOffsetInRange')({
            requestId: 'r-1',
            sectionHref: HREF,
            startCfi: 'not a cfi',
            endCfi: 'not a cfi',
            cfi: 'not a cfi',
        });

        expect(await waitForReplyAsync('r-1')).toStrictEqual(
            new ReadAloudSentReply('readAloudSentencesFailed', { requestId: 'r-1' }),
        );
    });

    it.each<[string, string, unknown]>([
        ['readAloudElementRanges', 'no elementIds', { requestId: 'r-1', sectionHref: HREF }],
        ['readAloudElementRanges', 'an empty id', { requestId: 'r-1', sectionHref: HREF, elementIds: [''] }],
        ['readAloudElementRanges', 'no requestId', { sectionHref: HREF, elementIds: ['a'] }],
        ['readAloudOffsetInRange', 'no cfi', {
            requestId: 'r-1', sectionHref: HREF, startCfi: 'epubcfi(/6/4!/4/2/1:0)', endCfi: 'epubcfi(/6/4!/4/2/1:4)',
        }],
        ['readAloudOffsetInRange', 'a null endCfi', {
            requestId: 'r-1',
            sectionHref: HREF,
            startCfi: 'epubcfi(/6/4!/4/2/1:0)',
            endCfi: null,
            cfi: 'epubcfi(/6/4!/4/2/1:2)',
        }],
    ])('drops a malformed %s request (%s) with a warning, never answering it', async (route, _case, payload) => {
        const foliateReaderRepository = serve(layOutSectionDoc('<p id="a">One.</p>'));

        findHandler(route)(payload);
        await flushAsync();

        expect(mockSend).not.toHaveBeenCalled();
        expect(foliateReaderRepository.readLaidOutSectionAsync).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith(`${route}: malformed payload`);
    });
});
