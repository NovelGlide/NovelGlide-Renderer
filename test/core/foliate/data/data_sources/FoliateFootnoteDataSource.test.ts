import { FootnoteHandler } from '@foliate/footnotes.js';

import { FoliateFootnoteDataSource } from '@src/core/foliate/data/data_sources/FoliateFootnoteDataSource';
import { UncaughtErrors } from '../../../../support/UncaughtErrors';

/** The first link of a book's own kind of document, XHTML, whose paragraph holds [html]. */
function buildXhtmlLink(html: string): Element {
    const doc = new DOMParser().parseFromString(
        '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">'
            + `<head><title>t</title></head><body><p>${html}</p></body></html>`,
        'application/xhtml+xml',
    );
    return doc.querySelector('a')!;
}

/** The first link of an HTML-parsed paragraph holding [html]. */
function buildHtmlLink(html: string): Element {
    const doc = document.implementation.createHTMLDocument('test');
    doc.body.innerHTML = `<p>${html}</p>`;
    return doc.querySelector('a')!;
}

/** Every attribute of [link], with its namespace. */
function listAttributes(link: Element): unknown[] {
    return Array.from(link.attributes, (a) => [a.namespaceURI, a.name, a.value]);
}

async function settleAsync(): Promise<void> {
    await new Promise<void>((r) => setTimeout(r, 0));
}

/** Links a tap on which opens a footnote. */
const FOOTNOTE_LINKS = [
    ['epub:type noteref', '<a href="#n" epub:type="noteref">1</a>'],
    ['epub:type biblioref', '<a href="#n" epub:type="biblioref">1</a>'],
    ['epub:type glossref', '<a href="#n" epub:type="glossref">1</a>'],
    ['role doc-noteref', '<a href="#n" role="doc-noteref">1</a>'],
    ['role doc-biblioref', '<a href="#n" role="doc-biblioref">1</a>'],
    ['role doc-glossref', '<a href="#n" role="doc-glossref">1</a>'],
    ['a link in a <sup>', '<sup><a href="#n">1</a></sup>'],
    ['a <sup> in a link', '<a href="#n"><sup>1</sup></a>'],
];

/** Links a tap on which opens no footnote. */
const OTHER_LINKS = [
    ['an ordinary link', '<a href="#x">O</a>nce'],
    ['an epub:type backlink in a <sup>', '<sup><a href="#r" epub:type="backlink">1</a></sup>'],
    ['a role backlink in a <sup>', '<sup><a href="#r" role="doc-backlink">1</a></sup>'],
];

describe('FoliateFootnoteDataSource.isFootnoteReference', () => {
    const dataSource = new FoliateFootnoteDataSource(new FootnoteHandler());

    it.each(FOOTNOTE_LINKS)('[S8] takes %s for a footnote link', (_what, html) => {
        expect(dataSource.isFootnoteReference(buildXhtmlLink(html))).toBe(true);
    });

    it.each(OTHER_LINKS)('[S8] takes %s for no footnote link', (_what, html) => {
        expect(dataSource.isFootnoteReference(buildXhtmlLink(html))).toBe(false);
    });

    it('[S8] hands foliate the link as the book wrote it, in a tap like the one its View sends', () => {
        const handler = new FootnoteHandler();
        const link = buildHtmlLink('<sup><a href="#n">1</a></sup>');
        const handed: unknown[] = [];
        jest.spyOn(handler, 'handle').mockImplementation((_book, event) => {
            handed.push([event.type, (event as CustomEvent).detail, listAttributes(link)]);
            return undefined;
        });

        new FoliateFootnoteDataSource(handler).isFootnoteReference(link);

        expect(handed).toEqual([['link', { a: link, href: '' }, [[null, 'href', '#n']]]]);
    });

    it.each([...FOOTNOTE_LINKS, ...OTHER_LINKS])('[S8] asking about %s opens nothing', async (_what, html) => {
        const handler = new FootnoteHandler();
        const opened = jest.fn();
        handler.addEventListener('before-render', opened);
        handler.addEventListener('render', opened);
        const createElement = jest.spyOn(document, 'createElement');
        const uncaught = new UncaughtErrors();

        new FoliateFootnoteDataSource(handler).isFootnoteReference(buildXhtmlLink(html));
        await settleAsync();
        uncaught.stop();

        expect(createElement).not.toHaveBeenCalledWith('foliate-view');
        expect(opened).not.toHaveBeenCalled();
        expect(uncaught.errors).toEqual([]);
        createElement.mockRestore();
    });

    it.each([...FOOTNOTE_LINKS, ...OTHER_LINKS])('[S8] asking about %s leaves its attributes alone', (_what, html) => {
        const link = buildXhtmlLink(html);
        const before = listAttributes(link);

        dataSource.isFootnoteReference(link);

        expect(listAttributes(link)).toEqual(before);
    });

    it('[S8] takes a plain epub:type="noteref", as an HTML-parsed document has, for a footnote link', () => {
        const link = buildHtmlLink('<a href="#n" epub:type="noteref">1</a>');

        expect(dataSource.isFootnoteReference(link)).toBe(true);
    });

    it('[S8] reads the namespaced epub:type of a link that has both, and keeps it', () => {
        const link = buildHtmlLink('<a href="#n" epub:type="noteref">1</a>');
        link.setAttributeNS('http://www.idpf.org/2007/ops', 'epub:type', 'backlink');
        const before = listAttributes(link);

        expect(dataSource.isFootnoteReference(link)).toBe(false);
        expect(listAttributes(link)).toEqual(before);
    });

    it('[S8] asking about a link with a plain epub:type leaves its attributes alone', () => {
        const link = buildHtmlLink('<a href="#n" epub:type="noteref">1</a>');
        const before = listAttributes(link);

        dataSource.isFootnoteReference(link);

        expect(listAttributes(link)).toEqual(before);
    });
});
