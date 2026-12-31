import { Paginator } from '@foliate/paginator.js';
import { FoliateTrailingBlankPageDataSource } from '@src/core/foliate/data/data_sources/FoliateTrailingBlankPageDataSource';

/**
 * The page count without the blank pages at a section's end (gotcha #51).
 *
 * jsdom lays nothing out, so each test places the boxes by hand on pages
 * 100 px wide and long, side by side, and gives each element its computed
 * style. foliate's own `pages` getter runs for real on them; its
 * `scrollToAnchor` is a spy, since it needs a real view.
 *
 * Techniques: decision table (what a trailing page holds → kept or not),
 * boundary values (a box that ends on a page's edge), state transition (a
 * count read again in the same task, in a new layout, in a later task).
 */
const PAGE_SIZE = 100;

/** The computed style of a box that shows nothing. */
const PLAIN_STYLE = {
    content: 'none',
    direction: 'ltr',
    backgroundImage: 'none',
    backgroundColor: 'rgba(0, 0, 0, 0)',
    boxShadow: 'none',
    outlineStyle: 'none',
    outlineWidth: '3px',
    borderTopWidth: '0px',
    borderRightWidth: '0px',
    borderBottomWidth: '0px',
    borderLeftWidth: '0px',
};

type Style = Partial<typeof PLAIN_STYLE>;

/** What foliate's `Paginator` holds that the page count reads. */
class PaginatorStub {
    viewSize: number;
    size = PAGE_SIZE;
    sideProp = 'width';
    scrolled = false;
    columnCount = 1;
    readonly getContents: jest.Mock;

    /** [pageCount] pages, and foliate's virtual page at either end. */
    constructor(pageCount: number, doc: Document | null) {
        this.viewSize = (pageCount + 2) * PAGE_SIZE;
        this.getContents = jest.fn(() => (doc === null ? [] : [{ index: 0, doc }]));
    }
}

const nativePages = Object.getOwnPropertyDescriptor(Paginator.prototype, 'pages')!;
const nativeScrollToAnchor = Paginator.prototype.scrollToAnchor;
const nativeRender = Paginator.prototype.render;
const scrollToAnchor = jest.fn(async (_anchor: unknown, _select?: boolean) => undefined);

let frame: HTMLIFrameElement;
let layOutNatively: jest.Mock<void, []>;
let doc: Document;
/** The boxes of an element or a text node. */
let boxes: Map<Node, DOMRect[]>;
/** The computed style of an element, or of one of its pseudo-elements. */
let styles: Map<string, Style>;
/** Where the document itself starts, which every place is counted from. */
let origin: { x: number; y: number };

function buildStyleKey(element: Element, pseudoElement = ''): string {
    return `${element.id || element.localName}${pseudoElement}`;
}

/** Gives [node] a box from [start] to [end] px along the pages. */
function place(node: Node, start: number, end: number): void {
    boxes.set(node, [...(boxes.get(node) ?? []), new DOMRect(start + origin.x, 5, end - start, 10)]);
}

function setBody(html: string): void {
    doc.body.innerHTML = html;
}

function findById(id: string): HTMLElement {
    return doc.getElementById(id)!;
}

/** A paginator on [pageCount] pages of the document, through the wrapped prototype. */
function buildPaginator(pageCount: number, content: Document | null = doc): Paginator & PaginatorStub {
    const paginator = new PaginatorStub(pageCount, content);
    Object.setPrototypeOf(paginator, Paginator.prototype);
    return paginator as never;
}

/** The pages counted, less the two virtual ones. */
function countPages(paginator: Paginator): number {
    return paginator.pages - 2;
}

beforeEach(() => {
    frame = document.createElement('iframe');
    document.body.append(frame);
    doc = frame.contentDocument!;
    const view = frame.contentWindow as Window & typeof globalThis;
    boxes = new Map();
    styles = new Map();
    origin = { x: 0, y: 0 };
    view.Element.prototype.getClientRects = function getClientRects(this: Element) {
        return (boxes.get(this) ?? []) as never;
    };
    view.Range.prototype.getClientRects = function getClientRects(this: Range) {
        return (boxes.get(this.startContainer) ?? []) as never;
    };
    doc.documentElement.getBoundingClientRect = () => new DOMRect(origin.x, origin.y, PAGE_SIZE, PAGE_SIZE);
    view.getComputedStyle = ((element: Element, pseudoElement?: string) => ({
        ...PLAIN_STYLE,
        ...styles.get(buildStyleKey(element, pseudoElement)),
    })) as never;
    scrollToAnchor.mockClear();
    Paginator.prototype.scrollToAnchor = scrollToAnchor;
    layOutNatively = jest.fn();
    Paginator.prototype.render = layOutNatively;
    new FoliateTrailingBlankPageDataSource().install();
});

afterEach(() => {
    Object.defineProperty(Paginator.prototype, 'pages', nativePages);
    Paginator.prototype.scrollToAnchor = nativeScrollToAnchor;
    Paginator.prototype.render = nativeRender;
    frame.remove();
});

/** A picture on page 1 in a box that reaches to [end]. */
function layOutTallBox(end: number): void {
    setBody('<div id="box"><img id="picture"></div>');
    place(findById('box'), 0, end);
    place(findById('picture'), 10, 90);
}

describe('the blank pages at the end of a section', () => {
    it.each([[2, 150], [3, 250]])('are left out: a picture in a box of %i pages is one page', (pageCount, end) => {
        layOutTallBox(end);

        expect(countPages(buildPaginator(pageCount))).toBe(1);
    });

    it('are left out along the height in vertical text', () => {
        setBody('<div id="box"><img id="picture"></div><p id="last"></p>');
        origin = { x: 700, y: -100 };
        boxes.set(findById('box'), [new DOMRect(700, -100, 10, 350)]);
        boxes.set(findById('picture'), [new DOMRect(700, -90, 10, 80)]);
        boxes.set(findById('last'), [new DOMRect(700, 10, 10, 20)]);
        const paginator = buildPaginator(4);
        paginator.sideProp = 'height';

        expect(countPages(paginator)).toBe(2);
    });

    it('are counted from where the document starts', () => {
        origin = { x: -300, y: 40 };
        layOutTallBox(250);

        expect(countPages(buildPaginator(3))).toBe(1);
    });

    it('are left out though the body itself reaches onto them with a colour', () => {
        layOutTallBox(150);
        place(doc.body, 0, 150);
        styles.set('body', { backgroundColor: 'rgb(1, 2, 3)' });

        expect(countPages(buildPaginator(2))).toBe(1);
    });

    it('leave one page of a section with nothing in it', () => {
        setBody('');

        expect(countPages(buildPaginator(2))).toBe(1);
    });
});

describe('a page kept at the end of a section', () => {
    /** Page 1 holds text; `last` is placed on page 2 by the test. */
    function layOutLast(html: string): HTMLElement {
        setBody(`<p id="first">one</p>${html}`);
        place(findById('first').firstChild!, 0, 90);
        return findById('last');
    }

    it.each([
        ['text', 'two', 2],
        ['a no-break space', '\u00a0', 2],
        ['white space only', ' \t\r\n\f', 1],
    ])('for a text node: %s', (_label, text, expected) => {
        const last = layOutLast('<p id="last"></p>');
        last.append(text);
        place(last.firstChild!, 100, 130);

        expect(countPages(buildPaginator(2))).toBe(expected);
    });

    it('for an empty box that starts on it, as after a page break', () => {
        place(layOutLast('<p id="last"></p>'), 100, 130);

        expect(countPages(buildPaginator(2))).toBe(2);
    });

    it('for an empty box that starts on it within a rounding error', () => {
        place(layOutLast('<p id="last"></p>'), 99, 130);

        expect(countPages(buildPaginator(2))).toBe(2);
    });

    it('not for an empty box that starts just before it', () => {
        place(layOutLast('<p id="last"></p>'), 98.9, 130);

        expect(countPages(buildPaginator(2))).toBe(1);
    });

    it.each([[0, 10], [10, 0]])('not for a box of no area, %i by %i', (width, height) => {
        boxes.set(layOutLast('<p id="last"></p>'), [new DOMRect(100, 0, width, height)]);

        expect(countPages(buildPaginator(2))).toBe(1);
    });

    it.each(['img', 'svg', 'video', 'audio', 'hr', 'canvas', 'iframe', 'object', 'embed', 'math', 'input'])(
        'for <%s>, which reaches onto it',
        (tag) => {
            setBody(`<${tag} id="last">`);
            place(findById('last'), 0, 150);

            expect(countPages(buildPaginator(2))).toBe(2);
        },
    );

    it.each([[201, 2], [201.1, 3]])('up to where a picture ends: %d px', (end, expected) => {
        setBody('<img id="last">');
        place(findById('last'), 0, end);

        expect(countPages(buildPaginator(3))).toBe(expected);
    });

    it('up to the last of a picture\'s boxes, whatever their order', () => {
        setBody('<img id="last">');
        place(findById('last'), 110, 150);
        place(findById('last'), 0, 50);

        expect(countPages(buildPaginator(3))).toBe(2);
    });

    it.each<[string, Style, number]>([
        ['a background picture', { backgroundImage: 'url(a.png)' }, 2],
        ['a background colour', { backgroundColor: 'rgb(1, 2, 3)' }, 2],
        ['a see-through background', { backgroundColor: 'rgba(0, 0, 0, 0.5)' }, 2],
        ['a black background', { backgroundColor: 'rgb(0, 0, 0)' }, 2],
        ['a transparent colour that is not black', { backgroundColor: 'rgba(255, 0, 0, 0)' }, 1],
        ['a shadow', { boxShadow: '0 0 1px red' }, 2],
        ['an outline', { outlineStyle: 'solid', outlineWidth: '1px' }, 2],
        ['an outline of no width', { outlineStyle: 'solid', outlineWidth: '0px' }, 1],
        ['a border above', { borderTopWidth: '1px' }, 2],
        ['a border on the right', { borderRightWidth: '1px' }, 2],
        ['a border below', { borderBottomWidth: '1px' }, 2],
        ['a border on the left', { borderLeftWidth: '1px' }, 2],
    ])('for a box that reaches onto it with %s', (_label, style, expected) => {
        layOutTallBox(150);
        styles.set('box', style);

        expect(countPages(buildPaginator(2))).toBe(expected);
    });

    it.each<[string, string, Style, number]>([
        ['text before', '::before', { content: '"THE END"' }, 2],
        ['text after', '::after', { content: '"THE END"' }, 2],
        ['an ornament after', '::after', { content: '""', backgroundColor: 'rgb(1, 2, 3)' }, 2],
        ['a clearfix', '::after', { content: '" "' }, 1],
        ['no content, whatever its colour', '::after', { content: 'none', backgroundColor: 'rgb(1, 2, 3)' }, 1],
        ['normal content, whatever its colour', '::after', { content: 'normal', backgroundColor: 'rgb(1, 2, 3)' }, 1],
        ['no computed content', '::after', { content: '', backgroundColor: 'rgb(1, 2, 3)' }, 1],
    ])('for a box that reaches onto it with %s', (_label, pseudoElement, style, expected) => {
        layOutTallBox(150);
        styles.set(`box${pseudoElement}`, style);

        expect(countPages(buildPaginator(2))).toBe(expected);
    });

    it('in the middle, with something after it', () => {
        const last = layOutLast('<p id="last">three</p>');
        place(last.firstChild!, 200, 230);

        expect(countPages(buildPaginator(3))).toBe(3);
    });

    it('for a box before the last node that reaches further than it', () => {
        setBody('<div id="box"><img id="wide"><p id="near">two</p></div>');
        place(findById('box'), 0, 350);
        place(findById('wide'), 0, 250);
        place(findById('near').firstChild!, 110, 130);

        expect(countPages(buildPaginator(4))).toBe(3);
    });

    it('counted from where the document starts', () => {
        origin = { x: -300, y: 40 };
        setBody('<img id="last">');
        place(findById('last'), 0, 150);

        expect(countPages(buildPaginator(2))).toBe(2);
    });

    it('ends the look through the section there', () => {
        const last = layOutLast('<img id="last">');
        place(last, 100, 150);
        const readFirstBoxes = jest.spyOn(findById('first'), 'getClientRects');

        expect(countPages(buildPaginator(2))).toBe(2);
        expect(readFirstBoxes).not.toHaveBeenCalled();
    });

    it('never past foliate\'s own count', () => {
        setBody('<img id="last">');
        place(findById('last'), 0, 950);

        expect(countPages(buildPaginator(2))).toBe(2);
    });
});

describe('the last column of a spread at the end of a section', () => {
    /** Two columns of 50 px a page; [direction] is the text's. */
    function isLastColumnBlank(pageCount: number, direction = 'ltr'): boolean {
        styles.set('body', { direction });
        const paginator = buildPaginator(pageCount);
        paginator.columnCount = 2;
        return new FoliateTrailingBlankPageDataSource().isLastColumnBlank(paginator);
    }

    it.each([
        ['ends in the first column', 110, 140, true],
        ['ends at the first column\'s edge', 110, 151, true],
        ['ends in the last column', 110, 152, false],
    ])('text that %s', (_label, start, end, expected) => {
        setBody('<p id="first">one</p><p id="last">two</p>');
        place(findById('first').firstChild!, 0, 90);
        place(findById('last').firstChild!, start, end);

        expect(isLastColumnBlank(2)).toBe(expected);
    });

    it('in right-to-left text, counted from the right', () => {
        setBody('<p id="last">two</p>');
        // The document is 100 px wide, one spread.
        place(findById('last').firstChild!, 60, 90);
        expect(isLastColumnBlank(1, 'rtl')).toBe(true);

        place(findById('last').firstChild!, 10, 40);
        expect(isLastColumnBlank(1, 'rtl')).toBe(false);
    });

    it.each([[49, 50, false], [51.1, 90, true]])(
        'in right-to-left text, an empty box from %d to %d px',
        (start, end, expected) => {
            setBody('<p id="last"></p>');
            place(findById('last'), start, end);

            expect(isLastColumnBlank(1, 'rtl')).toBe(expected);
        },
    );

    it('passes over what has no box, at the end of a page of two columns', () => {
        setBody('<p id="last">two</p> <p hidden></p>');
        place(findById('last').firstChild!, 60, 90);

        expect(isLastColumnBlank(1)).toBe(false);
    });

    it('is blank beside a page colour of the section\'s own', () => {
        setBody('<p id="last">two</p>');
        styles.set('body', { backgroundColor: 'rgb(1, 2, 3)' });
        place(doc.body, 0, 100);
        place(findById('last').firstChild!, 10, 40);

        const paginator = buildPaginator(1);
        paginator.columnCount = 2;
        expect(new FoliateTrailingBlankPageDataSource().isLastColumnBlank(paginator)).toBe(true);
    });

    it('in right-to-left text, a box half a pixel over the edge is still in the first column', () => {
        setBody('<p id="last">two</p>');
        place(findById('last').firstChild!, 49.5, 90);

        expect(isLastColumnBlank(1, 'rtl')).toBe(true);
    });

    it('looks back no further than the last text on an earlier page', () => {
        setBody('<p id="first">one</p><p id="second">two</p><p id="last"></p>');
        place(findById('second').firstChild!, 60, 90);
        place(findById('last'), 110, 140);
        const readFirstBoxes = jest.spyOn(findById('first'), 'getClientRects');

        expect(isLastColumnBlank(2)).toBe(true);
        expect(readFirstBoxes).not.toHaveBeenCalled();
    });

    it('looks past text in the first column, which a picture may stand beside', () => {
        setBody('<img id="picture"><p id="last">two</p>');
        place(findById('picture'), 160, 190);
        place(findById('last').firstChild!, 110, 140);

        expect(isLastColumnBlank(2)).toBe(false);
    });

    it('is blank in a section with nothing in it, and unknown with no section', () => {
        setBody('');
        expect(isLastColumnBlank(1)).toBe(true);

        const paginator = buildPaginator(1, null);
        expect(new FoliateTrailingBlankPageDataSource().isLastColumnBlank(paginator)).toBe(false);
    });
});

describe('a count left to foliate', () => {
    beforeEach(() => {
        layOutTallBox(150);
    });

    it('in a scrolled view', () => {
        const paginator = buildPaginator(2);
        paginator.scrolled = true;

        expect(countPages(paginator)).toBe(2);
    });

    it('for a section of one page, without looking at it', () => {
        const paginator = buildPaginator(1);

        expect(countPages(paginator)).toBe(1);
        expect(paginator.getContents).not.toHaveBeenCalled();
    });

    it('while the size of the view is not known', () => {
        const paginator = buildPaginator(2);
        paginator.size = 0;
        paginator.viewSize = 0;

        expect(paginator.pages).toBeNaN();
        expect(paginator.getContents).not.toHaveBeenCalled();
    });

    it('while no section is loaded', () => {
        expect(countPages(buildPaginator(2, null))).toBe(2);
    });

    it('while the section has no body', () => {
        doc.body.remove();

        expect(countPages(buildPaginator(2))).toBe(2);
    });

    it.each<[string, () => void]>([
        ['its body\'s dir', () => { doc.body.dir = 'rtl'; }],
        ['its root\'s dir', () => { doc.documentElement.dir = 'rtl'; }],
        ['its style', () => { styles.set('body', { direction: 'rtl' }); }],
    ])('for a right-to-left section, by %s', (_label, turnRightToLeft) => {
        turnRightToLeft();

        expect(countPages(buildPaginator(2))).toBe(2);
    });
});

describe('a count read again', () => {
    beforeEach(() => {
        layOutTallBox(150);
    });

    it('in the same task is not counted again', () => {
        const paginator = buildPaginator(2);

        expect([countPages(paginator), countPages(paginator)]).toEqual([1, 1]);
        expect(paginator.getContents).toHaveBeenCalledTimes(1);
    });

    it('in a later task is counted again', async () => {
        const paginator = buildPaginator(2);
        countPages(paginator);
        await Promise.resolve();
        place(findById('picture'), 110, 120);

        expect(countPages(paginator)).toBe(2);
    });

    it('in the same task is counted again once foliate lays out again', () => {
        setBody('<div id="box"></div><img id="picture">');
        place(findById('picture'), 110, 190);
        const paginator = buildPaginator(2);
        countPages(paginator);
        boxes.clear();
        place(findById('box'), 0, 150);
        place(findById('picture'), 10, 90);

        Paginator.prototype.render.call(paginator);

        expect(layOutNatively).toHaveBeenCalledTimes(1);
        expect(countPages(paginator)).toBe(1);
    });

    it('of another view is its own', () => {
        expect(countPages(buildPaginator(2))).toBe(1);
        expect(countPages(buildPaginator(2, null))).toBe(2);
    });

    it.each<[string, (paginator: PaginatorStub) => void]>([
        ['page count', (paginator) => { paginator.viewSize += PAGE_SIZE; }],
        ['page size', (paginator) => { paginator.size = 200; paginator.viewSize = 800; }],
        ['side', (paginator) => { paginator.sideProp = 'height'; }],
        ['column count', (paginator) => { paginator.columnCount = 2; }],
    ])('in the same task is counted again once the %s changed', (_label, change) => {
        const paginator = buildPaginator(2);
        countPages(paginator);

        change(paginator);
        countPages(paginator);

        expect(paginator.getContents).toHaveBeenCalledTimes(2);
    });
});

describe('scrolling to an anchor', () => {
    /** A picture on page 1, and an empty anchor at [start] past the end of its tall box. */
    function layOutAnchor(start: number): HTMLElement {
        setBody('<div id="box"><img id="picture"></div><a id="anchor"></a>');
        place(findById('box'), 0, 150);
        place(findById('picture'), 10, 90);
        boxes.set(findById('anchor'), [new DOMRect(start, 0, 0, 0)]);
        return findById('anchor');
    }

    function buildCollapsedRange(node: Node, offset: number): Range {
        const range = doc.createRange();
        range.setStart(node, offset);
        return range;
    }

    it.each([[100, 1], [99, 'anchor']])('goes to the last page for one on a blank page left out, at %i px', async (start, expected) => {
        const anchor = layOutAnchor(start);

        await buildPaginator(2).scrollToAnchor(anchor, true);

        expect(scrollToAnchor).toHaveBeenCalledWith(expected === 1 ? 1 : anchor, true);
    });

    it('measures along the height in vertical text', async () => {
        const anchor = layOutAnchor(0);
        boxes.set(anchor, [new DOMRect(0, 100, 0, 0)]);
        const paginator = buildPaginator(2);
        paginator.sideProp = 'height';

        await paginator.scrollToAnchor(anchor);

        expect(scrollToAnchor).toHaveBeenCalledWith(1, undefined);
    });

    it.each([[[0, 10], [10, 0]], [[10, 0], [0, 10]]])('passes over the boxes of no area before one with an area', async (first, second) => {
        const anchor = layOutAnchor(0);
        boxes.set(anchor, [
            new DOMRect(0, 0, first[0], first[1]),
            new DOMRect(0, 0, second[0], second[1]),
            new DOMRect(110, 0, 10, 10),
        ]);
        // Its own box would keep the page; only the scroll is asked here.
        const paginator = buildPaginator(2);
        Object.defineProperty(paginator, 'pages', { value: 3 });

        await paginator.scrollToAnchor(anchor);

        expect(scrollToAnchor).toHaveBeenCalledWith(1, undefined);
    });

    it('leaves an anchor alone where no page was left out', async () => {
        setBody('<img id="picture"><a id="anchor"></a>');
        place(findById('picture'), 0, 150);
        boxes.set(findById('anchor'), [new DOMRect(200, 0, 0, 0)]);

        await buildPaginator(2).scrollToAnchor(findById('anchor'));

        expect(scrollToAnchor).toHaveBeenCalledWith(findById('anchor'), undefined);
    });

    it.each([[0], [0.5], [null], [undefined]])('leaves a target that is no node alone: %s', async (anchor) => {
        layOutAnchor(100);

        await buildPaginator(2).scrollToAnchor(anchor);

        expect(scrollToAnchor).toHaveBeenCalledWith(anchor, undefined);
    });

    it('leaves an anchor with no box alone', async () => {
        const anchor = layOutAnchor(100);
        boxes.delete(anchor);

        await buildPaginator(2).scrollToAnchor(anchor);

        expect(scrollToAnchor).toHaveBeenCalledWith(anchor, undefined);
    });

    it('measures a range by its own boxes', async () => {
        const anchor = layOutAnchor(0);
        anchor.append('\u00a0');
        boxes.set(anchor.firstChild!, [new DOMRect(110, 0, 0, 0)]);
        const range = doc.createRange();
        range.selectNodeContents(anchor.firstChild!);

        await buildPaginator(2).scrollToAnchor(range);

        expect(scrollToAnchor).toHaveBeenCalledWith(1, undefined);
    });

    it('measures a collapsed range by the element after it', async () => {
        const anchor = layOutAnchor(100);

        await buildPaginator(2).scrollToAnchor(buildCollapsedRange(doc.body, 1));

        expect(doc.body.childNodes[1]).toBe(anchor);
        expect(scrollToAnchor).toHaveBeenCalledWith(1, undefined);
    });

    it.each([[0, ' '], [1, ' ']])('measures a collapsed range with no element after it by the element it is in, at %i', async (offset, text) => {
        const anchor = layOutAnchor(100);
        anchor.append(text);
        boxes.set(anchor.firstChild!, [new DOMRect(0, 0, 0, 0)]);

        await buildPaginator(2).scrollToAnchor(buildCollapsedRange(anchor, offset));

        expect(scrollToAnchor).toHaveBeenCalledWith(1, undefined);
    });

    it('measures a collapsed range in text by the element around it', async () => {
        const anchor = layOutAnchor(100);
        anchor.append(' ');
        boxes.set(anchor.firstChild!, [new DOMRect(0, 0, 0, 0)]);

        await buildPaginator(2).scrollToAnchor(buildCollapsedRange(anchor.firstChild!, 0));

        expect(scrollToAnchor).toHaveBeenCalledWith(1, undefined);
    });
});

it('install() wraps foliate once only', () => {
    const dataSource = new FoliateTrailingBlankPageDataSource();
    dataSource.install();
    const wrapped = Paginator.prototype.scrollToAnchor;

    dataSource.install();

    expect(Paginator.prototype.scrollToAnchor).toBe(wrapped);
});
