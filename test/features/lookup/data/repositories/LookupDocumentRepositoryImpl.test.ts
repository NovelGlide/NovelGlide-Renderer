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
        'ins', 'kbd', 'mark', 'q', 'rb', 'rp', 'rt', 'ruby', 's', 'samp', 'small', 'span',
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
        return repository.readBlockText(doc, new LookupTextPointEntity(node, offset, node.data));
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
        expect(repository.readBlockText(doc, new LookupTextPointEntity(node, 0, node.data)).text).toBe('she gave up');
    });

    it('stops at the root when the text sits in inline elements only', () => {
        const doc = document.implementation.createHTMLDocument('test');
        doc.body.innerHTML = '';
        const span = doc.createElement('span');
        span.textContent = 'word';
        doc.body.appendChild(span);
        const node = span.firstChild as Text;
        const repository = buildLookupDocumentRepository();
        expect(repository.readBlockText(doc, new LookupTextPointEntity(node, 0, node.data)).text).toBe('word');
    });
});

describe('LookupDocumentRepositoryImpl: the elements the block is read across', () => {
    /** A paragraph holding [html], in a document of its own. */
    function buildParagraph(html: string): HTMLParagraphElement {
        const doc = document.implementation.createHTMLDocument('test');
        const p = doc.createElement('p');
        p.innerHTML = html;
        doc.body.appendChild(p);
        return p;
    }

    /** The point at the start of [node]. */
    function buildPointAt(node: Node): LookupTextPointEntity {
        const text = node as Text;
        return new LookupTextPointEntity(text, 0, text.data);
    }

    it.each(['big', 'strike', 'label'])('[S9] readBlockText reads across <%s>', (tag) => {
        const p = buildParagraph(`Then she <${tag}>gave</${tag}> up.`);

        const block = buildLookupDocumentRepository()
            .readBlockText(p.ownerDocument, buildPointAt(p.querySelector(tag)!.firstChild!));

        expect(block).toEqual(new LookupBlockTextEntity('Then she gave up.', 9, 9));
    });

    it.each(['big', 'strike', 'label'])('[S9] readBlockTextWithoutReadings reads across <%s>', (tag) => {
        const p = buildParagraph(`Then she <${tag}>gave</${tag}> up.`);

        const block = buildLookupDocumentRepository()
            .readBlockTextWithoutReadings(p.ownerDocument, buildPointAt(p.querySelector(tag)!.firstChild!));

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

    it.each(['rt', 'rtc'])('[S9] text directly inside <%s> finds the paragraph around its ruby', (tag) => {
        const p = buildParagraph(`前<ruby>漢字<${tag}>かんじ</${tag}></ruby>後`);

        const block = buildLookupDocumentRepository()
            .readBlockText(p.ownerDocument, buildPointAt(p.querySelector(tag)!.firstChild!));

        expect(block).toEqual(new LookupBlockTextEntity('前漢字かんじ後', 3, 3));
    });

    it.each(['big', 'strike', 'label'])('[S9] a block around a <%s> still ends the block', (tag) => {
        const p = buildParagraph(`before <span><${tag}>gave</${tag}></span>`);
        const div = p.ownerDocument.createElement('div');
        div.innerHTML = `<${tag}>gave</${tag}> up`;
        p.appendChild(div);

        const block = buildLookupDocumentRepository()
            .readBlockText(p.ownerDocument, buildPointAt(div.querySelector(tag)!.firstChild!));

        expect(block).toEqual(new LookupBlockTextEntity('gave up', 0, 0));
    });
});

describe('LookupDocumentRepositoryImpl.readBlockTextWithoutReadings', () => {
    /** Reads the paragraph [html] for a tap at [offset] of the text of its first <[tag]>. */
    function readAround(html: string, tag: string, offset: number) {
        const doc = document.implementation.createHTMLDocument('test');
        const p = doc.createElement('p');
        p.innerHTML = html;
        doc.body.appendChild(p);
        const node = p.querySelector(tag)!.firstChild as Text;
        return buildLookupDocumentRepository().readBlockTextWithoutReadings(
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

    it('reads nothing for a tap on a reading', () => {
        expect(readAround('<ruby>日<rt>にち</rt></ruby>', 'rt', 0)).toBeNull();
    });
});
