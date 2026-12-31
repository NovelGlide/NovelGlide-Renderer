// Chromium's scroll to a piece of a paragraph that goes on over a page break
// (gotcha #58). jsdom lays nothing out, so each test gives the boxes. A page is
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

    function find(shown: Range, center: number, page: Side = SECOND_PAGE, isVerticalText = false): number | null {
        return dataSource.findStart(shown, center, page[0], page[1], isVerticalText);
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

    it('the last text that fits wins', () => {
        const shown = show(SPLIT, [[[20, 380]], [[820, 1180]], [[1220, 1580]]], [
            [20, 380], [420, 780], [820, 1180], [1220, 1580],
        ]);

        expect(find(shown, 200, [800, 1600])).toBe(1220);
    });

    it('a text that does not fit leaves the one before it', () => {
        const shown = show(SPLIT, [[[20, 380]], [[420, 780]], [[420, 440]]]);

        expect(find(shown, 200)).toBe(420);
    });

    it.each([
        { name: 'ends where the page starts', page: [700, 1100] as Side, found: null },
        { name: 'has its middle where the page starts', page: [600, 1000] as Side, found: null },
        { name: 'has its middle just after the page starts', page: [599, 999] as Side, found: 500 },
        { name: 'has its middle where the page ends', page: [200, 600] as Side, found: null },
        { name: 'has its middle just before the page ends', page: [201, 601] as Side, found: 500 },
    ])('asks only the text on the page, however far the range runs: a line that $name', ({ page, found }) => {
        const shown = show(SPLIT, [[[20, 380]], [[420, 450]], [[500, 700]]]);

        expect(find(shown, 200, page)).toBe(found);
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

    it('asks only the text shown', () => {
        const shown = show(SPLIT, [[[20, 380]], [[420, 450]], [[500, 700]]]);
        shown.setEnd(document.querySelector('abbr')!.firstChild!, 1);

        expect(find(shown, 200)).toBeNull();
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
