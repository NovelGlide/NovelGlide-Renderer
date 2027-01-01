import { ReadAloudSectionTextEntity } from '@src/features/read-aloud/domain/entities/ReadAloudSectionTextEntity';
import { BookTextBlockEntity } from '@src/core/book-text/domain/entities/BookTextBlockEntity';
import { BookTextPositionEntity } from '@src/core/book-text/domain/entities/BookTextPositionEntity';
import { BookTextReadingEntity } from '@src/core/book-text/domain/entities/BookTextReadingEntity';
import { buildSectionTextDataSourceReading } from '../../../../support/ReadAloudRawSections';
import { buildBookTextBlockDataSource } from '../../../../support/CoreParts';
import { listEveryTextNodeOf } from '../../../../support/EveryTextNode';
import { buildFoliateCfiAt, buildSectionCfi } from '../../../../support/FoliateCfi';

/**
 * How `ReadAloudSectionTextDataSource`
 * (`src/features/read-aloud/data/data_sources/ReadAloudSectionTextDataSource.ts`)
 * writes the CFI of a character, asked through its sentences reply: each
 * position is the one read character of a block of its own, so the first
 * sentence of that block starts at it. Every position of one call shares
 * one section, so one request's reads of the sibling lists.
 */

const blockReader = buildBookTextBlockDataSource();

/**
 * The CFI the data source writes for each of [positions] in [doc], in order,
 * in one request over the section whose own CFI is [base].
 */
function writeCfis(base: string, doc: Document, positions: readonly BookTextPositionEntity[]): string[] {
    const blocks = positions.map((position) => new BookTextBlockEntity(doc.documentElement, position.node, []));
    const positionOf = new Map(blocks.map((block, index) => [block, positions[index]]));
    const dataSource = buildSectionTextDataSourceReading(
        (block) => new BookTextReadingEntity('x', [positionOf.get(block)!]),
    );
    return dataSource
        .buildSentencesReply('r', new ReadAloudSectionTextEntity(doc, blocks, base), null, Infinity, false)
        .sentences.map((sentence) => sentence.startCfi);
}

/** The first read character of each of [blocks]. */
function listFirstPositions(blocks: readonly BookTextBlockEntity[]): BookTextPositionEntity[] {
    return blocks.map((block) => blockReader.readBlock(block).positions[0]);
}

/** The section's own CFI, as `view.getCFI(index)` gives it without a range. */
const BASE = buildSectionCfi(3);

/** A small deterministic generator, so a failing document can be replayed. */
function buildRandom(seed: number): () => number {
    let state = seed;
    return () => {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 0x100000000;
    };
}

const LEAVES = [
    'text', '  lead', '\n  ', ' ', '', 'tail  ', '<!-- note -->', '<br/>', '<i>x</i>',
    '<span id="s">y</span>', '<img src="a.png" alt=""/>',
];
const BLOCKS = ['p', 'div', 'blockquote', 'li', 'h2', 'section'];

/** Nested blocks with text, comment and whitespace siblings, and some `id`s. */
function buildRandomBody(next: () => number, depth: number): string {
    let html = '';
    const count = 1 + Math.floor(next() * 5);
    for (let i = 0; i < count; i += 1) {
        const roll = next();
        if (depth > 0 && roll < 0.4) {
            const tag = BLOCKS[Math.floor(next() * BLOCKS.length)];
            const id = next() < 0.3 ? ` id="b${depth}_${i}"` : '';
            html += `<${tag}${id}>${buildRandomBody(next, depth - 1)}</${tag}>`;
        } else {
            html += LEAVES[Math.floor(next() * LEAVES.length)];
        }
        if (next() < 0.3) {
            html += i % 2 === 0 ? ' ' : '\n';
        }
    }
    return html;
}

const XHTML = 'application/xhtml+xml' as const;
const HTML = 'text/html' as const;

function parseAs(type: typeof XHTML | typeof HTML, bodyHtml: string): Document {
    const markup = `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>t</title></head><body>${bodyHtml}</body></html>`;
    return new DOMParser().parseFromString(markup, type);
}

/** The data source's CFI for each block's first read character, against foliate's for the same position. */
function expectBlockCfis(doc: Document, blocks: readonly BookTextBlockEntity[]): void {
    const positions = listFirstPositions(blocks);
    expect(writeCfis(BASE, doc, positions))
        .toEqual(positions.map((position) => buildFoliateCfiAt(BASE, position.node, position.offset)));
}

function expectParity(doc: Document): void {
    expectBlockCfis(doc, blockReader.collect(doc, listEveryTextNodeOf(doc), new Set()));
}

describe('ReadAloudSectionTextDataSource writing CFIs', () => {
    it.each([XHTML, HTML])('gives each block the CFI view.getCFI gives, in a %s document', (type) => {
        const next = buildRandom(type === XHTML ? 11 : 12);
        let compared = 0;
        for (let n = 0; n < 300; n += 1) {
            const doc = parseAs(type, buildRandomBody(next, 4));
            compared += blockReader.collect(doc, listEveryTextNodeOf(doc), new Set()).length;
            expectParity(doc);
        }
        // The batch must have exercised the writer, not passed on empty input.
        expect(compared).toBeGreaterThan(300);
    });

    it.each([
        ['nested blocks', '<div><p>a</p><div><p>b</p></div></div>'],
        ['text, comment and whitespace siblings', '<div> <!--c-->\n<p>a</p> x <!--d--> <p>b</p>\n</div>'],
        ['elements with an id', '<div id="d"><p id="p1">a</p><p id="p2">b</p></div>'],
        ['leading whitespace in the first node', '<p>   lead</p>'],
        ['a block whose first node is inside inline markup', '<p><b>bold</b> rest</p>'],
        ['ids with the characters CFI escapes', '<div id="a^[](),;=b"><p id="x]y">t</p></div>'],
    ])('matches view.getCFI for %s', (_label, html) => {
        expectParity(parseAs(XHTML, html));
        expectParity(parseAs(HTML, html));
    });

    // Only an XHTML parse keeps a CDATA section; the correct CFI ends in /1:2.
    it('matches view.getCFI for a block that starts with a CDATA section', () => {
        expectParity(parseAs(XHTML, '<p><![CDATA[  ]]>text<i>i</i>tail</p>'));
    });

    it('matches view.getCFI for a document nested 200 deep', () => {
        let html = 'deep';
        for (let i = 0; i < 200; i += 1) {
            html = `<div>${i % 3 === 0 ? ' ' : ''}${html}<p>s${i}</p></div>`;
        }

        expectParity(parseAs(XHTML, html));
    });

    // foliate's `joinIndir` unwraps a part only when the whole of it is
    // `epubcfi(…)`; any other part is joined as it is.
    it.each([
        ['a bare path', '/6/8'],
        ['text before the wrapper', 'x' + buildSectionCfi(3)],
        ['text after the wrapper', buildSectionCfi(3) + 'x'],
    ])('joins a section CFI that is %s as foliate does', (_label, base) => {
        const doc = parseAs(XHTML, '<p>a</p><p>b</p>');
        const positions = listFirstPositions(blockReader.collect(doc, listEveryTextNodeOf(doc), new Set()));

        expect(writeCfis(base, doc, positions))
            .toEqual(positions.map((position) => buildFoliateCfiAt(base, position.node, position.offset)));
    });

    it('matches view.getCFI for blocks asked out of document order in one request', () => {
        const doc = parseAs(XHTML, '<div> <!--c-->\n<p>a</p> x <p id="k">b</p><div><p>c</p></div></div><p>d</p>');
        const blocks = blockReader.collect(doc, listEveryTextNodeOf(doc), new Set());
        expect(blocks.length).toBeGreaterThan(3);

        expectBlockCfis(doc, [...blocks].reverse().concat(blocks));
    });

    it('reads a parent once for all its text nodes asked in one request', () => {
        const doc = parseAs(XHTML, '<p>a<b>x</b>c<i>y</i>e</p>');
        const p = doc.querySelector('p')!;
        const texts = [...p.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE);
        expect(texts).toHaveLength(3);

        let reads = 0;
        const nativeChildNodes = Object.getOwnPropertyDescriptor(Node.prototype, 'childNodes')!.get!;
        Object.defineProperty(p, 'childNodes', {
            get() {
                reads += 1;
                return nativeChildNodes.call(p);
            },
        });

        const cfis = writeCfis(BASE, doc, texts.map((node) => new BookTextPositionEntity(node as Text, 0)));

        expect(reads).toBe(1);
        // foliate reads the sibling list itself, so it is asked only after the count.
        expect(cfis).toEqual(texts.map((node) => buildFoliateCfiAt(BASE, node, 0)));
    });

    it('reads each sibling list once: 10,000 sibling blocks, every parent read at most once', () => {
        const doc = parseAs(XHTML, '<div>' + '<p>word</p>'.repeat(10000) + '</div>');
        const blocks = blockReader.collect(doc, listEveryTextNodeOf(doc), new Set());
        expect(blocks).toHaveLength(10000);

        const reads = new Map<Node, number>();
        const nativeChildNodes = Object.getOwnPropertyDescriptor(Node.prototype, 'childNodes')!.get!;
        const parents = [doc.documentElement, doc.body, doc.querySelector('div')!];
        for (const parent of parents) {
            Object.defineProperty(parent, 'childNodes', {
                get() {
                    reads.set(parent, (reads.get(parent) ?? 0) + 1);
                    return nativeChildNodes.call(parent);
                },
            });
        }

        const cfis = writeCfis(BASE, doc, listFirstPositions(blocks));

        expect(new Set(cfis).size).toBe(10000);
        expect(reads.size).toBeGreaterThan(0);
        for (const count of reads.values()) {
            expect(count).toBeLessThanOrEqual(1);
        }
    });
});
