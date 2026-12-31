// Chromium's scroll to a piece of a paragraph that goes on over a page break
// (gotcha #59). jsdom lays nothing out, so each test gives the boxes. A page is
// 400 px, and the paragraph starts on page 1 and ends on page 2 unless told
// otherwise.

import { FoliateMisplacedTextDataSource } from '@src/core/foliate/data/data_sources/FoliateMisplacedTextDataSource';

type Side = [start: number, end: number];

const PARAGRAPH: Side[] = [[20, 380], [420, 780]];
const SECOND_PAGE: Side = [400, 800];

describe('FoliateMisplacedTextDataSource', () => {
    const dataSource = new FoliateMisplacedTextDataSource();
    let boxes: Map<Node, Side[]>;
    let isVertical: boolean;

    function toRects(sides: Side[] | undefined): DOMRectList {
        return (sides ?? []).map(([start, end]) => (isVertical
            ? new DOMRect(0, start, 20, end - start)
            : new DOMRect(start, 0, end - start, 20))) as unknown as DOMRectList;
    }

    beforeEach(() => {
        boxes = new Map();
        isVertical = false;
        jest.spyOn(Element.prototype, 'getClientRects').mockImplementation(function read(this: Element) {
            return toRects(boxes.get(this));
        });
        Range.prototype.getClientRects = function read(this: Range): DOMRectList {
            return toRects(boxes.get(this.startContainer));
        };
    });

    afterEach(() => {
        document.body.innerHTML = '';
        delete (Range.prototype as Partial<Range>).getClientRects;
        jest.restoreAllMocks();
    });

    /** Shows [html], a paragraph, whose texts stand in [texts], in order. */
    function show(html: string, texts: Side[][], paragraph: Side[] = PARAGRAPH): Range {
        document.body.innerHTML = html;
        boxes.set(document.querySelector('p')!, paragraph);
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (const text of texts) {
            boxes.set(walker.nextNode()!, text);
        }
        const shown = document.createRange();
        shown.selectNodeContents(document.body);
        return shown;
    }

    /** Where the text found starts. */
    function find(
        shown: Range,
        center: number,
        page: Side = SECOND_PAGE,
        isVerticalText = false,
        lastTexts: Text[] = [],
    ): number | null {
        const { startContainer } = shown;
        const text = dataSource.findText(startContainer, lastTexts, center, page[0], page[1], isVerticalText);
        return text && dataSource.findStart(text, isVerticalText);
    }

    // jsdom shows an `abbr` as a block unless told otherwise.
    const SPLIT = '<p>One <abbr style="display: inline">Mr.</abbr> Two</p>';

    it.each([
        { name: 'one line', two: [[500, 700]] as Side[], center: 200 },
        { name: 'lines of different widths', two: [[600, 780], [420, 640]] as Side[], center: 200 },
        { name: 'rounding to device pixels', two: [[500, 700]] as Side[], center: 202 },
        { name: 'rounding the other way', two: [[500, 700]] as Side[], center: 198 },
    ])('finds the text after the break that was meant: $name', ({ two, center }) => {
        const shown = show(SPLIT, [[[20, 380]], [[420, 450]], two]);

        expect(find(shown, center)).toBe(two[0][0]);
    });

    it.each([203, 197, 600])('finds none when the scroll went elsewhere: %d', (center) => {
        const shown = show(SPLIT, [[[20, 380]], [[420, 450]], [[500, 700]]]);

        expect(find(shown, center)).toBeNull();
    });

    it('finds none for a text that starts before the break: it is shown from its start', () => {
        const shown = show('<p>One</p>', [[[20, 380], [420, 780]]]);

        expect(find(shown, 200)).toBeNull();
    });

    it('finds none in a paragraph on one page', () => {
        const shown = show(SPLIT, [[[20, 380]], [[20, 50]], [[100, 300]]], [[20, 380]]);

        expect(find(shown, 200, [0, 400])).toBeNull();
    });

    it('takes each line from the part it is on, for a text over a second break', () => {
        const shown = show(
            SPLIT,
            [[[20, 380]], [[420, 450]], [[500, 780], [820, 900]]],
            [[20, 380], [420, 780], [820, 1180]],
        );

        // [100, 380] and [20, 100] in the first part's place.
        expect(find(shown, 200)).toBe(500);
    });

    it('takes a line that hangs out before its part from the part it is in', () => {
        const shown = show(SPLIT, [[[20, 380]], [[700, 720]], [[410, 430]]]);

        expect(find(shown, 20)).toBe(410);
    });

    it('a text that does not fit leaves the one before it', () => {
        const shown = show(SPLIT, [[[20, 380]], [[420, 780]], [[420, 440]]]);

        expect(find(shown, 200)).toBe(420);
    });

    it('takes a text with one of its lines on the page', () => {
        const shown = show(
            SPLIT,
            [[[20, 380]], [[420, 450]], [[500, 780], [820, 900]]],
            [[20, 380], [420, 780], [820, 1180]],
        );

        expect(find(shown, 200, [800, 1200])).toBe(500);
    });

    it.each([
        'display: block; float: right',
        'display: block; float: none; position: absolute',
        'display: block; float: none; position: fixed',
        'display: none; float: none',
    ])('lines run on past what is not among them: %s', (style) => {
        const shown = show(`<p>One <span style="${style}"></span>Two</p>`, [[[20, 380]], [[500, 700]]]);

        expect(find(shown, 200)).toBe(500);
    });

    it.each([
        { name: 'on the page before', page: [800, 1200] as Side, found: 500 },
        { name: 'on the page after', page: [0, 400] as Side, found: 500 },
        { name: 'with its middle at the end of the page after', page: [-200, 200] as Side, found: 500 },
        { name: 'with its middle past the page after', page: [-201, 199] as Side, found: null },
    ])('asks the texts of the page and of the ones beside it: one $name', ({ page, found }) => {
        const shown = show(SPLIT, [[[20, 380]], [[420, 450]], [[500, 700]]]);

        expect(find(shown, 200, page)).toBe(found);
    });

    it.each([
        { name: 'on the page before', page: [800, 1200] as Side, found: 420 },
        { name: 'with its middle at the start of the page before', page: [1000, 1400] as Side, found: 420 },
        { name: 'with its middle before the page before', page: [1001, 1401] as Side, found: null },
    ])('goes back from the text the page begins with: one $name', ({ page, found }) => {
        show(SPLIT, [[[20, 380]], [[420, 780]], [[830, 850]]], [...PARAGRAPH, [820, 1180]]);
        const shown = document.createRange();
        shown.selectNodeContents(document.querySelector('p')!.lastChild!);

        expect(find(shown, 200, page)).toBe(found);
    });

    it('asks no text beyond one that is all past the page after', () => {
        const shown = show(
            SPLIT,
            [[[20, 380]], [[1300, 1500]], [[500, 700]]],
            [...PARAGRAPH, [820, 1180], [1220, 1580]],
        );

        expect(find(shown, 200)).toBeNull();
    });

    it('goes on past a text that is only partly past the page after', () => {
        const shown = show(
            SPLIT,
            [[[20, 380]], [[1100, 1150], [1220, 1300]], [[500, 700]]],
            [...PARAGRAPH, [820, 1180], [1220, 1580]],
        );

        expect(find(shown, 200)).toBe(500);
    });

    describe('of several texts that fit', () => {
        // Four pages of one block; every text is a full line of its own page's side.
        const PAGES: Side[] = [[20, 380], [420, 780], [820, 1180], [1220, 1580]];
        const HTML = `<p>First line${'<br style="display: inline"/>x'.repeat(6)}</p>`;
        const THIRD_PAGE: Side = [800, 1200];
        // The starts tell the texts apart; each has the same middle once misplaced.
        const FULL_LINES: Side[][] = [[[421, 779]], [[422, 778]], [[821, 1179]], [[822, 1178]], [[1221, 1579]], [[1222, 1578]]];

        function showFullLines(): { shown: Range, texts: Text[] } {
            const shown = show(HTML, [[[20, 380]], ...FULL_LINES], PAGES);
            const texts = Array.from(document.querySelector('p')!.childNodes)
                .filter((node): node is Text => node.nodeType === Node.TEXT_NODE)
                .slice(1);
            return { shown, texts };
        }

        it('the first that starts on the page wins, without a last one', () => {
            const { shown } = showFullLines();

            expect(find(shown, 200, THIRD_PAGE)).toBe(821);
        });

        it('a text that starts right at the page counts as on it', () => {
            const { shown } = showFullLines();

            expect(find(shown, 200, [821, 1221])).toBe(821);
        });

        it('then the nearest after the page, then the nearest before it', () => {
            const { shown, texts } = showFullLines();
            const moveAway = (index: number): void => {
                boxes.set(texts[index], [[FULL_LINES[index][0][0], FULL_LINES[index][0][0] + 20]]);
            };
            moveAway(2);
            moveAway(3);

            expect(find(shown, 200, THIRD_PAGE)).toBe(1221);
            moveAway(4);
            moveAway(5);
            expect(find(shown, 200, THIRD_PAGE)).toBe(422);
        });

        it('all of them before the page: the nearest wins', () => {
            const { shown } = showFullLines();

            expect(find(shown, 200, [1590, 2400])).toBe(1222);
        });

        it.each([
            { name: 'the one after the last', last: [2], found: 822 },
            { name: 'the one after the last, over the page break', last: [3], found: 1221 },
            { name: 'the one after, when reading on', last: [3, 2], found: 1221 },
            { name: 'the one after, when the last two are the same', last: [2, 2], found: 822 },
            { name: 'the one before, when reading back', last: [2, 3], found: 422 },
            { name: 'the one before, at the end of the texts', last: [5, 4], found: 1221 },
            { name: 'the one after, when the one before the last is out of reach', last: [2, -1], found: 822 },
            { name: 'the first on the page, when the last one is out of reach', last: [-1, 3], found: 821 },
        ])('$name wins', ({ last, found }) => {
            const { shown, texts } = showFullLines();
            const lastTexts = last.map((index) => texts[index] ?? document.createTextNode(''));

            expect(find(shown, 200, THIRD_PAGE, false, lastTexts)).toBe(found);
        });

        it('the nearest before the last wins, when the page begins after it', () => {
            const { texts } = showFullLines();
            const shown = document.createRange();
            shown.selectNodeContents(texts[2]);

            expect(find(shown, 200, THIRD_PAGE, false, [texts[2], texts[3]])).toBe(422);
        });

        it('a nearer one behind wins over a farther one ahead', () => {
            const { shown, texts } = showFullLines();
            boxes.set(texts[4], [[1221, 1240]]);

            expect(find(shown, 200, THIRD_PAGE, false, [texts[3], texts[2]])).toBe(821);
        });

        it('the last one itself wins only when no other fits', () => {
            const shown = show(SPLIT, [[[20, 380]], [[420, 450]], [[500, 700]]]);
            const last = document.querySelector('p')!.lastChild as Text;

            expect(find(shown, 200, SECOND_PAGE, false, [last])).toBe(500);
        });
    });

    describe('lines beside a block', () => {
        const THREE_PAGES: Side[] = [[20, 380], [420, 780], [820, 1180]];
        const THIRD_PAGE: Side = [800, 1200];
        const HEADING = '<span style="display: block; float: none">Heading</span>';

        it.each([
            { name: 'text first', html: `<p>${HEADING}One <abbr style="display: inline">Mr.</abbr> Two</p>` },
            { name: 'an inline element first', html: `<p>${HEADING}<i style="display: inline">One</i><br style="display: inline"/> Mr. <i style="display: inline">Two</i></p>` },
        ])('start on the page of the first of them: $name', ({ html }) => {
            const shown = show(html, [[[20, 380]], [[420, 780]], [[820, 850]], [[900, 1100]]], THREE_PAGES);

            expect(find(shown, 600, THIRD_PAGE)).toBe(900);
            expect(find(shown, 200, THIRD_PAGE)).toBeNull();
        });

        it('start with the first text that has a box', () => {
            const shown = show(
                `<p>${HEADING} <abbr style="display: inline">One</abbr> Two</p>`,
                [[[20, 380]], [], [[420, 780]], [[900, 1100]]],
                THREE_PAGES,
            );

            expect(find(shown, 600, THIRD_PAGE)).toBe(900);
        });

        it('start where a line that hangs out before its page is', () => {
            const shown = show(
                `<p>${HEADING}One <abbr style="display: inline">Mr.</abbr> Two</p>`,
                [[[20, 380]], [[410, 430]], [[820, 850]], [[900, 1100]]],
                THREE_PAGES,
            );

            expect(find(shown, 600, THIRD_PAGE)).toBe(900);
        });
    });

    it('finds the text when all that is shown is in it', () => {
        show(SPLIT, [[[20, 380]], [[420, 450]], [[500, 700]]]);
        const shown = document.createRange();
        shown.selectNodeContents(document.querySelector('p')!.lastChild!);

        expect(find(shown, 200)).toBe(500);
    });

    it('asks the texts, not the element all that is shown is in', () => {
        show(
            '<p>One <i style="display: inline">Two <abbr style="display: inline">Mr.</abbr></i></p>',
            [[[20, 380]], [[420, 500]], [[500, 780]]],
        );
        const shown = document.createRange();
        const italic = document.querySelector('i')!;
        boxes.set(italic, [[420, 780]]);
        shown.selectNodeContents(italic);

        expect(find(shown, 200)).toBeNull();
        expect(find(shown, 60)).toBe(420);
    });

    it('goes by the height in vertical text', () => {
        isVertical = true;
        const shown = show(SPLIT, [[[20, 380]], [[420, 450]], [[500, 700]]]);

        expect(find(shown, 200, SECOND_PAGE, true)).toBe(500);
    });

    it.each(['inline', 'contents', 'ruby', 'ruby-text'])('looks past an element shown as %s for the paragraph', (display) => {
        const shown = show(`<p>One <span style="display: ${display}">Two</span></p>`, [[[20, 380]], [[500, 700]]]);
        jest.spyOn(window, 'getComputedStyle').mockImplementation((element) => ({
            display: element.tagName === 'SPAN' ? display : 'block',
        }) as CSSStyleDeclaration);

        expect(find(shown, 200)).toBe(500);
    });

    it('takes a box of its own for what holds its text', () => {
        const shown = show('<p>One <span style="display: inline-block">Two</span></p>', [[[20, 380]], [[500, 700]]]);
        boxes.set(document.querySelector('span')!, [[500, 700]]);

        expect(find(shown, 200)).toBeNull();
    });

    it('takes no empty box for a part or a line', () => {
        const shown = show(SPLIT, [[[20, 380]], [[420, 450]], [[900, 900], [500, 700]]], [[0, 0], ...PARAGRAPH]);

        expect(find(shown, 200)).toBe(500);
    });

    it('finds none in a paragraph with no boxes', () => {
        const shown = show(SPLIT, [[[20, 380]], [[420, 450]], [[500, 700]]], []);

        expect(find(shown, 600)).toBeNull();
    });

    it('finds none in text with no boxes', () => {
        const shown = show(SPLIT, []);

        expect(find(shown, 200)).toBeNull();
    });
});
