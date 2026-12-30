import type { BookTextBlockEntity } from '@src/core/book-text/domain/entities/BookTextBlockEntity';
import type { BookTextPositionEntity } from '@src/core/book-text/domain/entities/BookTextPositionEntity';
import { listEveryTextNodeOf } from '../../../../support/EveryTextNode';
import { buildBookTextBlockDataSource } from '../../../../support/CoreParts';

const bookTextBlockDataSource = buildBookTextBlockDataSource();

/** A document that is not attached to a view, like the one `createDocument` parses. */
function parse(bodyHtml: string): Document {
    return new DOMParser().parseFromString(
        `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>t</title></head><body>${bodyHtml}</body></html>`,
        'application/xhtml+xml',
    );
}

/** A block's text nodes, in the order they are read. */
function listNodesOf(block: BookTextBlockEntity): Text[] {
    return [block.first, ...block.rest.map((run) => run.node)];
}

/** Where each character of [doc]'s first block's read text sits. */
function readPositionsOfFirstBlock(doc: Document): BookTextPositionEntity[] {
    const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());
    return bookTextBlockDataSource.readBlock(block).positions;
}

function listTextsOf(doc: Document): string[] {
    return bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set()).map((block) => bookTextBlockDataSource.readBlock(block).text);
}

describe('BookTextBlockDataSource — tag vocabulary', () => {
    const inlineTags = [
        'a', 'abbr', 'b', 'bdi', 'bdo', 'big', 'cite', 'code', 'data', 'del', 'dfn',
        'em', 'font', 'i', 'ins', 'kbd', 'label', 'mark', 'q', 'rb', 's',
        'samp', 'small', 'span', 'strike', 'strong', 'sub', 'sup', 'time', 'tt',
        'u', 'var', 'ruby',
    ];
    const skippedTags = ['rt', 'rp', 'rtc', 'script', 'style', 'noscript', 'svg', 'math', 'template'];

    it.each(inlineTags)('<%s> flows inside its paragraph', (tag) => {
        const doc = parse(`<p>a<${tag}>b</${tag}>c</p>`);

        expect(listTextsOf(doc)).toEqual(['abc']);
    });

    it.each(['div', 'li', 'blockquote', 'h2', 'section'])('<%s> is a block of its own', (tag) => {
        const doc = parse(`<p>a</p><${tag}>b</${tag}>`);

        expect(listTextsOf(doc)).toEqual(['a', 'b']);
    });

    it.each(skippedTags)('text under <%s> is not read', (tag) => {
        const doc = parse(`<p>a<${tag}>zzz<b>yyy</b></${tag}>b</p>`);

        expect(listTextsOf(doc)).toEqual(['ab']);
    });

    it('does not read text placed directly in a <template> element', () => {
        // A parser keeps a template's content apart; one built by hand can
        // hold text children, which the walker would otherwise reach.
        const doc = parse('<p>a</p>');
        const template = doc.createElementNS('http://www.w3.org/1999/xhtml', 'template');
        template.appendChild(doc.createTextNode('zzz'));
        doc.body.appendChild(template);

        expect(listTextsOf(doc)).toEqual(['a']);
    });

    it('reads an element from a namespace that has no style object', () => {
        const doc = parse('<p>a<x xmlns="urn:test">b</x></p>');

        // An element the vocabulary does not know is a block of its own.
        expect(listTextsOf(doc)).toEqual(['a', 'b']);
    });

    it('does not start a block on blank text that follows another block', () => {
        const doc = parse('<div><p>a</p> </div>');

        expect(bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set())).toHaveLength(1);
    });
});

describe('BookTextBlockDataSource', () => {
    describe('collect', () => {
        it('returns one block per paragraph, in reading order', () => {
            const doc = parse('<h1>Title</h1><p>First.</p><p>Second.</p>');

            expect(listTextsOf(doc)).toEqual(['Title', 'First.', 'Second.']);
        });

        it('keeps inline markup inside its paragraph', () => {
            const doc = parse('<p>One <em>two</em> <a href="#x">three</a><span>!</span></p>');

            expect(listTextsOf(doc)).toEqual(['One two three!']);
        });

        it('reads ruby base text and skips rt / rp (zhuyin and furigana)', () => {
            const doc = parse(
                '<p><ruby>漢<rp>(</rp><rt>ㄏㄢˋ</rt><rp>)</rp></ruby>'
                + '<ruby>字<rt>ㄗˋ</rt></ruby>很<ruby>難<rt>ㄋㄢˊ</rt></ruby></p>',
            );

            expect(listTextsOf(doc)).toEqual(['漢字很難']);
        });

        it('skips readings written straight inside <rtc>', () => {
            const doc = parse('<p><ruby>漢字<rtc>かんじ</rtc></ruby>です</p>');

            expect(listTextsOf(doc)).toEqual(['漢字です']);
        });

        it('skips aria-hidden="true", the hidden attribute and inline display:none', () => {
            const doc = parse(
                '<p>keep</p>'
                + '<p aria-hidden="true">aria</p>'
                + '<p hidden="hidden">attr</p>'
                + '<p style="display:none">inline</p>'
                + '<p>kept <span aria-hidden="true">inner</span>too</p>'
                + '<p aria-hidden="false">visible</p>',
            );

            expect(listTextsOf(doc)).toEqual(['keep', 'kept too', 'visible']);
        });

        it('skips a descendant of a hidden node', () => {
            const doc = parse('<div aria-hidden="true"><p>deep <b>nested</b></p></div><p>shown</p>');

            expect(listTextsOf(doc)).toEqual(['shown']);
        });

        it('skips script, style and svg text', () => {
            const doc = parse(
                '<p>a</p><script>var x = 1;</script><style>p { color: red }</style>'
                + '<svg xmlns="http://www.w3.org/2000/svg"><title>pic</title></svg>',
            );

            expect(listTextsOf(doc)).toEqual(['a']);
        });

        it('reads text hidden only by a stylesheet, laid out or not', () => {
            const html = '<style>.gone { display: none }</style>'
                + '<p class="gone">hidden</p><p>shown</p>';
            document.body.innerHTML = html;

            expect(listTextsOf(document)).toEqual(['hidden', 'shown']);
            expect(listTextsOf(parse(html))).toEqual(['hidden', 'shown']);
            document.body.innerHTML = '';
        });

        it('returns an empty array for a section with no readable text', () => {
            const doc = parse('<p>   </p><p aria-hidden="true">x</p><img src="a.png"/>');

            expect(bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set())).toEqual([]);
        });

        it('splits a block around a nested block, and rejoins no text across it', () => {
            const doc = parse('<div>before<p>inner</p>after</div>');

            expect(listTextsOf(doc)).toEqual(['before', 'inner', 'after']);
        });

        it('collapses whitespace runs, including line breaks, in a block', () => {
            const doc = parse('<p>  a \n   b\t c  </p>');

            expect(listTextsOf(doc)).toEqual(['a b c']);
        });

        it('lists each block\'s text nodes in the order they are read', () => {
            const doc = parse('<p>x<b>y</b>z</p>');

            const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());

            expect(listNodesOf(block).map((node) => node.data)).toEqual(['x', 'y', 'z']);
            expect(block.container.localName).toBe('p');
        });
    });

    describe('line breaks', () => {
        it('reads a <br> between two lines as a newline', () => {
            const doc = parse('<p>line one<br/>line two</p>');

            expect(listTextsOf(doc)).toEqual(['line one\nline two']);
        });

        it('reads a <br> in Chinese verse as a newline', () => {
            const doc = parse('<p>床前明月光<br/>疑是地上霜</p>');

            expect(listTextsOf(doc)).toEqual(['床前明月光\n疑是地上霜']);
        });

        it('reads a run of <br>s as a single newline', () => {
            expect(listTextsOf(parse('<p>a<br/><br/><br/>b</p>'))).toEqual(['a\nb']);
            expect(listTextsOf(parse('<p>a<br/>\n  <br/>b</p>'))).toEqual(['a\nb']);
        });

        it('drops the spaces around a <br>', () => {
            expect(listTextsOf(parse('<p>a <br/> b</p>'))).toEqual(['a\nb']);
            expect(listTextsOf(parse('<p>a<br/> b</p>'))).toEqual(['a\nb']);
            expect(listTextsOf(parse('<p>a <br/>b</p>'))).toEqual(['a\nb']);
        });

        it('reads no newline for a <br> at the start or the end of a block', () => {
            const doc = parse('<p><br/>a<br/>b<br/></p>');

            expect(listTextsOf(doc)).toEqual(['a\nb']);
        });

        it('reads a <br> inside an inline element', () => {
            const doc = parse('<p>a<i>x<br/>y</i>z</p>');

            expect(listTextsOf(doc)).toEqual(['ax\nyz']);
        });

        it.each([
            ['the hidden attribute', 'a<span hidden="hidden"><br/></span>b'],
            ['aria-hidden on the <br>', 'a<br aria-hidden="true"/>b'],
            ['inline display:none', 'a<br style="display:none"/>b'],
            ['<rt>', 'a<rt><br/></rt>b'],
            ['<script>', 'a<script><br/></script>b'],
        ])('reads no newline for a <br> hidden by %s', (_label, inner) => {
            const doc = parse(`<p>${inner}</p>`);

            expect(listTextsOf(doc)).toEqual(['ab']);
        });

        it('does not count a <br> that belongs to a nested block for the outer block', () => {
            const doc = parse('<div>a<p><br/></p>b</div>');

            expect(listTextsOf(doc)).toEqual(['ab']);
        });
    });

    describe('findContainer', () => {
        it('is the nearest non-inline ancestor of a text node', () => {
            const doc = parse('<section><p>a <i>b</i></p></section>');
            const italic = doc.getElementsByTagName('i')[0];

            expect(bookTextBlockDataSource.findContainer(italic.firstChild!).localName).toBe('p');
            expect(bookTextBlockDataSource.findContainer(italic).localName).toBe('p');
        });

        it('is the document element for a text node outside any element', () => {
            const doc = parse('<p>a</p>');
            const detached = doc.createTextNode('x');

            expect(bookTextBlockDataSource.findContainer(detached)).toBe(doc.documentElement);
        });

        it('stops at an inline root with no parent', () => {
            const doc = parse('');
            const orphan = doc.createElement('span');

            expect(bookTextBlockDataSource.findContainer(orphan)).toBe(orphan);
        });
    });
});

describe('BookTextBlockDataSource — offsets into the read text', () => {
    /** The text [range] selects. */
    function readTextOfRange(range: Range | null): string | null {
        return range === null ? null : range.toString();
    }

    it('reads the same text as collapsing whitespace with a regex and trimming', () => {
        const whitespace = [' ', '\t', '\n', '\r', ' ', '　', '﻿', ' ', '\u000b', '\u000c'];
        const html = whitespace.map((ws, i) => `<p>${ws}a${ws}${ws}b<i>${ws}c</i>${ws}${i}${ws}</p>`).join('')
            + '<p>\u{20BB7} x<b> </b> y</p>';
        const doc = parse(html);

        for (const block of bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set())) {
            const regex = listNodesOf(block).map((node) => node.data).join('').replace(/\s+/g, ' ').trim();
            const reading = bookTextBlockDataSource.readBlock(block);

            expect(reading.text).toBe(regex);
            expect(reading.positions).toHaveLength(regex.length);
        }
    });

    it('places each character, a whitespace run at its first code unit', () => {
        const doc = parse('<p>  a \n b<i>c </i></p>');
        const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());

        const { positions } = bookTextBlockDataSource.readBlock(block);

        expect(positions.map(({ node, offset }) => [node.data, offset])).toEqual([
            ['  a \n b', 2], ['  a \n b', 3], ['  a \n b', 6], ['c ', 0],
        ]);
    });

    it('maps a range inside one text node', () => {
        const positions = readPositionsOfFirstBlock(parse('<p>  Hello   world. Again.</p>'));

        // Read text: "Hello world. Again."
        expect(readTextOfRange(bookTextBlockDataSource.buildRangeBetween(positions, 6, 12))).toBe('world.');
        expect(readTextOfRange(bookTextBlockDataSource.buildRangeBetween(positions, 0, 19))).toBe('Hello   world. Again.');
    });

    it('maps a range across inline markup', () => {
        const positions = readPositionsOfFirstBlock(parse('<p>One <b>two</b> three.</p>'));

        expect(readTextOfRange(bookTextBlockDataSource.buildRangeBetween(positions, 2, 9))).toBe('e two t');
    });

    it('skips ruby annotations as the read text does', () => {
        const doc = parse('<p><ruby>漢<rp>(</rp><rt>ㄏㄢˋ</rt><rp>)</rp></ruby>字很<ruby>難<rt>ㄋㄢˊ</rt></ruby>。</p>');
        const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());
        const reading = bookTextBlockDataSource.readBlock(block);
        expect(reading.text).toBe('漢字很難。');

        const range = bookTextBlockDataSource.buildRangeBetween(reading.positions, 1, 4);

        expect(range?.startContainer.textContent).toBe('字很');
        expect(range?.startOffset).toBe(0);
        expect(range?.endContainer.textContent).toBe('難');
        expect(range?.endOffset).toBe(1);
    });

    it('skips hidden text as the read text does', () => {
        const doc = parse('<p>Seen <span aria-hidden="true">unseen</span>and '
            + '<span style="display:none">gone</span>kept.</p>');
        const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());
        const reading = bookTextBlockDataSource.readBlock(block);
        expect(reading.text).toBe('Seen and kept.');

        const range = bookTextBlockDataSource.buildRangeBetween(reading.positions, 9, 14);

        expect(range?.startContainer.textContent).toBe('kept.');
        expect(range?.startOffset).toBe(0);
        expect(range?.endOffset).toBe(5);
    });

    it('maps the whole text up to its last character', () => {
        const positions = readPositionsOfFirstBlock(parse('<p>Hello</p>'));

        expect(readTextOfRange(bookTextBlockDataSource.buildRangeBetween(positions, 0, 5))).toBe('Hello');
        expect(readTextOfRange(bookTextBlockDataSource.buildRangeBetween(positions, 4, 5))).toBe('o');
    });
});

/** A block, and the bare empty text node it holds. */
class BlockWithEmptyText {
    constructor(readonly block: BookTextBlockEntity, readonly empty: Text) {}
}

describe('BookTextBlockDataSource — a <br> before an empty text node', () => {
    /** `<p>a<br/>{empty text}b</p>`, the empty node being a bare Text. */
    function buildBlockWithEmptyTextAfterBr(): BlockWithEmptyText {
        const doc = parse('<p>a<br/>b</p>');
        const empty = doc.createTextNode('');
        const lineBreak = doc.getElementsByTagName('br')[0];
        lineBreak.parentNode!.insertBefore(empty, lineBreak.nextSibling);
        const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());
        return new BlockWithEmptyText(block, empty);
    }

    it('reads the same text and anchors the newline on a node with data', () => {
        const { block, empty } = buildBlockWithEmptyTextAfterBr();

        const reading = bookTextBlockDataSource.readBlock(block);

        expect(listNodesOf(block)).toContain(empty);
        expect(reading.text).toBe('a\nb');
        expect(reading.positions[1].node.data.length).toBeGreaterThan(0);
        expect(reading.positions[1].node.data).toBe('b');
        expect(reading.positions[1].offset).toBe(0);
    });

    it('places each read character of "a <br/>b" on its own source character', () => {
        const doc = parse('<p>a <br/>b</p>');
        const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());

        const reading = bookTextBlockDataSource.readBlock(block);

        expect(reading.text).toBe('a\nb');
        expect(reading.positions).toHaveLength(3);
        // The newline sits on the first character after the break.
        expect(reading.positions.map((p) => p.node.data[p.offset])).toEqual(['a', 'b', 'b']);
    });

    it('reads an empty element after the <br> like no element', () => {
        const doc = parse('<p>a<br/><span></span>b</p>');
        const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());

        const reading = bookTextBlockDataSource.readBlock(block);

        expect(reading.text).toBe('a\nb');
        expect(reading.positions[1].node.data.length).toBeGreaterThan(0);
    });

    it('covers the text up to the newline without throwing', () => {
        const { block } = buildBlockWithEmptyTextAfterBr();
        const { positions } = bookTextBlockDataSource.readBlock(block);

        function readRange(): Range | null {
            return bookTextBlockDataSource.buildRangeBetween(positions, 0, 2);
        }
        expect(readRange).not.toThrow();

        const range = readRange();
        expect(range).not.toBeNull();
        expect(range?.toString()).toContain('a');
    });

    it('clamps a position past the end of its node instead of throwing', () => {
        const doc = parse('<p>ab</p>');
        const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());
        const empty = doc.createTextNode('');
        const reading = bookTextBlockDataSource.readBlock(block);
        const positions: BookTextPositionEntity[] = [reading.positions[0], { node: empty, offset: 0 }];

        function readRange(): Range | null {
            return bookTextBlockDataSource.buildRangeBetween(positions, 0, 2);
        }
        expect(readRange).not.toThrow();

        const range = readRange();
        expect(range?.endContainer).toBe(empty);
        expect(range?.endOffset).toBe(0);
    });
});

describe('BookTextBlockDataSource — buildRangeBetween', () => {
    it('selects across a <br> the text on both sides of it', () => {
        const positions = readPositionsOfFirstBlock(parse('<p>First line<br/>Second line</p>'));

        // Read text: "First line\nSecond line"; a <br> holds no text of its own.
        expect(bookTextBlockDataSource.buildRangeBetween(positions, 6, 17)?.toString()).toBe('lineSecond');
        expect(bookTextBlockDataSource.buildRangeBetween(positions, 6, 17)?.toString()).toContain('Second');
    });

    it.each([
        [-1, 2], [0, 0], [3, 2], [0, 6], [0.5, 2], [0, Number.NaN],
    ])('names no range for offsets %p to %p', (start, end) => {
        const doc = parse('<p>Hello</p>');
        const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());
        const { positions } = bookTextBlockDataSource.readBlock(block);

        expect(bookTextBlockDataSource.buildRangeBetween(positions, start, end)).toBeNull();
    });
});

// the footnote markers a book names (epub:type noteref,
// role doc-noteref), ruby readings and aria-hidden text are not read by either
// voice, and a position counts the text left after they are taken out.
describe('BookTextBlockDataSource — footnote markers', () => {
    const OPS = 'http://www.idpf.org/2007/ops';

    /** A document parsed as XHTML, with the `epub` prefix declared as a book's is. */
    function parseEpub(bodyHtml: string): Document {
        return new DOMParser().parseFromString(
            `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="${OPS}">`
            + `<head><title>t</title></head><body>${bodyHtml}</body></html>`,
            'application/xhtml+xml',
        );
    }

    /** A document parsed as HTML, where `epub:type` keeps no namespace. */
    function parseHtml(bodyHtml: string): Document {
        return new DOMParser().parseFromString(
            `<html><head><title>t</title></head><body>${bodyHtml}</body></html>`,
            'text/html',
        );
    }

    /** The text [range] selects. */
    function readSelected(doc: Document, start: number, end: number): string | undefined {
        return bookTextBlockDataSource.buildRangeBetween(readPositionsOfFirstBlock(doc), start, end)?.toString();
    }

    it('leaves the marker out of the read text and goes on with the next word', () => {
        const doc = parseEpub(
            '<p>Of creation.<sup><a epub:type="noteref" href="#n1">1</a></sup> Philosophers asked.</p>',
        );

        expect(listTextsOf(doc)).toEqual(['Of creation. Philosophers asked.']);
    });

    it('a highlighted range never covers the marker', () => {
        const doc = parseEpub(
            '<p>Of creation.<sup><a epub:type="noteref" href="#n1">1</a></sup> Philosophers asked.</p>',
        );

        expect(readSelected(doc, 0, 12)).toBe('Of creation.');
        expect(readSelected(doc, 13, 25)).toBe('Philosophers');
    });

    it('a marker with the attribute on the outer <a> and the number in a <sup> inside is not read', () => {
        const doc = parseEpub('<p>Text<a epub:type="noteref" href="#n1"><sup>1</sup></a>.</p>');

        expect(listTextsOf(doc)).toEqual(['Text.']);
    });

    it('a marker with the attribute on the outer <sup> is not read', () => {
        const doc = parseEpub('<p>Text<sup epub:type="noteref"><a href="#n1">1</a></sup>.</p>');

        expect(listTextsOf(doc)).toEqual(['Text.']);
    });

    it('a link with only role="doc-noteref" is not read', () => {
        const doc = parseEpub('<p>Text<a role="doc-noteref" href="#n1">1</a>.</p>');

        expect(listTextsOf(doc)).toEqual(['Text.']);
    });

    it('a ruby block reads its base text only', () => {
        const doc = parseEpub('<p><ruby>漢字<rt>かんじ</rt></ruby>を読む。</p>');

        expect(listTextsOf(doc)).toEqual(['漢字を読む。']);
    });

    it('aria-hidden="true" text is not read', () => {
        const doc = parseEpub('<p>前<span aria-hidden="true">※</span>後</p>');

        expect(listTextsOf(doc)).toEqual(['前後']);
    });

    it('a chapter with no marker at all reads exactly the text it reads now', () => {
        const doc = parseEpub(
            '<h1>Title</h1><p>One <em>two</em> <a href="#x">three</a>!</p>'
            + '<p>床前明月光<br/>疑是地上霜</p><p>  spaced \n out  </p>',
        );

        expect(listTextsOf(doc)).toEqual(['Title', 'One two three!', '床前明月光\n疑是地上霜', 'spaced out']);
    });

    it('a superscript link the book does not name a footnote is read', () => {
        const doc = parseEpub('<p>Text<sup><a href="#n1">1</a></sup> more.</p>');

        expect(listTextsOf(doc)).toEqual(['Text1 more.']);
    });

    it('a biblioref and a glossref are read', () => {
        const doc = parseEpub(
            '<p>See <a epub:type="biblioref" href="#b3">[3]</a> and <a epub:type="glossref" href="#g1">詞</a>.</p>',
        );

        expect(listTextsOf(doc)).toEqual(['See [3] and 詞.']);
    });

    it('a marker whose epub:type has no namespace is not read', () => {
        const doc = parseHtml('<p>Text<a epub:type="noteref" href="#n1">1</a>.</p>');

        expect(doc.querySelector('a')?.getAttributeNS(OPS, 'type')).toBeNull();
        expect(listTextsOf(doc)).toEqual(['Text.']);
    });

    it('a marker whose epub:type has the namespace is not read', () => {
        const doc = parseEpub('<p>Text<a epub:type="noteref" href="#n1">1</a>.</p>');

        expect(doc.querySelector('a')?.getAttributeNS(OPS, 'type')).toBe('noteref');
        expect(listTextsOf(doc)).toEqual(['Text.']);
    });

    it.each([
        ['a word and a digit', '<a epub:type="noteref">註1</a>'],
        ['an asterisk', '<a epub:type="noteref">*</a>'],
        ['a longer sentence', '<a epub:type="noteref">see note one</a>'],
    ])('a marker holding %s is not read at all', (_label, marker) => {
        const doc = parseEpub(`<p>Text${marker}.</p>`);

        expect(listTextsOf(doc)).toEqual(['Text.']);
    });

    it('aria-hidden="false" text is read', () => {
        const doc = parseEpub('<p>a<span aria-hidden="false">b</span>c</p>');

        expect(listTextsOf(doc)).toEqual(['abc']);
    });

    it.each([
        ['noteref footnote', '<a epub:type="noteref footnote">1</a>'],
        ['footnote noteref', '<a epub:type="footnote noteref">1</a>'],
        ['two tokens split by extra spaces', '<a epub:type="  noteref   x ">1</a>'],
    ])('epub:type="%s" counts as a footnote marker', (_label, marker) => {
        const doc = parseEpub(`<p>Text${marker}.</p>`);

        expect(listTextsOf(doc)).toEqual(['Text.']);
    });

    it('epub:type="biblioref noteref" counts as a footnote marker', () => {
        const doc = parseEpub('<p>Text<a epub:type="biblioref noteref">1</a>.</p>');

        expect(listTextsOf(doc)).toEqual(['Text.']);
    });

    it('"story.<marker> Next" reads "story. Next", where a sentence ends after "story."', () => {
        const doc = parseEpub('<p>The story.<a epub:type="noteref">1</a> Next sentence.</p>');

        expect(listTextsOf(doc)).toEqual(['The story. Next sentence.']);
    });

    it('Chinese "。<marker>下一句。" reads "。下一句。"', () => {
        const doc = parseEpub('<p>前一句。<a epub:type="noteref">1</a>下一句。</p>');

        expect(listTextsOf(doc)).toEqual(['前一句。下一句。']);
    });

    it('a paragraph holding only a marker is not a block', () => {
        const doc = parseEpub('<p><a epub:type="noteref">1</a></p><p>after</p>');

        expect(listTextsOf(doc)).toEqual(['after']);
    });

    it('a paragraph of only a marker and blanks names no readable position', () => {
        const doc = parseEpub('<p> <sup><a epub:type="noteref">1</a></sup> </p>');

        expect(bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set())).toEqual([]);
    });

    it('a chapter of only markers has no block, as one of only aria-hidden text has none', () => {
        const doc = parseEpub(
            '<p><a epub:type="noteref">1</a></p><p><a role="doc-noteref">2</a></p>',
        );

        expect(bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set())).toEqual([]);
    });

    describe('the blank before a marker', () => {
        it.each([
            ['a blank before, then a full stop', 'the end <a epub:type="noteref">1</a>.', 'the end.'],
            ['a blank before and after', 'word <a epub:type="noteref">1</a> more', 'word more'],
            ['no blank before, a blank after', 'word<a epub:type="noteref">1</a> more', 'word more'],
            ['a blank before, a word right after', 'word <a epub:type="noteref">1</a>more', 'word more'],
            ['a blank before, at the end of the paragraph', 'word <a epub:type="noteref">1</a>', 'word'],
            ['a blank inside an outer <sup>', 'the end <sup><a epub:type="noteref">1</a></sup>.', 'the end.'],
            ['a run of blanks before', 'the end   <a epub:type="noteref">1</a>.', 'the end.'],
            [
                'two markers in a row, then a blank',
                'word <a epub:type="noteref">1</a><a epub:type="noteref">2</a> more',
                'word more',
            ],
            [
                'two markers in a row, then a full stop',
                'word <a epub:type="noteref">1</a><a epub:type="noteref">2</a>.',
                'word.',
            ],
        ])('reads %s as "%s"', (_label, inner, read) => {
            const doc = parseEpub(`<p>${inner}</p>`);

            expect(listTextsOf(doc)).toEqual([read]);
        });

        it('a blank before a marker that has text right after keeps the words apart', () => {
            const doc = parseEpub('<p>word <a epub:type="noteref">1</a>more</p>');
            const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());

            const { text, positions } = bookTextBlockDataSource.readBlock(block);

            expect(text).toBe('word more');
            expect(positions).toHaveLength(text.length);
        });

        it.each([
            ['the end <a epub:type="noteref">1</a>. Then more.', 'the end. Then more.'],
            ['word <a epub:type="noteref">1</a> more', 'word more'],
            ['word <a epub:type="noteref">1</a>more', 'word more'],
        ])('the range of every character of "%s" selects that character of the read text', (inner, read) => {
            const doc = parseEpub(`<p>${inner}</p>`);
            const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());
            const reading = bookTextBlockDataSource.readBlock(block);
            expect(reading.text).toBe(read);

            for (let i = 0; i < read.length; i += 1) {
                const range = bookTextBlockDataSource.buildRangeBetween(reading.positions, i, i + 1);
                const char = read[i];
                // A blank run is placed at its first code unit; the range then
                // holds that blank, never the marker's digit.
                expect(range?.toString()).not.toContain('1');
                if (char !== ' ') {
                    expect(range?.toString()).toBe(char);
                }
            }
        });
    });

    describe('what follows a marker, and which markers count', () => {
        it('a body that is aria-hidden="true" sends no text at all', () => {
            const doc = new DOMParser().parseFromString(
                '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>t</title></head>'
                + '<body aria-hidden="true"><p>x</p></body></html>',
                'application/xhtml+xml',
            );

            expect(bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set())).toEqual([]);
        });

        it('leaving a marker ends its effect: a blank before later punctuation stays', () => {
            const doc = parseEpub('<p>a <a epub:type="noteref">1</a> b <em>.</em></p>');

            expect(listTextsOf(doc)).toEqual(['a b .']);
        });

        it('only a footnote marker takes the blank before it: other skipped text does not', () => {
            expect(listTextsOf(parseEpub('<p>word <span aria-hidden="true">※</span>. tail</p>')))
                .toEqual(['word . tail']);
            expect(listTextsOf(parseEpub('<p>word <ruby>x<rt>y</rt></ruby>. tail</p>')))
                .toEqual(['word x. tail']);
            expect(listTextsOf(parseEpub('<p>word <a href="#n1"><sup>1</sup></a>. tail</p>')))
                .toEqual(['word 1. tail']);
        });

        it('a marker inside a marker is one marker: the blank before them goes once', () => {
            const doc = parseEpub(
                '<p>word <a epub:type="noteref"><span epub:type="noteref"></span>2</a>.</p>',
            );

            expect(listTextsOf(doc)).toEqual(['word.']);
        });

        it('keeps a blank before punctuation that comes after the marker has been passed', () => {
            const doc = parseEpub('<p>word <a epub:type="noteref">1</a> more : end</p>');

            expect(listTextsOf(doc)).toEqual(['word more : end']);
        });

        it('the blank kept after a marker is the one behind it, so a range from it does not cover the marker', () => {
            const positions = readPositionsOfFirstBlock(parseEpub('<p>word <a epub:type="noteref">1</a> more</p>'));

            expect(bookTextBlockDataSource.buildRangeBetween(positions, 4, 9)?.toString()).toBe(' more');
        });

        it('a marker holding only blanks takes nothing out, so the blank before it stays', () => {
            const doc = parseEpub('<p>word <a epub:type="noteref"> </a>. tail</p>');

            expect(listTextsOf(doc)).toEqual(['word . tail']);
        });

        it('a marker inside a nested block does not take the blank out of the outer block', () => {
            const doc = parseEpub('<div>word <p><a epub:type="noteref">1</a></p>. tail</div>');

            expect(listTextsOf(doc)).toEqual(['word . tail']);
        });

        it('a marker whose epub:type is in the OPS namespace under another prefix is not read', () => {
            const doc = new DOMParser().parseFromString(
                '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:ops="http://www.idpf.org/2007/ops">'
                + '<head><title>t</title></head><body><p>word <a ops:type="noteref">1</a>.</p></body></html>',
                'application/xhtml+xml',
            );

            expect(listTextsOf(doc)).toEqual(['word.']);
        });

        it('a marker in a document parsed as HTML, where epub:type is a plain attribute name, is not read', () => {
            const doc = new DOMParser().parseFromString(
                '<html><head><title>t</title></head><body><p>word <a epub:type="noteref">1</a>.</p></body></html>',
                'text/html',
            );

            expect(listTextsOf(doc)).toEqual(['word.']);
        });
    });

    describe('a marker inside another skipped element, and what a new block starts from', () => {
        it.each([
            ['aria-hidden', '<span aria-hidden="true"><a epub:type="noteref">1</a></span>'],
            ['hidden', '<span hidden=""><a epub:type="noteref">1</a></span>'],
            ['display:none', '<span style="display:none"><a epub:type="noteref">1</a></span>'],
            ['a role="doc-noteref" marker', '<span aria-hidden="true"><a role="doc-noteref">1</a></span>'],
            ['a marker that is itself the wrapper', '<span epub:type="noteref"><a epub:type="noteref">1</a></span>'],
        ])('a marker inside %s still takes the blank before it', (_label, inner) => {
            const doc = parseEpub(`<p>word ${inner}. tail</p>`);

            expect(listTextsOf(doc)).toEqual(['word. tail']);
        });

        it('skipped text that holds no marker takes no blank', () => {
            const doc = parseEpub('<p>word <span aria-hidden="true"><b>x</b></span>. tail</p>');

            expect(listTextsOf(doc)).toEqual(['word . tail']);
        });

        it('a marker of only blanks inside another skipped element takes no blank', () => {
            const doc = parseEpub(
                '<p>word <span aria-hidden="true"><a epub:type="noteref"> </a></span>. tail</p>',
            );

            expect(listTextsOf(doc)).toEqual(['word . tail']);
        });

        it('a marker whose text is in a block of its own does not belong to the outer block', () => {
            const doc = parseEpub(
                '<div>word <span aria-hidden="true"><a epub:type="noteref"><p>1</p></a></span>. tail</div>',
            );

            expect(listTextsOf(doc)).toEqual(['word . tail']);
        });

        it('a <br> of one block does not carry into the next block', () => {
            const doc = parseEpub('<div>a<br/><p>x <b>y</b></p></div>');

            expect(listTextsOf(doc)).toEqual(['a', 'x y']);
        });

        it('a marker of one block does not carry into the next block', () => {
            const doc = parseEpub('<div>a <a epub:type="noteref">1</a><p>x <b>.</b></p></div>');

            expect(listTextsOf(doc)).toEqual(['a', 'x .']);
        });

        it('a <br> stays noted across blank text that joins no block', () => {
            const doc = parseEpub('<div>a<br/><p> </p>b</div>');

            expect(listTextsOf(doc)).toEqual(['a\nb']);
        });
    });

    describe('what a block records between its text nodes', () => {
        it('notes a <br> and a marker in the gap where they sit and in no other', () => {
            const doc = parseEpub('<p>a<br/>b <a epub:type="noteref">1</a>c d</p>');

            const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());

            expect(listNodesOf(block).map((node) => node.data)).toEqual(['a', 'b ', 'c d']);
            expect(block.rest.map((run) => run.gapBefore)).toEqual([
                { hasLineBreak: true, hasMarker: false },
                { hasLineBreak: false, hasMarker: true },
            ]);
        });

        it('notes neither for a gap with only inline markup in it', () => {
            const doc = parseEpub('<p>a<b>b</b>c</p>');

            const [block] = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());

            expect(block.rest.map((run) => run.gapBefore)).toEqual([
                { hasLineBreak: false, hasMarker: false },
                { hasLineBreak: false, hasMarker: false },
            ]);
        });
    });
});

describe('BookTextBlockDataSource — a <br> before the first text node', () => {
    it('reads the text after it as the block\'s first node, with no rest', () => {
        const doc = parse('<p><br/>a</p>');

        const blocks = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());

        expect(blocks).toHaveLength(1);
        const [block] = blocks;
        expect(block.first.data).toBe('a');
        expect(block.rest).toEqual([]);
        const reading = bookTextBlockDataSource.readBlock(block);
        expect(reading.text).toBe('a');
        expect(reading.positions[0].node).toBe(block.first);
        expect(reading.positions[0].offset).toBe(0);
    });
});

describe('BookTextBlockDataSource — a gap followed by zero-length text nodes', () => {
    /** One `<p>` holding [parts] in order: a string is a text node, a function builds an element. */
    function readBlockOf(...parts: Array<string | ((doc: Document) => Node)>): BookTextBlockEntity {
        const doc = parse('<p></p>');
        const paragraph = doc.getElementsByTagName('p')[0];
        for (const part of parts) {
            paragraph.appendChild(typeof part === 'string' ? doc.createTextNode(part) : part(doc));
        }
        const blocks = bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set());
        expect(blocks).toHaveLength(1);
        return blocks[0];
    }

    function buildLineBreak(doc: Document): Node {
        return doc.createElement('br');
    }
    function buildMarker(doc: Document): Node {
        const sup = doc.createElement('sup');
        sup.setAttribute('role', 'doc-noteref');
        sup.appendChild(doc.createTextNode('1'));
        return sup;
    }
    function buildSpan(text: string) {
        return (doc: Document): Node => {
            const element = doc.createElement('span');
            element.appendChild(doc.createTextNode(text));
            return element;
        };
    }

    /** Each position as [index of its node in `nodesOf(block)`, offset]. */
    function listPlacesOf(block: BookTextBlockEntity): Array<[number, number]> {
        return bookTextBlockDataSource.readBlock(block).positions
            .map(({ node, offset }) => [listNodesOf(block).indexOf(node), offset]);
    }

    it('a marker followed only by an empty node reads nothing after it, without throwing', () => {
        const block = readBlockOf('a', buildMarker, '');

        expect(bookTextBlockDataSource.readBlock(block).text).toBe('a');
        expect(listPlacesOf(block)).toEqual([[0, 0]]);
    });

    it('a <br> followed only by an empty node places its newline on that node', () => {
        const block = readBlockOf('a', buildLineBreak, '');

        expect(bookTextBlockDataSource.readBlock(block).text).toBe('a\n');
        expect(listPlacesOf(block)).toEqual([[0, 0], [1, 0]]);
        expect(bookTextBlockDataSource.readBlock(block).positions[1].node).toBe(block.rest[0].node);
    });

    it('a <br> followed only by two empty nodes places its newline on the first', () => {
        const block = readBlockOf('a', buildLineBreak, '', '');

        expect(bookTextBlockDataSource.readBlock(block).text).toBe('a\n');
        expect(listPlacesOf(block)).toEqual([[0, 0], [1, 0]]);
    });

    it('a <br> places its newline on the first node after it that has text', () => {
        const block = readBlockOf('a', buildLineBreak, 'b', buildLineBreak, 'c');

        expect(bookTextBlockDataSource.readBlock(block).text).toBe('a\nb\nc');
        expect(listPlacesOf(block)).toEqual([[0, 0], [1, 0], [1, 0], [2, 0], [2, 0]]);
    });

    it('a <br> before an empty node and then text places its newline on that text', () => {
        const block = readBlockOf('a', buildLineBreak, '', 'b');

        expect(bookTextBlockDataSource.readBlock(block).text).toBe('a\nb');
        expect(listPlacesOf(block)[1]).toEqual([2, 0]);
    });

    it.each([
        ['a word after', 'b', 'a b'],
        ['a full stop after', '.', 'a.'],
    ])('a marker before an empty node and then %s reads by that text', (_label, after, read) => {
        const block = readBlockOf('a ', buildMarker, '', after);

        expect(bookTextBlockDataSource.readBlock(block).text).toBe(read);
    });

    it('a marker before text in a later node reads by the first node that has text', () => {
        const block = readBlockOf('a ', buildMarker, buildSpan('b'), buildSpan('.'));

        expect(listNodesOf(block).map((node) => node.data)).toEqual(['a ', 'b', '.']);
        expect(bookTextBlockDataSource.readBlock(block).text).toBe('a b.');
    });
});

// A block records its first text node and, for each later one, the gap before
// it, so the two can never drift apart.
describe('BookTextBlockDataSource — first and rest over random documents', () => {
    /** A small deterministic generator, so a failing document can be replayed. */
    function buildRandom(seed: number): () => number {
        let state = seed;
        return () => {
            state = (state * 1664525 + 1013904223) >>> 0;
            return state / 0x100000000;
        };
    }

    const PIECES = [
        'a', ' b ', '\n', '', 'c d', '<br/>', '<i>x</i>', '<b> </b>', '<span aria-hidden="true">h</span>',
        '<a epub:type="noteref">1</a>', '<sup role="doc-noteref">2</sup>', '<rt>r</rt>', '<!-- c -->',
        '<p>n</p>', '<div>m<p>o</p></div>',
    ];

    function buildRandomBody(next: () => number): string {
        let html = '';
        const blocks = 1 + Math.floor(next() * 3);
        for (let b = 0; b < blocks; b += 1) {
            let inner = '';
            const count = Math.floor(next() * 7);
            for (let i = 0; i < count; i += 1) {
                inner += PIECES[Math.floor(next() * PIECES.length)];
            }
            html += `<p>${inner}</p>`;
        }
        return html;
    }

    it('keeps text nodes in reading order, each once, in 3000 documents', () => {
        const next = buildRandom(20260101);
        for (let n = 0; n < 3000; n += 1) {
            const doc = new DOMParser().parseFromString(
                '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">'
                + `<head><title>t</title></head><body>${buildRandomBody(next)}</body></html>`,
                'application/xhtml+xml',
            );
            const seen = new Set<Text>();
            for (const block of bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set())) {
                const nodes = listNodesOf(block);
                for (let i = 1; i < nodes.length; i += 1) {
                    // Document order: each node follows the one before it.
                    expect(nodes[i - 1].compareDocumentPosition(nodes[i]) & Node.DOCUMENT_POSITION_FOLLOWING)
                        .toBeTruthy();
                }
                for (const node of nodes) {
                    expect(seen.has(node)).toBe(false);
                    seen.add(node);
                }
                const regex = nodes.map((node) => node.data).join('').replace(/\s+/g, ' ').trim();
                expect(bookTextBlockDataSource.readBlock(block).text.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim().length)
                    .toBeLessThanOrEqual(regex.length + nodes.length);
            }
        }
    });
});

// footnote and endnote bodies, whatever sits in an endnotes
// container, page-break markers and pull quotes the book marks are not read;
// what the book does not mark is read.
describe('BookTextBlockDataSource — notes, page breaks and pull quotes', () => {
    const OPS = 'http://www.idpf.org/2007/ops';

    function parseEpub(bodyHtml: string): Document {
        return new DOMParser().parseFromString(
            `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="${OPS}">`
            + `<head><title>t</title></head><body>${bodyHtml}</body></html>`,
            'application/xhtml+xml',
        );
    }

    /** A document parsed as HTML, where `epub:type` keeps no namespace (iOS, gotcha #17). */
    function parseHtml(bodyHtml: string): Document {
        return new DOMParser().parseFromString(
            `<html><head><title>t</title></head><body>${bodyHtml}</body></html>`,
            'text/html',
        );
    }

    const parsers: Array<[string, (bodyHtml: string) => Document]> = [
        ['parsed as XHTML', parseEpub],
        ['parsed as HTML', parseHtml],
    ];

    it.each(parsers)('a footnote body %s is not read', (_label, parse) => {
        const doc = parse('<p>Before.</p><aside epub:type="footnote" id="fn1"><p>Note text.</p></aside><p>After.</p>');

        expect(listTextsOf(doc)).toEqual(['Before.', 'After.']);
    });

    it('a footnote body marked only role="doc-footnote" is not read', () => {
        const doc = parseEpub('<p>Before.</p><aside role="doc-footnote" id="fn1">Note text.</aside><p>After.</p>');

        expect(listTextsOf(doc)).toEqual(['Before.', 'After.']);
    });

    it.each([
        ['endnote', '<ol><li epub:type="endnote" id="en1"><p>Endnote text.</p></li></ol>'],
        ['rearnote', '<ol><li epub:type="rearnote" id="en1"><p>Endnote text.</p></li></ol>'],
        ['doc-endnote', '<ol><li role="doc-endnote" id="en1"><p>Endnote text.</p></li></ol>'],
    ])('an endnote body marked %s is not read', (_label, html) => {
        const doc = parseEpub(`<p>Before.</p>${html}<p>After.</p>`);

        expect(listTextsOf(doc)).toEqual(['Before.', 'After.']);
    });

    it.each(parsers)('an endnote body %s is not read', (_label, parse) => {
        const doc = parse('<p>Before.</p><ol><li epub:type="endnote"><p>Endnote text.</p></li></ol>');

        expect(listTextsOf(doc)).toEqual(['Before.']);
    });

    it.each([
        ['epub:type="pagebreak"', '<div epub:type="pagebreak" title="12">12</div>'],
        ['role="doc-pagebreak"', '<div role="doc-pagebreak">12</div>'],
        ['epub:type="pullquote"', '<aside epub:type="pullquote"><p>Quoted again.</p></aside>'],
        ['role="doc-pullquote"', '<aside role="doc-pullquote"><p>Quoted again.</p></aside>'],
    ])('a %s block is not read', (_label, html) => {
        const doc = parseEpub(`<p>Before.</p>${html}<p>After.</p>`);

        expect(listTextsOf(doc)).toEqual(['Before.', 'After.']);
    });

    it.each(parsers)('a page-break marker and a pull quote %s are not read', (_label, parse) => {
        const doc = parse(
            '<p>Before.</p><span epub:type="pagebreak">12</span>'
            + '<aside epub:type="pullquote">Quoted again.</aside><p>After.</p>',
        );

        expect(listTextsOf(doc)).toEqual(['Before.', 'After.']);
    });

    it('a chapter with a footnote, an endnote, a page break and a pull quote reads only the story', () => {
        const doc = parseEpub(
            '<p>Story one.<a epub:type="noteref" href="#fn1">1</a></p>'
            + '<span epub:type="pagebreak">12</span>'
            + '<aside epub:type="pullquote"><p>Story one.</p></aside>'
            + '<p>Story two.</p>'
            + '<aside epub:type="footnote" id="fn1"><p>Footnote.</p></aside>'
            + '<section epub:type="endnotes"><ol><li epub:type="endnote"><p>Endnote.</p></li></ol></section>',
        );

        expect(listTextsOf(doc)).toEqual(['Story one.', 'Story two.']);
    });

    it('a page-break marker with text inside a sentence is not read, and the sentence stays one block', () => {
        const doc = parseEpub('<p>他走進<span epub:type="pagebreak">12</span>房間。</p>');

        expect(listTextsOf(doc)).toEqual(['他走進房間。']);
    });

    it('an English sentence around a page-break marker reads as one sentence', () => {
        const doc = parseEpub('<p>He walked into <span epub:type="pagebreak" title="12">12</span> the room.</p>');

        expect(listTextsOf(doc)).toEqual(['He walked into the room.']);
    });

    it('a page-break marker is not a footnote marker: the blank before it stays before punctuation', () => {
        // Only a noteref takes the blank in front of it (gotcha #39); a page
        // break is skipped like any other skipped text.
        const doc = parseEpub('<p>word <span epub:type="pagebreak">12</span>. tail</p>');

        expect(listTextsOf(doc)).toEqual(['word . tail']);
    });

    it('a chapter of only endnotes has no block', () => {
        const doc = parseEpub(
            '<section epub:type="endnotes"><ol>'
            + '<li epub:type="endnote" id="en1"><p>One.</p></li>'
            + '<li epub:type="endnote" id="en2"><p>Two.</p></li>'
            + '</ol></section>',
        );

        expect(bookTextBlockDataSource.collect(doc, listEveryTextNodeOf(doc), new Set())).toEqual([]);
    });

    it.each(parsers)('a footnote body %s holding a noteref of its own is not read', (_label, parse) => {
        const doc = parse(
            '<p>Story.</p><aside epub:type="footnote">'
            + '<p>Note <a epub:type="noteref" href="#fn2">2</a> text.</p></aside>',
        );

        expect(listTextsOf(doc)).toEqual(['Story.']);
    });

    it('a footnote body inside another skipped element is not read', () => {
        const doc = parseEpub(
            '<p>Story.</p><div aria-hidden="true"><aside epub:type="footnote"><p>Note.</p></aside></div>'
            + '<section epub:type="endnotes"><ol><li epub:type="endnote">'
            + '<aside epub:type="footnote"><p>Nested.</p></aside></li></ol></section>',
        );

        expect(listTextsOf(doc)).toEqual(['Story.']);
    });

    it('a footnote body is skipped with all its descendants', () => {
        const doc = parseEpub('<aside epub:type="footnote"><div><p>deep <b>nested</b></p></div></aside>');
        const deep = doc.querySelector('b')?.firstChild as Node;

        expect(bookTextBlockDataSource.isSkipped(deep)).toBe(true);
    });

    it('<a epub:type="noteref footnote"> is a marker: not read, and the text around it is', () => {
        const doc = parseEpub('<p>The story.<a epub:type="noteref footnote" href="#fn1">1</a> Next sentence.</p>');

        expect(listTextsOf(doc)).toEqual(['The story. Next sentence.']);
    });

    it('a paragraph inside a <div epub:type="footnote"> is not read', () => {
        const doc = parseEpub('<p>Story.</p><div epub:type="footnote"><p id="fn1">Note.</p></div>');

        expect(listTextsOf(doc)).toEqual(['Story.']);
    });

    it('a note in a footnotes container that carries no marker of its own is not read', () => {
        const doc = parseEpub('<p>Story.</p><section epub:type="footnotes"><p id="fn1">Unmarked note.</p></section>');

        expect(listTextsOf(doc)).toEqual(['Story.']);
    });

    it.each([
        ['epub:type="endnotes"', '<section epub:type="endnotes"><ol><li id="en1"><p>Unmarked note.</p></li></ol></section>'],
        ['epub:type="rearnotes"', '<section epub:type="rearnotes"><ol><li id="en1"><p>Unmarked note.</p></li></ol></section>'],
        ['role="doc-endnotes"', '<section role="doc-endnotes"><ol><li id="en1"><p>Unmarked note.</p></li></ol></section>'],
    ])('a note in a container marked %s is not read, though it carries no marker of its own', (_label, html) => {
        const doc = parseEpub(`<p>Story.</p>${html}<p>After.</p>`);

        expect(listTextsOf(doc)).toEqual(['Story.', 'After.']);
    });

    // notes.xhtml of the test book: the second endnote is reached only
    // by a superscript link and carries no marker of its own.
    it.each(parsers)('the endnotes chapter %s reads only its heading', (_label, parse) => {
        const doc = parse(
            '<h1>尾註</h1><section epub:type="endnotes"><ol>'
            + '<li id="en1" epub:type="endnote"><p>尾註一：有標記的尾註。</p></li>'
            + '<li id="en2"><p>註釋二：這一則沒有標記，只是一個上標連結指過來。</p></li>'
            + '</ol></section>',
        );

        expect(listTextsOf(doc)).toEqual(['尾註']);
    });

    it('text deep in an endnotes container is skipped', () => {
        const doc = parseEpub('<section epub:type="endnotes"><ol><li><p>deep <b>nested</b></p></li></ol></section>');
        const deep = doc.querySelector('b')?.firstChild as Node;

        expect(bookTextBlockDataSource.isSkipped(deep)).toBe(true);
    });

    it('a chapter with none of the markers reads as it does now', () => {
        const doc = parseEpub(
            '<h1>Title</h1><p>One <em>two</em>.</p><aside><p>A sidebar.</p></aside>'
            + '<blockquote><p>A quote.</p></blockquote><p>12</p>',
        );

        expect(listTextsOf(doc)).toEqual(['Title', 'One two.', 'A sidebar.', 'A quote.', '12']);
    });
});

describe('BookTextBlockDataSource.isSkipped — what a screen reader leaves out regardless of layout', () => {
    /** The first text node of [doc] whose data is [data]. */
    function findNodeOf(doc: Document, data: string): Text {
        const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
            if ((node as Text).data === data) {
                return node as Text;
            }
        }
        throw new Error(`no text node "${data}"`);
    }

    it('skips an element with the inert attribute, and everything under it', () => {
        const doc = parse('<div inert="inert"><p>locked <b>away</b></p></div><p>read</p>');

        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'locked '))).toBe(true);
        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'away'))).toBe(true);
        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'read'))).toBe(false);
    });

    it('skips an inert attribute with an empty value', () => {
        const doc = parse('<p inert="">locked</p>');

        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'locked'))).toBe(true);
    });

    it('reads only the first summary of a closed <details>', () => {
        const doc = parse(
            '<details><summary>譯<b>註</b></summary><p>collapsed note</p>loose'
            + '<summary>second summary</summary></details><p>after</p>',
        );

        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, '譯'))).toBe(false);
        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, '註'))).toBe(false);
        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'collapsed note'))).toBe(true);
        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'loose'))).toBe(true);
        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'second summary'))).toBe(true);
        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'after'))).toBe(false);
    });

    it('reads an open <details> in full', () => {
        const doc = parse(
            '<details open="open"><summary>譯註</summary><p>open note</p>loose</details>',
        );

        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, '譯註'))).toBe(false);
        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'open note'))).toBe(false);
        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'loose'))).toBe(false);
    });

    it('skips a closed <details> nested in an open one, but not its summary', () => {
        const doc = parse(
            '<details open="open"><summary>outer</summary>'
            + '<details><summary>inner</summary><p>inner body</p></details></details>',
        );

        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'outer'))).toBe(false);
        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'inner'))).toBe(false);
        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'inner body'))).toBe(true);
    });

    it('skips the whole summary of a closed <details> inside another closed one', () => {
        const doc = parse(
            '<details><summary>outer</summary>'
            + '<details><summary>inner</summary></details></details>',
        );

        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'outer'))).toBe(false);
        expect(bookTextBlockDataSource.isSkipped(findNodeOf(doc, 'inner'))).toBe(true);
    });
});

/** The first text node of [doc] whose data is [data]. */
function findTextNode(doc: Document, data: string): Text {
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        if ((node as Text).data === data) {
            return node as Text;
        }
    }
    throw new Error(`no text node "${data}"`);
}

// the readings a book writes (ruby's rt, rp and rtc) are not
// inverted by the read-aloud mark; everything else that is text is, the text
// `isSkipped` leaves out of the read text included.
describe('BookTextBlockDataSource.isUnderRubyReading — the readings a book writes over its text', () => {
    it('text under rt, rp and rtc, and under an element inside them, is under a reading', () => {
        const doc = parse(
            '<p><ruby>漢<rp>(</rp><rt>かん</rt><rp>)</rp></ruby>'
            + '<ruby><rb>字</rb><rtc>じ</rtc></ruby>'
            + '<ruby>讀<rt><span>よ</span></rt></ruby></p>',
        );

        expect(['(', 'かん', ')', 'じ', 'よ'].map((data) => bookTextBlockDataSource.isUnderRubyReading(findTextNode(doc, data))))
            .toEqual([true, true, true, true, true]);
    });

    it('the rt, rp and rtc elements themselves are under a reading', () => {
        const doc = parse('<p><ruby>漢<rp>(</rp><rt>かん</rt><rp>)</rp></ruby><ruby><rb>字</rb><rtc>じ</rtc></ruby></p>');

        expect(['rt', 'rp', 'rtc'].map((tag) => bookTextBlockDataSource.isUnderRubyReading(doc.querySelector(tag)!)))
            .toEqual([true, true, true]);
    });

    it('the base of a ruby, in rb or bare, and the text around it are not under a reading', () => {
        const doc = parse('<p>前<ruby>漢<rt>かん</rt></ruby><ruby><rb>字</rb><rt>じ</rt></ruby>後</p>');

        expect(['前', '漢', '字', '後'].map((data) => bookTextBlockDataSource.isUnderRubyReading(findTextNode(doc, data))))
            .toEqual([false, false, false, false]);
    });

    it('text isSkipped leaves out of the read text but that is no reading is not under a reading: '
        + 'aria-hidden, a footnote marker, svg and math', () => {
        const doc = parse(
            '<p><span aria-hidden="true">藏</span>'
            + '<a xmlns:epub="http://www.idpf.org/2007/ops" epub:type="noteref" href="#n1">1</a>'
            + '<svg xmlns="http://www.w3.org/2000/svg"><text>圖</text></svg>'
            + '<math xmlns="http://www.w3.org/1998/Math/MathML"><mi>x</mi></math></p>',
        );

        const nodes = ['藏', '1', '圖', 'x'].map((data) => findTextNode(doc, data));
        expect(nodes.map((node) => bookTextBlockDataSource.isSkipped(node))).toEqual([true, true, true, true]);
        expect(nodes.map((node) => bookTextBlockDataSource.isUnderRubyReading(node))).toEqual([false, false, false, false]);
    });
});

describe('BookTextBlockDataSource.isInRubyWithReading — the text a book gives a reading of its own', () => {
    it.each([
        ['one rt', '<ruby>漢<rt>かん</rt></ruby>', ['漢', 'かん']],
        ['rb and rp', '<ruby><rb>漢</rb><rp>(</rp><rt>かん</rt><rp>)</rp></ruby>', ['漢', '(', 'かん']],
        ['rtc', '<ruby><rb>漢</rb><rtc>かん</rtc></ruby>', ['漢', 'かん']],
        ['a reading for each character', '<ruby>圖<rt>と</rt>書<rt>しょ</rt></ruby>', ['圖', '書']],
        ['an empty rt over the kana', '<ruby>取<rt>と</rt>り<rt></rt></ruby>', ['取', 'り']],
        ['an element inside the ruby', '<ruby><b>漢</b><rt><i>かん</i></rt></ruby>', ['漢', 'かん']],
    ])('%s: true', (_name, html, texts) => {
        const doc = parse(`<p>${html}</p>`);

        expect(texts.map((data) => bookTextBlockDataSource.isInRubyWithReading(findTextNode(doc, data))))
            .toEqual(texts.map(() => true));
    });

    it.each([
        ['text beside a ruby', '前<ruby>漢<rt>かん</rt></ruby>', '前'],
        ['a ruby with no rt', '<ruby>漢</ruby>', '漢'],
        ['a ruby whose readings are blank', '<ruby>漢<rt> </rt>字<rt></rt></ruby>', '漢'],
        ['a ruby with brackets alone', '<ruby>漢<rp>(</rp><rp>)</rp></ruby>', '漢'],
    ])('%s: false', (_name, html, data) => {
        const doc = parse(`<p>${html}</p>`);

        expect(bookTextBlockDataSource.isInRubyWithReading(findTextNode(doc, data))).toBe(false);
    });
});

// the mark is on the text only, so the read-aloud mark cuts a
// picture beside the text out of its band. A picture is an element that draws
// an image, a video, a player or another document, not text; an svg's own
// text is drawn by the picture, while every other picture's fallback text is
// text like any other.
describe('BookTextBlockDataSource.isPicture, isUnderSvg and findPicturesUnder — what the read-aloud mark takes for a picture', () => {
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const MATHML_NS = 'http://www.w3.org/1998/Math/MathML';

    /** Each picture tag, with a picture of it. */
    const PICTURE_TAG_HTML: Array<[string, string]> = [
        ['img', '<img src="a.png" alt=""/>'],
        ['svg', `<svg xmlns="${SVG_NS}"><rect width="1" height="1"/></svg>`],
        ['video', '<video src="a.mp4"></video>'],
        ['audio', '<audio src="a.mp3" controls="controls"></audio>'],
        ['canvas', '<canvas></canvas>'],
        ['object', '<object data="a.svg" type="image/svg+xml"></object>'],
        ['embed', '<embed src="a.svg"/>'],
        ['iframe', '<iframe src="a.xhtml"></iframe>'],
    ];

    it.each(PICTURE_TAG_HTML)('<%s> is a picture', (tag, html) => {
        const doc = parse(`<p>前${html}後</p>`);

        expect(bookTextBlockDataSource.isPicture(doc.querySelector('p')!.children[0])).toBe(true);
        expect(doc.querySelector('p')!.children[0].localName).toBe(tag);
    });

    it('<picture> (it shows its img), <math> (text), <span> and a text node are no picture', () => {
        const doc = parse(
            '<p><picture><img src="a.png" alt=""/></picture>'
            + `<math xmlns="${MATHML_NS}"><mi>x</mi></math><span>字</span>文</p>`,
        );

        const nodes: Node[] = [
            doc.querySelector('picture')!,
            doc.querySelector('p')!.children[1],
            doc.querySelector('span')!,
            findTextNode(doc, '文'),
        ];
        expect(nodes.map((node) => bookTextBlockDataSource.isPicture(node))).toEqual([false, false, false, false]);
    });

    it('a formula drawn as a picture is one, and it and its text are under a drawn formula', () => {
        const doc = parse(
            `<p>前<math xmlns="${MATHML_NS}" class="reader-formula"><mi>x</mi></math>`
            + `<math xmlns="${MATHML_NS}"><mi>y</mi></math><i class="reader-formula">後</i></p>`,
        );
        const [drawn, plain, other] = Array.from(doc.querySelector('p')!.children);

        expect([drawn, plain, other].map((node) => bookTextBlockDataSource.isPicture(node))).toEqual([true, false, false]);
        expect(bookTextBlockDataSource.findPicturesUnder(doc.body)).toEqual([drawn]);
        expect([drawn, findTextNode(doc, 'x'), plain, findTextNode(doc, 'y'), findTextNode(doc, '前'), findTextNode(doc, '後')]
            .map((node) => bookTextBlockDataSource.isUnderDrawnFormula(node))).toEqual([true, true, false, false, false, false]);
    });

    it('an svg and the text of its <text> are under an svg', () => {
        const doc = parse(`<p>前<svg xmlns="${SVG_NS}"><g><text>圖</text></g></svg>後</p>`);

        expect([
            bookTextBlockDataSource.isUnderSvg(doc.querySelector('p')!.children[0]),
            bookTextBlockDataSource.isUnderSvg(findTextNode(doc, '圖')),
        ]).toEqual([true, true]);
    });

    it('fallback text in an object or a video, text in math, and the text around an svg '
        + 'are not under an svg', () => {
        const doc = parse(
            '<p>前<object data="a.svg" type="image/svg+xml">替代文字</object>'
            + '<video src="a.mp4">不支援影片</video>'
            + `<math xmlns="${MATHML_NS}"><mi>x</mi></math>`
            + `<svg xmlns="${SVG_NS}"><text>圖</text></svg>後</p>`,
        );

        expect(['替代文字', '不支援影片', 'x', '前', '後'].map((data) => bookTextBlockDataSource.isUnderSvg(findTextNode(doc, data))))
            .toEqual([false, false, false, false, false]);
    });

    // The read-aloud mark cuts every floated picture of a text node's block
    // out of its band: a book may float any kind of picture, not only an img.
    it('findPicturesUnder: every picture tag under the element, one nested in a span, '
        + 'in document order, and no span, picture or math', () => {
        const [first, ...others] = PICTURE_TAG_HTML.map(([, html]) => html);
        const doc = parse(
            `<div><span>${first}</span><span>字</span><picture></picture>`
            + `<math xmlns="${MATHML_NS}"><mi>x</mi></math>${others.join('')}</div>`,
        );

        expect(bookTextBlockDataSource.findPicturesUnder(doc.querySelector('div')!).map((element) => element.localName))
            .toEqual(PICTURE_TAG_HTML.map(([tag]) => tag));
    });
});
