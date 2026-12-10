import type { FoliateBook } from '@src/core/foliate/types/FoliateBook';

import { layOut, tearDownLayout } from '../../../../support/FakeLayout';
import { LinkedBookFile, openLinkedBookAsync } from '../../../../support/LinkedBookFake';
import { buildBookTextDocumentRepository, buildBookTextBlockDataSource } from '../../../../support/CoreParts';

const bookTextBlockDataSource = buildBookTextBlockDataSource();

/*
 * A link that is not marked as a footnote reference is not read when the
 * element it leads to is a note: marked as a footnote or an endnote, or inside
 * one, or inside a notes container. The book is foliate's real `EPUB`, so the
 * link resolves and the target's document parses as foliate does; the
 * chapter's laid-out document is `FakeLayout`'s, which shows every node.
 */

/** The notes file of the test book: one endnote marked, one inside the container with no marker. */
const NOTES = new LinkedBookFile(
    'notes.xhtml',
    '<section epub:type="endnotes"><h2>註釋</h2><ol>'
    + '<li id="en1" epub:type="endnote"><p>註釋一。</p></li>'
    + '<li id="en2"><p>註釋二：這一則沒有標記。</p></li>'
    + '</ol></section>'
    + '<p id="after">註釋區塊之後。</p>',
);

/** A chapter of ordinary text another chapter links to. */
const CHAPTER_TWO = new LinkedBookFile('c2.xhtml', '<p id="p1">第二章的正文。</p>');

/** The read text of each block of chapter one, laid out from [bodyHtml], in a book whose chapter one is [bodyHtml] too. */
async function readChapterOneAsync(
    bodyHtml: string,
    others: readonly LinkedBookFile[] = [NOTES, CHAPTER_TWO],
): Promise<string[]> {
    const book = await openLinkedBookAsync([new LinkedBookFile('c1.xhtml', bodyHtml), ...others]);
    return readLaidOutAsync(book, bodyHtml);
}

/** The read text of each block of section 0 of [book], laid out from [bodyHtml]. */
async function readLaidOutAsync(book: FoliateBook, bodyHtml: string): Promise<string[]> {
    const { doc } = layOut(bodyHtml);
    const blocks = await buildBookTextDocumentRepository().listBlocksAsync(doc, book, 0);
    return blocks.map((block) => bookTextBlockDataSource.readBlock(block).text);
}

afterEach(() => {
    jest.restoreAllMocks();
    tearDownLayout();
});

describe('BookTextDocumentRepositoryImpl — a link that leads to a note', () => {
    it('leaves out a link to a note marked as a footnote in the same chapter', async () => {
        const body = '<p>正文一。<sup><a href="#fn1">1</a></sup>正文二。</p>'
            + '<aside epub:type="footnote" id="fn1"><p>腳註。</p></aside>';

        expect(await readChapterOneAsync(body)).toEqual(['正文一。正文二。']);
    });

    it('leaves out a link to an unmarked note inside an endnotes container of another file', async () => {
        const body = '<p>他不急，因為今天不用趕時間。<sup><a href="notes.xhtml#en2">2</a></sup>'
            + '路邊的野花開了，一朵一朵都朝著太陽。</p>';

        expect(await readChapterOneAsync(body)).toEqual([
            '他不急，因為今天不用趕時間。路邊的野花開了，一朵一朵都朝著太陽。',
        ]);
    });

    it('leaves out a link to a note marked as an endnote in another file', async () => {
        const body = '<p>正文。<sup><a href="notes.xhtml#en1">1</a></sup>下一句。</p>';

        expect(await readChapterOneAsync(body)).toEqual(['正文。下一句。']);
    });

    it('leaves out a link to an element inside a footnote', async () => {
        const body = '<p>正文。<a href="#fn2">2</a>下一句。</p>'
            + '<aside epub:type="footnote"><p id="fn2">腳註。</p></aside>';

        expect(await readChapterOneAsync(body)).toEqual(['正文。下一句。']);
    });

    it('drops the blank before a link to a note, as before a marked footnote reference', async () => {
        const body = '<p>He left <sup><a href="notes.xhtml#en2">2</a></sup>. Then <a href="notes.xhtml#en1">1</a> she came.</p>';

        expect(await readChapterOneAsync(body)).toEqual(['He left. Then she came.']);
    });

    it('still leaves out a link marked as a footnote reference', async () => {
        const body = '<p>正文。<a epub:type="noteref" href="c2.xhtml#p1">1</a>下一句。</p>';

        expect(await readChapterOneAsync(body)).toEqual(['正文。下一句。']);
    });

    it.each([
        ['ordinary text of another chapter', 'c2.xhtml#p1'],
        ['ordinary text after the notes container', 'notes.xhtml#after'],
        ['the start of the notes file', 'notes.xhtml'],
        ['a file the book does not have', 'missing.xhtml#p1'],
        ['a page outside the book', 'https://example.com/#p1'],
        ['a name foliate cannot decode', '100%.xhtml#p1'],
    ])('reads a link whose target is %s', async (_, href) => {
        const body = `<p>見<a href="${href}">第二章</a>。</p>`;

        expect(await readChapterOneAsync(body)).toEqual(['見第二章。']);
    });

    it('reads a link to a notes container itself, which names the notes as a whole', async () => {
        const notes = new LinkedBookFile(
            'notes.xhtml',
            '<section id="notes" epub:type="endnotes"><ol><li id="en1">註釋一。</li></ol></section>',
        );
        const body = '<p>詳見<a href="notes.xhtml#notes">書末註釋</a>。</p>';

        expect(await readChapterOneAsync(body, [notes])).toEqual(['詳見書末註釋。']);
    });

    it('reads a link to a note in a file the spine does not list, whose document foliate cannot reach', async () => {
        const notes = new LinkedBookFile(
            'notes.xhtml',
            '<aside epub:type="footnote" id="fn1"><p>腳註。</p></aside>',
            false,
        );
        const body = '<p>正文。<a href="notes.xhtml#fn1">1</a>下一句。</p>';

        expect(await readChapterOneAsync(body, [notes])).toEqual(['正文。1下一句。']);
    });

    it('parses the notes file once for all the links that lead into it', async () => {
        const body = '<p>一。<a href="notes.xhtml#en1">1</a>二。<a href="notes.xhtml#en2">2</a>三。</p>';
        const book = await openLinkedBookAsync([new LinkedBookFile('c1.xhtml', body), NOTES]);
        const parse = jest.spyOn(book.sections[1], 'createDocument');

        expect(await readLaidOutAsync(book, body)).toEqual(['一。二。三。']);
        expect(parse).toHaveBeenCalledTimes(1);
    });

    it('does not parse the notes file again for another judgement of the same book', async () => {
        const body = '<p>一。<a href="notes.xhtml#en1">1</a>二。</p>';
        const book = await openLinkedBookAsync([new LinkedBookFile('c1.xhtml', body), NOTES]);
        const parse = jest.spyOn(book.sections[1], 'createDocument');
        const bookTextDocumentRepository = buildBookTextDocumentRepository();
        await bookTextDocumentRepository.listBlocksAsync(layOut(body).doc, book, 0);

        // Another laid-out document of the chapter, as a preload slot's.
        const blocks = await bookTextDocumentRepository.listBlocksAsync(layOut(body).doc, book, 0);

        expect(blocks.map((block) => bookTextBlockDataSource.readBlock(block).text)).toEqual(['一。二。']);
        expect(parse).toHaveBeenCalledTimes(1);
    });

    it('does not parse the notes file again when the document is judged again after the layout settles', async () => {
        const body = '<p>一。<a href="notes.xhtml#en1">1</a>二。</p>';
        const book = await openLinkedBookAsync([new LinkedBookFile('c1.xhtml', body), NOTES]);
        const parse = jest.spyOn(book.sections[1], 'createDocument');
        const bookTextDocumentRepository = buildBookTextDocumentRepository();
        const { doc } = layOut(body);
        await bookTextDocumentRepository.listBlocksAsync(doc, book, 0);

        bookTextDocumentRepository.forgetJudgements();
        const blocks = await bookTextDocumentRepository.listBlocksAsync(doc, book, 0);

        expect(blocks.map((block) => bookTextBlockDataSource.readBlock(block).text)).toEqual(['一。二。']);
        expect(parse).toHaveBeenCalledTimes(1);
    });

    it('parses the notes file once for two judgements that look up the same href at the same time', async () => {
        const body = '<p>一。<a href="notes.xhtml#en1">1</a>二。</p>';
        const book = await openLinkedBookAsync([new LinkedBookFile('c1.xhtml', body), NOTES]);
        const parse = jest.spyOn(book.sections[1], 'createDocument');
        const bookTextDocumentRepository = buildBookTextDocumentRepository();

        const both = await Promise.all([
            bookTextDocumentRepository.listBlocksAsync(layOut(body).doc, book, 0),
            bookTextDocumentRepository.listBlocksAsync(layOut(body).doc, book, 0),
        ]);

        expect(both.map((blocks) => blocks.map((block) => bookTextBlockDataSource.readBlock(block).text)))
            .toEqual([['一。二。'], ['一。二。']]);
        expect(parse).toHaveBeenCalledTimes(1);
    });

    it('does not look up a link inside a note, whose text is never read', async () => {
        const body = '<p>正文。</p>'
            + '<aside epub:type="footnote" id="fn1"><p>腳註<a href="c2.xhtml#p1">回到正文</a>。</p></aside>';
        const book = await openLinkedBookAsync([new LinkedBookFile('c1.xhtml', body), CHAPTER_TWO]);
        const parse = jest.spyOn(book.sections[1], 'createDocument');

        expect(await readLaidOutAsync(book, body)).toEqual(['正文。']);
        expect(parse).not.toHaveBeenCalled();
    });
});
