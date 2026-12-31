import { buildLookupDocumentRepository } from '../../../../support/LookupTaps';
import { firePointer } from '../../../../support/FirePointer';
import { LookupBlockTextEntity } from '@src/features/lookup/domain/entities/LookupBlockTextEntity';
import { LookupTextPointEntity } from '@src/features/lookup/domain/entities/LookupTextPointEntity';
import { LookupTextSpanEntity } from '@src/features/lookup/domain/entities/LookupTextSpanEntity';

/** A pointer event of [type] at ([x], [y]); jsdom has no `PointerEvent`. */
function buildPointerEvent(type: string, x: number, y: number): Event {
    const event = new Event(type, { bubbles: true });
    Object.defineProperties(event, { clientX: { value: x }, clientY: { value: y } });
    return event;
}

/** `LookupDocumentRepositoryImpl.listenTaps`: what the document's pointers tell the listener. */
describe('LookupDocumentRepositoryImpl.listenTaps', () => {
    it('a pointerdown tells the listener where it went down', () => {
        const doc = document.implementation.createHTMLDocument('t');
        const listener = { onTapStart: jest.fn(), onTapEnd: jest.fn() };
        buildLookupDocumentRepository().listenTaps(doc, listener);

        doc.body.dispatchEvent(buildPointerEvent('pointerdown', 12, 34));

        expect(listener.onTapStart).toHaveBeenCalledTimes(1);
        expect(listener.onTapStart).toHaveBeenCalledWith(expect.objectContaining({ x: 12, y: 34 }));
        expect(listener.onTapEnd).not.toHaveBeenCalled();
    });

    it('a pointerup tells the listener the document, the place and the element under the finger', () => {
        const doc = document.implementation.createHTMLDocument('t');
        const listener = { onTapStart: jest.fn(), onTapEnd: jest.fn() };
        buildLookupDocumentRepository().listenTaps(doc, listener);

        doc.body.dispatchEvent(buildPointerEvent('pointerup', 56, 78));

        expect(listener.onTapEnd).toHaveBeenCalledTimes(1);
        expect(listener.onTapEnd).toHaveBeenCalledWith(expect.objectContaining({
            doc, x: 56, y: 78, target: doc.body,
        }));
        expect(listener.onTapStart).not.toHaveBeenCalled();
    });

    it('both tell the listener the timeStamp of their own event', () => {
        const doc = document.implementation.createHTMLDocument('t');
        const listener = { onTapStart: jest.fn(), onTapEnd: jest.fn() };
        buildLookupDocumentRepository().listenTaps(doc, listener);

        firePointer(doc.body, 'pointerdown', 1, 2, { timeStamp: 5000 });
        firePointer(doc.body, 'pointerup', 1, 2, { timeStamp: 5301 });

        expect(listener.onTapStart).toHaveBeenCalledWith(expect.objectContaining({ time: 5000 }));
        expect(listener.onTapEnd).toHaveBeenCalledWith(expect.objectContaining({ time: 5301 }));
    });
});

describe('LookupDocumentRepositoryImpl.readBlockText', () => {
    const INLINE = [
        'a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'data', 'del', 'dfn', 'em', 'font', 'i',
        'ins', 'kbd', 'mark', 'q', 'rb', 'ruby', 's', 'samp', 'small', 'span',
        'strong', 'sub', 'sup', 'time', 'tt', 'u', 'var',
    ];

    /** Reads the block text of a tap at [offset] of the text inside <[tag]> in a paragraph. */
    function readInside(tag: string, offset: number) {
        const doc = document.implementation.createHTMLDocument('test');
        const p = doc.createElement('p');
        p.innerHTML = `Then she <${tag}>gave</${tag}> up.`;
        doc.body.appendChild(p);
        const node = p.querySelector(tag)!.firstChild as Text;
        const repository = buildLookupDocumentRepository();
        return repository.readBlockText(new LookupTextPointEntity(node, offset, node.data));
    }

    it.each(INLINE)('reads across <%s>, an element inside a line', (tag) => {
        const block = readInside(tag, 2);
        expect(block.text).toBe('Then she gave up.');
        expect(block.nodeStart).toBe(9);
        expect(block.offset).toBe(11);
    });

    it.each(['div', 'li', 'h1', 'blockquote', 'section'])('stops at <%s>, a block', (tag) => {
        const block = readInside(tag, 1);
        expect(block.text).toBe('gave');
        expect(block.nodeStart).toBe(0);
        expect(block.offset).toBe(1);
    });

    it('reads a tag written in capitals as the same tag', () => {
        const doc = document.implementation.createDocument('http://www.w3.org/1999/xhtml', 'html', null);
        const body = doc.createElementNS('http://www.w3.org/1999/xhtml', 'body');
        doc.documentElement.appendChild(body);
        const p = doc.createElementNS('http://www.w3.org/1999/xhtml', 'p');
        const em = doc.createElementNS('http://www.w3.org/1999/xhtml', 'EM');
        em.appendChild(doc.createTextNode('gave'));
        p.append('she ', em, ' up');
        body.appendChild(p);
        const node = em.firstChild as Text;
        const repository = buildLookupDocumentRepository();
        expect(repository.readBlockText(new LookupTextPointEntity(node, 0, node.data)).text).toBe('she gave up');
    });

    it('stops at the root when the text sits in inline elements only', () => {
        const doc = document.implementation.createHTMLDocument('test');
        doc.body.innerHTML = '';
        const span = doc.createElement('span');
        span.textContent = 'word';
        doc.body.appendChild(span);
        const node = span.firstChild as Text;
        const repository = buildLookupDocumentRepository();
        expect(repository.readBlockText(new LookupTextPointEntity(node, 0, node.data)).text).toBe('word');
    });
});

/** A paragraph holding [html], in a document of its own. */
function buildParagraph(html: string): HTMLParagraphElement {
    const doc = document.implementation.createHTMLDocument('test');
    const p = doc.createElement('p');
    p.innerHTML = html;
    doc.body.appendChild(p);
    return p;
}

describe('LookupDocumentRepositoryImpl: the elements the block is read across', () => {
    /** The point at the start of [node]. */
    function buildPointAt(node: Node): LookupTextPointEntity {
        const text = node as Text;
        return new LookupTextPointEntity(text, 0, text.data);
    }

    it.each(['big', 'strike', 'label'])('[S9] readBlockText reads across <%s>', (tag) => {
        const p = buildParagraph(`Then she <${tag}>gave</${tag}> up.`);

        const block = buildLookupDocumentRepository()
            .readBlockText(buildPointAt(p.querySelector(tag)!.firstChild!));

        expect(block).toEqual(new LookupBlockTextEntity('Then she gave up.', 9, 9));
    });

    it.each(['big', 'strike', 'label'])('[S9] readBlockLines reads across <%s>', (tag) => {
        const p = buildParagraph(`Then she <${tag}>gave</${tag}> up.`);

        const block = buildLookupDocumentRepository()
            .readBlockLines(p.ownerDocument, buildPointAt(p.querySelector(tag)!.firstChild!));

        expect(block).toEqual(new LookupBlockTextEntity('Then she gave up.', 9, 9));
    });

    it.each(['big', 'strike', 'label'])('[S9] buildBlockRange covers a span across <%s>', (tag) => {
        const p = buildParagraph(`Then she <${tag}>ga</${tag}>ve up.`);

        const range = buildLookupDocumentRepository().buildBlockRange(
            p.ownerDocument,
            buildPointAt(p.querySelector(tag)!.firstChild!),
            new LookupTextSpanEntity(9, 4),
        );

        expect(range.toString()).toBe('gave');
    });

    it.each(['big', 'strike', 'label'])('[S9] a block around a <%s> still ends the block', (tag) => {
        const p = buildParagraph(`before <span><${tag}>gave</${tag}></span>`);
        const div = p.ownerDocument.createElement('div');
        div.innerHTML = `<${tag}>gave</${tag}> up`;
        p.appendChild(div);

        const block = buildLookupDocumentRepository()
            .readBlockText(buildPointAt(div.querySelector(tag)!.firstChild!));

        expect(block).toEqual(new LookupBlockTextEntity('gave up', 0, 0));
    });
});

describe('LookupDocumentRepositoryImpl.readBlockLines', () => {
    /** Reads the paragraph [html] for a tap at [offset] of the text of its first <[tag]>. */
    function readAround(html: string, tag: string, offset: number) {
        const doc = document.implementation.createHTMLDocument('test');
        const p = doc.createElement('p');
        p.innerHTML = html;
        doc.body.appendChild(p);
        const node = p.querySelector(tag)!.firstChild as Text;
        return buildLookupDocumentRepository().readBlockLines(
            doc,
            new LookupTextPointEntity(node, offset, node.data),
        );
    }

    it('leaves out the readings and their brackets', () => {
        const html = '毎<ruby>日<rp>(</rp><rt>にち</rt><rp>)</rp></ruby><b>食べた</b>。';
        expect(readAround(html, 'b', 1)).toEqual(new LookupBlockTextEntity('毎日食べた。', 3, 2));
    });

    it('leaves out readings kept in a container of their own', () => {
        const html = '<ruby>日<rtc>にち</rtc></ruby><b>本</b>';
        expect(readAround(html, 'b', 0)).toEqual(new LookupBlockTextEntity('日本', 1, 1));
    });

    it('breaks the line at a line break, not at an element inside a line', () => {
        expect(readAround('One<br>two <i>three</i>', 'i', 0)).toEqual(
            new LookupBlockTextEntity('One\ntwo three', 8, 8),
        );
    });

    it('goes on past a <wbr>, where a line may break', () => {
        expect(readAround('超<wbr><b>巨大</b>な猫', 'b', 0)).toEqual(new LookupBlockTextEntity('超巨大な猫', 1, 1));
    });

    it('reads nothing for a tap on a reading', () => {
        expect(readAround('<ruby>日<rt>にち</rt></ruby>', 'rt', 0)).toBeNull();
    });
});

describe('LookupDocumentRepositoryImpl.readUnbrokenText', () => {
    /** Reads around [offset] of the text node numbered [index] of the paragraph [html]. */
    function readAround(html: string, index: number, offset: number): LookupBlockTextEntity {
        const node = listTextNodes(buildParagraph(html))[index];
        return buildLookupDocumentRepository()
            .readUnbrokenText(new LookupTextPointEntity(node, offset, node.data));
    }

    it.each([
        ['the whole block when nothing breaks it', '前<ruby>面喰<rt>めんくら</rt></ruby>っ<b>た</b>。', 1, 1, '前面喰った。', 2, 1],
        ['the first line', '一<b>二</b><br>三四<br>五', 1, 0, '一二', 1, 1],
        ['a line between two others', '一二<br><b>三</b>四<br>五', 2, 0, '三四', 1, 1],
        ['the last line', '一二<br>三四<br>五<b>六</b>', 3, 0, '五六', 1, 1],
        ['up to an image', '一二<img src="a.png">三四', 0, 1, '一二', 1, 0],
        ['up to the number of a footnote', '一二<sup><a href="#n">1</a></sup>三四', 2, 0, '三四', 0, 0],
        ['a space the book writes as text', '一 二<br>三', 0, 2, '一 二', 2, 0],
    ])('reads %s', (_what, html, index, offset, text, textOffset, nodeStart) => {
        expect(readAround(html, index, offset)).toEqual(new LookupBlockTextEntity(text, textOffset, nodeStart));
    });
});

describe('LookupDocumentRepositoryImpl.listTextBoxes', () => {
    // jsdom has no `getClientRects` to give back.
    afterEach(() => {
        Reflect.deleteProperty(Range.prototype, 'getClientRects');
    });

    /** The characters each box of [range] is of, in the order of the boxes. */
    function listBoxedTexts(range: Range): string[] {
        const boxedTexts: string[] = [];
        Range.prototype.getClientRects = function read(this: Range): DOMRectList {
            boxedTexts.push(this.toString());
            return [new DOMRect(boxedTexts.length, 0, 1, 1)] as unknown as DOMRectList;
        };
        const boxes = buildLookupDocumentRepository().listTextBoxes(range);
        expect(boxes.map((box) => box.x)).toEqual(boxedTexts.map((_text, index) => index + 1));
        return boxedTexts;
    }

    /** The range from [start] of the text node numbered [first] of [p] to [end] of the one numbered [last]. */
    function buildRange(p: Element, first: number, start: number, last: number, end: number): Range {
        const nodes = listTextNodes(p);
        const range = p.ownerDocument.createRange();
        range.setStart(nodes[first], start);
        range.setEnd(nodes[last], end);
        return range;
    }

    it('gives the characters of a word that runs on past a reading, not the reading', () => {
        const p = buildParagraph('前<ruby>面喰<rt>めんくら</rt></ruby>ったなあ');

        expect(listBoxedTexts(buildRange(p, 1, 0, 3, 1))).toEqual(['面喰', 'っ']);
    });

    it('gives the part of the first and the last text the range covers, and all between', () => {
        const p = buildParagraph('一二<b>三四</b><ruby>五<rt>ご</rt></ruby>六七<i>八</i>');

        expect(listBoxedTexts(buildRange(p, 0, 1, 4, 1))).toEqual(['二', '三四', '五', '六']);
    });

    it('gives the characters of a range in one text', () => {
        const p = buildParagraph('一二三四');

        expect(listBoxedTexts(buildRange(p, 0, 1, 0, 3))).toEqual(['二三']);
    });

    it('gives nothing for the space at a <br>', () => {
        const p = buildParagraph('one<br>two');

        expect(listBoxedTexts(buildRange(p, 0, 0, 1, 3))).toEqual(['one', 'two']);
    });
});

/** A paragraph of a book's own kind of document, XHTML, holding [html]. */
function buildXhtmlParagraph(html: string): Element {
    const doc = new DOMParser().parseFromString(
        '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">'
            + `<head><title>t</title></head><body><p>${html}</p></body></html>`,
        'application/xhtml+xml',
    );
    return doc.querySelector('p')!;
}

/** The text nodes under [element], CDATA sections among them, in document order. */
function listTextNodes(element: Node): Text[] {
    return Array.from(element.childNodes).flatMap((node) => (
        node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE
            ? [node as Text]
            : listTextNodes(node)
    ));
}

/** The block text read for a tap at [offset] of [node]. */
function readBlockAt(node: Text, offset: number = 0): LookupBlockTextEntity {
    return buildLookupDocumentRepository()
        .readBlockText(new LookupTextPointEntity(node, offset, node.data));
}

/** The block text of [p], read for a tap at the start of its first text. */
function readParagraph(p: Element): string {
    return readBlockAt(listTextNodes(p)[0]).text;
}

describe('LookupDocumentRepositoryImpl: the space where two texts are not one word', () => {
    it.each([
        ['a <br>', 'roses<br>are', 'roses  are'],
        ['two <br>s', 'roses<br><br>are', 'roses    are'],
        ['an image', 'roses<img src="a.png">are', 'roses  are'],
        ['a <div>', 'roses<div>and</div>are', 'roses and are'],
        ['a list', 'one<ul><li>two</li></ul>three', 'one  two  three'],
    ])('[S1] reads %s as one space before and one after', (_what, html, text) => {
        expect(readParagraph(buildParagraph(html))).toBe(text);
    });

    it.each([
        ['a reading', '前<ruby>漢字<rt>かんじ</rt></ruby>後', '前漢字後'],
        ['a reading for each character', '<ruby>面<rt>めん</rt>喰<rt>くら</rt></ruby>った', '面喰った'],
        ['a reading in a container', '前<ruby>漢<rtc><rt>かん</rt></rtc></ruby>後', '前漢後'],
        ['the brackets of a reading', '<ruby>日<rp>(</rp><rt>にち</rt><rp>)</rp></ruby>本', '日本'],
        ['a <br> in a reading', '<ruby>日<rt>に<br>ち</rt></ruby>本', '日本'],
    ])('leaves out %s, and no space in its place', (_what, html, text) => {
        expect(readParagraph(buildParagraph(html))).toBe(text);
    });

    it('[S1] reads a <br> of an XHTML book as a space before and after', () => {
        expect(readParagraph(buildXhtmlParagraph('roses<br/>are'))).toBe('roses  are');
    });

    it.each([
        ['<wbr>', 'super<wbr>cali', 'supercali'],
        ['inline elements', 'su<span><em>per</em></span>ca<b></b>li', 'supercali'],
        ['a comment', 'super<!-- note -->cali', 'supercali'],
    ])('[S2] puts no space at %s', (_what, html, text) => {
        expect(readParagraph(buildParagraph(html))).toBe(text);
    });

    it('[S2] reads the text of a CDATA section, and no comment, in an XHTML book', () => {
        const p = buildXhtmlParagraph('su<![CDATA[per]]><!-- note -->cali');

        expect(readBlockAt(listTextNodes(p)[2], 1)).toEqual(new LookupBlockTextEntity('supercali', 6, 5));
    });

    it.each([
        ['epub:type noteref', '<a href="#n" epub:type="noteref">1</a>'],
        ['epub:type biblioref', '<a href="#n" epub:type="biblioref">1</a>'],
        ['epub:type glossref', '<a href="#n" epub:type="glossref">1</a>'],
        ['one epub:type of several', '<a href="#n" epub:type="x noteref">1</a>'],
        ['role doc-noteref', '<a href="#n" role="doc-noteref">1</a>'],
        ['role doc-biblioref', '<a href="#n" role="doc-biblioref">1</a>'],
        ['role doc-glossref', '<a href="#n" role="doc-glossref">1</a>'],
        ['a link in a <sup>', '<sup><a href="#n">1</a></sup>'],
        ['a <sup> in a link', '<a href="#n"><sup>1</sup></a>'],
        ['a link styled as superscript', '<a href="#n" style="vertical-align: super">1</a>'],
    ])('[S3] puts a space on each side of a footnote link: %s', (_what, link) => {
        expect(readParagraph(buildXhtmlParagraph(`Hello${link} world`))).toBe('Hello 1  world');
    });

    it('[S3] counts a plain epub:type="noteref", as an HTML-parsed document has', () => {
        const p = buildParagraph('Hello<a href="#n" epub:type="noteref">1</a> world');

        expect(readParagraph(p)).toBe('Hello 1  world');
    });

    it('[S3] leaves the page as it was after reading and marking beside a plain epub:type="noteref"', () => {
        const p = buildParagraph('Hello<a href="#n" epub:type="noteref">1</a> world');
        const link = p.querySelector('a')!;
        const point = new LookupTextPointEntity(p.firstChild as Text, 0, 'Hello');
        const repository = buildLookupDocumentRepository();

        repository.readBlockText(point);
        repository.buildBlockRange(p.ownerDocument, point, new LookupTextSpanEntity(0, 5));

        expect(Array.from(link.attributes, (a) => [a.namespaceURI, a.name, a.value])).toEqual([
            [null, 'href', '#n'],
            [null, 'epub:type', 'noteref'],
        ]);
    });

    it.each([
        ['an ordinary link inside a word', '<a href="#x">O</a>nce', 'Once'],
        ['a link with no href in a <sup>', 'Hello<sup><a>1</a></sup>', 'Hello1'],
        ['a noteref with no href', 'Hello<a epub:type="noteref">1</a>', 'Hello1'],
        ['a <sup> with no link', 'Hello<sup>1</sup>', 'Hello1'],
        ['a subscript', 'H<sub>2</sub>O', 'H2O'],
        ['a power', 'x<sup>2</sup>', 'x2'],
        ['an ordinal', '1<sup>st</sup>', '1st'],
        ['an epub:type backlink in a <sup>', 'Hello<sup><a href="#r" epub:type="backlink">1</a></sup>', 'Hello1'],
        ['a role backlink in a <sup>', 'Hello<sup><a href="#r" role="doc-backlink">1</a></sup>', 'Hello1'],
    ])('[S4] puts no space at %s', (_what, html, text) => {
        expect(readParagraph(buildXhtmlParagraph(html))).toBe(text);
    });

    it.each([
        ['before the gaps', 0, 0],
        ['after one <br>', 1, 4],
        ['after two <br>s', 2, 8],
    ])('[S5] places a tap %s among text nodes that read the same', (_where, index, nodeStart) => {
        const p = buildParagraph('ha<br>ha<br>ha');

        const block = readBlockAt(listTextNodes(p)[index], 1);

        expect(block).toEqual(new LookupBlockTextEntity('ha  ha  ha', nodeStart + 1, nodeStart));
    });

    it.each([
        ['before', 0, 0],
        ['in', 1, 6],
        ['after', 2, 9],
    ])('[S5] places a tap %s the element that makes the gap', (_where, index, nodeStart) => {
        const p = buildParagraph('Hello<sup><a href="#n">12</a></sup>you<br>all');
        const nodes = listTextNodes(p);

        const block = readBlockAt(nodes[index], 1);

        expect(block).toEqual(new LookupBlockTextEntity('Hello 12 you  all', nodeStart + 1, nodeStart));
    });

    it.each([
        ['first', 0, 0],
        ['last', 3, 15],
    ])('[S5] places a tap in the %s text of a block with blocks nested in it', (_where, index, nodeStart) => {
        const p = buildParagraph('one<ul><li>two</li><li>two</li></ul>one');

        const block = readBlockAt(listTextNodes(p)[index], 2);

        expect(block).toEqual(new LookupBlockTextEntity('one  two  two  one', nodeStart + 2, nodeStart));
    });
});

describe('LookupDocumentRepositoryImpl.buildBlockRange after a gap', () => {
    /** The range over [length] characters from [start] of the block text of [p]. */
    function buildRangeIn(p: Element, start: number, length: number): Range {
        const node = listTextNodes(p)[0];
        return buildLookupDocumentRepository().buildBlockRange(
            p.ownerDocument,
            new LookupTextPointEntity(node, 0, node.data),
            new LookupTextSpanEntity(start, length),
        );
    }

    /** Where [range] starts and ends: the text of each container and the offset in it. */
    function readEnds(range: Range): unknown[] {
        return [range.startContainer, range.startOffset, range.endContainer, range.endOffset];
    }

    it('[S6] covers a word split over inline elements after a <br>', () => {
        const p = buildParagraph('Then<br><big>O</big>nce upon');
        const [, initial, rest] = listTextNodes(p);

        const range = buildRangeIn(p, 6, 4);

        expect(range.toString()).toBe('Once');
        expect(readEnds(range)).toEqual([initial, 0, rest, 3]);
    });

    it('[S6] ends a word before a gap at the end of its own text', () => {
        const p = buildParagraph('roses<br>are');
        const [roses] = listTextNodes(p);

        expect(readEnds(buildRangeIn(p, 0, 5))).toEqual([roses, 0, roses, 5]);
    });

    it('[S6] starts a word after a gap at the start of its own text', () => {
        const p = buildParagraph('roses<br>are');
        const [, are] = listTextNodes(p);

        expect(readEnds(buildRangeIn(p, 7, 3))).toEqual([are, 0, are, 3]);
    });

    it('[S6] covers a word after a footnote number', () => {
        const p = buildParagraph('Hello<sup><a href="#n">1</a></sup>world');
        const [, , world] = listTextNodes(p);

        expect(readEnds(buildRangeIn(p, 8, 5))).toEqual([world, 0, world, 5]);
    });
});
