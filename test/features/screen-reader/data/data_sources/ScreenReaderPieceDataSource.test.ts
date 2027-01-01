import { FoliatePageDocumentEntity } from '@src/core/foliate/domain/entities/FoliatePageDocumentEntity';
import { ScreenReaderPieceDataSource } from '@src/features/screen-reader/data/data_sources/ScreenReaderPieceDataSource';
import type { ScreenReaderPieceEntity } from '@src/features/screen-reader/domain/entities/ScreenReaderPieceEntity';
import { buildBookTextBlockDataSource } from '../../../../support/CoreParts';
import {
    buildRectList, FakeLayoutOptions, FakePageBox, FakeStyle, FLOWED_PAGE_WIDTH, layOut, listTextNodesOf, tearDownLayout,
    type FakeLaidOutSection,
} from '../../../../support/FakeLayout';

/** Each text node is on a line of its own, its characters 10 px wide from the left. */
const CHARACTER = 10;
const WHOLE = Infinity;

const INLINE = new FakeStyle({ display: 'inline' });
const SHEET = { i: INLINE, hidden: new FakeStyle({ visibility: 'hidden' }), letter: new FakeStyle({ float: 'left' }), undrawn: new FakeStyle({ contentVisibility: 'hidden' }) };

/** Techniques: equivalence partitioning over what a page may hold, and boundary values at a column's end. */
describe('ScreenReaderPieceDataSource', () => {
    const dataSource = new ScreenReaderPieceDataSource(buildBookTextBlockDataSource());

    afterEach(() => {
        jest.restoreAllMocks();
        tearDownLayout();
    });

    /** Breaks the lines of [section] into columns of [characters], each part of a line a box of its own. */
    function breakIntoColumns(section: FakeLaidOutSection, characters: number): void {
        const { prototype } = section.doc.defaultView!.Range;
        const size = characters * CHARACTER;
        const listWhole = prototype.getClientRects;
        jest.spyOn(prototype, 'getClientRects').mockImplementation(function listParts(this: Range): DOMRectList {
            return buildRectList(Array.from(listWhole.call(this)).flatMap((rect) => {
                const first = Math.floor(rect.left / size);
                const last = Math.ceil(rect.right / size);
                return Array.from({ length: last - first }, (_, index) => {
                    const left = Math.max(rect.left, (first + index) * size);
                    const right = Math.min(rect.right, (first + index + 1) * size);
                    return new DOMRect(left, rect.top, right - left, rect.height);
                });
            }));
        });
    }

    function build(html: string): FakeLaidOutSection {
        const section = layOut(html, SHEET, FakeLayoutOptions.buildFlowingText());
        for (const element of Array.from(section.doc.querySelectorAll('img, svg, math'))) {
            section.placedBoxes.set(element, [new FakePageBox(0, 0, 30, 40)]);
        }
        return section;
    }

    /** The pieces on page [page] of a section whose pages hold [characters] of a line. */
    function cut(
        section: FakeLaidOutSection,
        characters: number = WHOLE,
        page: number = 1,
        badges: ReadonlyMap<Element, Element> = new Map(),
    ): ScreenReaderPieceEntity[] {
        return dataSource.cutPage(new FoliatePageDocumentEntity(
            section.doc, 3, page - 1, page - 1, characters * CHARACTER, false, null, 100, 200, 1,
        ), badges);
    }

    function read(html: string): string[][] {
        return cut(build(html)).map(({ kind, text }) => [kind, text]);
    }

    describe('a piece', () => {
        it('is a paragraph, and a heading is one too', () => {
            expect(read('<h2>One</h2><p>Two</p> <div>Three</div>'))
                .toEqual([['heading', 'One'], ['text', 'Two'], ['text', 'Three']]);
        });

        it('goes on through words set apart only by their looks', () => {
            expect(read('<p>a <em class="i">b</em> c</p>')).toEqual([['text', 'a b c']]);
        });

        it('goes on after a first letter that floats beside the paragraph', () => {
            expect(read('<p><span class="letter">O</span>nce</p>')).toEqual([['text', 'Once']]);
        });

        it('ends at a br', () => {
            const br = '<br class="i">';

            expect(read(`<div>a${br}b${br}${br}c</div>`)).toEqual([['text', 'a'], ['text', 'b'], ['text', 'c']]);
        });

        it('ends at a rule, though there is nothing in it', () => {
            expect(read('<div>a<hr class="i">b</div>')).toEqual([['text', 'a'], ['text', 'b']]);
        });

        it('ends where a block starts or ends in the middle of its text, a span laid out as one too', () => {
            expect(read('<div>a<p>b</p>c<span>d</span>e</div>').map(([, text]) => text)).toEqual(['a', 'b', 'c', 'd', 'e']);
        });

        it('ends at a link, which is one of its own, in a heading too', () => {
            expect(read('<p>a <a class="i" href="#x">b <b class="i">c</b></a> d</p><h1><a class="i" href="#y">e</a></h1>'))
                .toEqual([['text', 'a'], ['link', 'b c'], ['text', 'd'], ['link', 'e']]);
        });

        it('two links side by side are two', () => {
            const pieces = cut(build('<p><a class="i" href="#x">a</a><a class="i" href="#y">b</a></p>'));

            expect(pieces.map(({ target }) => target?.getAttribute('href'))).toEqual(['#x', '#y']);
        });

        it('is a cell of a table, whatever is in it', () => {
            expect(read('<table><tr><td><p>a</p><p>b<br>c</p></td><th>d</th></tr></table>'))
                .toEqual([['text', 'a b c'], ['text', 'd']]);
            expect(read('<table><tr><td class="i">a</td><td class="i">b</td></tr></table>'))
                .toEqual([['text', 'a'], ['text', 'b']]);
        });

        it('has the source\'s white space collapsed, and is none when there is no more', () => {
            expect(read('<p>\n  a\n   b </p><p> \n </p><p>\u3000</p>')).toEqual([['text', 'a b']]);
        });

        it('keeps its words apart where only white space without a box stands between them', () => {
            expect(read('<p>a<i class="i">\n</i>b</p><p>c\n<i class="i">d</i></p>')).toEqual([['text', 'a b'], ['text', 'c d']]);
        });

        it('goes on through a comment and an empty text', () => {
            const section = build('<p>a<!-- x -->b<i class="i"></i>c</p>');
            section.doc.querySelector('i')!.append('');

            expect(cut(section).map(({ text }) => text)).toEqual(['abc']);
        });
    });

    it('nothing is measured inside a paragraph of another page', () => {
        const section = build('<p>a</p><p>b<img></p>');
        section.nodesOnNextPage.add(listTextNodesOf(section.doc)[1]);

        expect(cut(section, FLOWED_PAGE_WIDTH / CHARACTER).map(({ text }) => text)).toEqual(['a']);
        expect(section.elementsWithBoxesRead).not.toContain(section.doc.querySelector('img'));
    });

    it.each([
        ['the reading over a word', '<ruby class="i">漢<rp>(</rp><rt>kan</rt><rp>)</rp></ruby>', '漢'],
        ['what the book hides from a screen reader', 'a<span class="i" aria-hidden="true">b</span>', 'a'],
        ['what isn\'t visible', 'a<span class="i hidden">b</span>', 'a'],
        ['what a closed details folds away', '<details>a<summary>b</summary><p>c</p><img></details>', 'b'],
        ['what `content-visibility: hidden` keeps from being drawn', '<p>a</p><div class="undrawn">b<p>c</p></div>', 'a'],
        ...['rtc', 'script', 'style', 'noscript', 'title', 'desc', 'metadata'].map((tag) => (
            [`what ${tag} holds`, `a<${tag} class="i">b</${tag}>`, 'a']
        )),
    ])('leaves out %s', (_, html, text) => {
        expect(read(`<p>${html}</p>`)).toEqual([['text', text]]);
    });

    it('reads the text of an element that is for looks alone', () => {
        expect(read('<p role="presentation">a</p><p>b</p>')).toEqual([['text', 'a'], ['text', 'b']]);
    });

    it('an element whose name only starts as a formula\'s is text', () => {
        expect(read('<p><math-note class="i">a</math-note></p>')).toEqual([['text', 'a']]);
    });

    describe('a picture', () => {
        it.each([
            ['its alt', '<img alt="A cat">', [['image', 'A cat']]],
            ['nothing where the book says nothing of it', '<p>a</p><img>', [['text', 'a'], ['image', '']]],
            ['its label', '<svg aria-label="A map"><text>x</text></svg>', [['image', 'A map']]],
            ['the title of a cover drawn with svg', '<svg><title>Cover</title><image href="c.jpg"></image></svg>', [['image', 'Cover']]],
            ['the title of the image in an svg', '<svg><g>no</g><image><title>Cover</title></image></svg>', [['image', 'Cover']]],
            ['its title wherever it stands in the svg', '<svg><g>no</g><title>Cover</title></svg>', [['image', 'Cover']]],
            ['its label beside other text', '<p>a</p><svg aria-label="A map"></svg>', [['text', 'a'], ['image', 'A map']]],
            ['the texts an svg draws, each on its own', '<svg><text>x</text><text>y</text></svg>', [['text', 'x'], ['text', 'y']]],
        ])('reads %s', (_, html, pieces) => {
            expect(read(html)).toEqual(pieces);
        });

        it.each([
            '<img alt="">', '<img alt=" ">', '<img role="presentation" alt="x">', '<img aria-hidden="true" alt="x">', '<svg><path></path></svg>',
        ])('for looks alone is left out, unless the page holds nothing else: %s', (html) => {
            expect(read(`<p>a</p>${html}`)).toEqual([['text', 'a']]);
            expect(read(html).map(([kind]) => kind)).toEqual(['image']);
        });

        it('is acted on itself, and in svg the image in it', () => {
            const section = build('<img alt="a"><svg><image href="c.jpg"></image></svg>');

            expect(cut(section).map(({ target }) => target?.localName)).toEqual(['img', 'image']);
        });

        it.each([
            ['without a box', []],
            ['with a box of no width', [new FakePageBox(0, 0, 0, 40)]],
            ['with a box of no height', [new FakePageBox(0, 0, 30, 0)]],
            ['on another page', [new FakePageBox(60, 0, 90, 40)]],
        ])('%s is none', (_, boxes) => {
            const section = build('<img alt="a">');
            section.placedBoxes.set(section.doc.querySelector('img')!, boxes);

            expect(cut(section, 5)).toEqual([]);
        });

        it('that isn\'t visible is none', () => {
            expect(read('<img class="hidden" alt="a">')).toEqual([]);
        });

        it('is read where it is the whole file, which has no body then', () => {
            const section = build('<svg><image href="c.jpg"></image></svg>');
            const svg = section.doc.querySelector('svg')!;
            Object.defineProperties(section.doc, { body: { value: null }, documentElement: { value: svg } });

            expect(cut(section).map(({ target }) => target)).toEqual([svg.firstChild]);
        });

        it('has its text read though a range around it has no box', () => {
            const section = build('<p>a</p><svg><text>x</text></svg>');
            listTextNodesOf(section.doc).forEach((node) => section.nodesOnNextPage.add(node));
            const { prototype } = section.doc.defaultView!.Range;
            const measure = prototype.getBoundingClientRect;
            jest.spyOn(prototype, 'getBoundingClientRect').mockImplementation(function measureHtml(this: Range): DOMRect {
                return (this.startContainer as Element).localName === 'text' ? new DOMRect() : measure.call(this);
            });

            expect(cut(section, FLOWED_PAGE_WIDTH / CHARACTER, 2).map(({ text }) => text)).toEqual(['a', 'x']);
        });
    });

    it.each([
        ['<math alttext="x squared"><mi>x</mi></math>', 'x squared'],
        ['<math aria-label="a" alttext="b"></math>', 'a'],
        ['<math><mi>x</mi></math>', ''],
    ])('a formula reads what the book says of it: %s', (html, text) => {
        expect(read(html)).toEqual([['formula', text]]);
    });

    it('a badge comes before its table and after its formula, over what it opens', () => {
        const section = build('<table><tr><td>a</td></tr></table><p>x<math alttext="f"></math>y</p>');
        const [table, formula] = ['table', 'math'].map((tag) => section.doc.querySelector(tag)!);
        section.placedBoxes.set(table, [new FakePageBox(0, 0, 90, 10)]);
        const badge = Object.assign(document.createElement('button'), {
            getBoundingClientRect: () => new DOMRect(50, 60, 18, 18),
        });
        badge.setAttribute('aria-label', 'Enlarge');
        jest.spyOn(section.doc.defaultView!.frameElement!, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 40, 0, 0));

        section.doc.documentElement.lang = 'ja';

        const pieces = cut(section, WHOLE, 1, new Map([[table, badge], [formula, badge]]));

        expect(pieces.map(({ kind, text }) => [kind, text])).toEqual([
            ['badge', 'Enlarge'], ['text', 'a'], ['text', 'x'], ['formula', 'f'], ['badge', 'Enlarge'], ['text', 'y'],
        ]);
        const { left, top, right, bottom, target, language } = pieces[0];
        expect([left, top, right, bottom, target, language]).toEqual([110, 220, 128, 238, badge, '']);
    });

    it('there is no badge for what has no box', () => {
        const section = build('<p>a</p><math></math>');
        const formula = section.doc.querySelector('math')!;
        section.placedBoxes.set(formula, []);

        expect(cut(section, WHOLE, 1, new Map([[formula, document.createElement('button')]])).map(({ text }) => text)).toEqual(['a']);
    });

    describe('a paragraph over several pages', () => {
        function buildBroken(html: string, characters: number): FakeLaidOutSection {
            const section = build(html);
            breakIntoColumns(section, characters);
            return section;
        }

        it.each([
            { page: 1, text: 'abcde' },
            { page: 2, text: 'fghij' },
            { page: 3, text: 'kl' },
        ])('reads on page $page what stands there', ({ page, text }) => {
            expect(cut(buildBroken('<p>abcdefghijkl</p>', 5), 5, page).map((piece) => piece.text)).toEqual([text]);
        });

        it('has nothing on the page after its last', () => {
            expect(cut(buildBroken('<p>abcdefghijkl</p>', 5), 5, 4)).toEqual([]);
        });

        it('a character of two code units is never cut in two: it stays where it starts', () => {
            const section = buildBroken('<p>ab𠮷d</p>', 3);

            expect([1, 2].map((page) => cut(section, 3, page)[0].text)).toEqual(['ab𠮷', 'd']);
        });

        it('is read column by column on a spread, in reading order', () => {
            const section = buildBroken('<p>abcdefgh</p>', 5);
            const page = new FoliatePageDocumentEntity(section.doc, 0, 0, 1, 50, false, null, 0, 0, 1);

            expect(dataSource.cutPage(page, new Map()).map(({ text, left }) => [text, left])).toEqual([['abcde', 0], ['fgh', 50]]);
        });
    });

    it('a piece is where its text is on the screen, all its parts together', () => {
        const [{ left, top, right, bottom }] = cut(build('<p>ab<i class="i">cde</i></p>'));

        // Two lines of 10 px, the longer one three characters.
        expect([left, top, right, bottom]).toEqual([100, 200, 130, 220]);
    });

    it('a piece of several lines has the box around them all', () => {
        const section = build('<img alt="a">');
        section.placedBoxes.set(section.doc.querySelector('img')!, [new FakePageBox(10, 5, 90, 15), new FakePageBox(0, 15, 50, 25)]);
        const [{ left, top, right, bottom }] = cut(section);

        expect([left, top, right, bottom]).toEqual([100, 205, 190, 225]);
    });

    it('a piece\'s key says its section, its place in the document, its kind and its column', () => {
        // The document's second node, its second, the first paragraph, its text.
        expect(cut(build('<p>a</p>'))[0].key).toBe('3:1/1/0/0:text:0');
    });

    it('a piece keeps its key however often it is cut, and no two share one', () => {
        const section = build('<p>abcdefgh <a class="i" href="#x">b</a></p><p>c</p>');
        const keys = [1, 2].flatMap((page) => cut(section, 5, page)).map(({ key }) => key);

        expect([1, 2].flatMap((page) => cut(section, 5, page)).map(({ key }) => key)).toEqual(keys);
        expect(new Set(keys).size).toBe(keys.length);
    });

    it.each([
        ['<p lang="ja">a</p>', 'ja'],
        ['<div lang="ja"><p>a</p></div>', 'ja'],
        ['<p>a</p>', 'en'],
        ['<img lang="ja" alt="a">', 'ja'],
    ])('has the language of the nearest element that gives one: %s', (html, language) => {
        const section = build(html);
        section.doc.documentElement.lang = 'en';

        expect(cut(section)[0].language).toBe(language);
    });

    it('has no language where the book gives none', () => {
        expect(cut(build('<p>a</p>'))[0].language).toBe('');
    });

    it('xml:lang goes before a lang foliate filled in, and the longer part before the shorter', () => {
        const section = build('<p>ab<i class="i" lang="en">word</i></p>');
        section.doc.querySelector('p')!.setAttribute('lang', 'zh');
        section.doc.querySelector('p')!.setAttribute('xml:lang', 'ja');
        expect(cut(section)[0].language).toBe('en');

        listTextNodesOf(section.doc)[1].data = 'w';
        expect(cut(section)[0].language).toBe('ja');
    });
});
