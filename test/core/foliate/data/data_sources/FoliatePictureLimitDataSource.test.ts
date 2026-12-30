import { Paginator } from '@foliate/paginator.js';
import { FoliatePictureLimitDataSource } from '@src/core/foliate/data/data_sources/FoliatePictureLimitDataSource';

/**
 * The limits that keep a picture from being cut by the edge of the page
 * (gotcha #53).
 *
 * jsdom computes neither `writing-mode` nor a limit in `vh`, so each test
 * gives its elements the computed style a browser answers. What the limits do
 * to a real page was checked in Chromium and WebKitGTK.
 *
 * Techniques: decision table (which length the book gives → what is written),
 * boundary values (a box as long as the page), state transition (a page that
 * shrinks and grows again, a frame hidden and shown).
 */
const PLAIN_STYLE: Record<string, string> = {
    'writing-mode': 'vertical-rl',
    display: 'block',
    'box-sizing': 'content-box',
    width: 'auto',
    height: 'auto',
    ...Object.fromEntries(['width', 'height'].flatMap((side) => [
        [`max-${side}`, 'none'],
        [`min-${side}`, '0px'],
    ])),
    ...Object.fromEntries(['top', 'bottom', 'left', 'right'].flatMap((edge) => [
        [`margin-${edge}`, '0px'],
        [`padding-${edge}`, '0px'],
        [`border-${edge}-width`, '0px'],
    ])),
};

/** The gap foliate takes off a page of 1000 px, so that 800 px are left. */
const GAP = '--_gap: 16.6666666667%';

let frame: HTMLIFrameElement;
let doc: Document;
let dataSource: FoliatePictureLimitDataSource;
let paginator: Paginator;
const nativeColumnCount = Object.getOwnPropertyDescriptor(Paginator.prototype, 'columnCount');
/** The computed style of an element by its id, where it isn't the plain one. */
let styles: Record<string, Record<string, string>>;
/** The same, only while the frame is shown. */
let shownStyles: Record<string, Record<string, string>>;

/** A paginator whose pages follow one another along [sideProp], through the wrapped prototype. */
function buildPaginator(sideProp: string): Paginator {
    const top = document.createElement('div');
    top.setAttribute('style', GAP);
    document.body.append(top);
    return Object.create(Paginator.prototype, {
        sideProp: { value: sideProp, writable: true },
        size: { value: 1000, writable: true },
        shadowRoot: { value: { getElementById: () => top } },
    }) as Paginator;
}

beforeEach(() => {
    frame = document.createElement('iframe');
    frame.style.display = 'none';
    document.body.append(frame);
    doc = frame.contentDocument!;
    dataSource = new FoliatePictureLimitDataSource();
    dataSource.install();
    paginator = buildPaginator('height');
    styles = {};
    shownStyles = {};
    frame.contentWindow!.getComputedStyle = ((element: Element) => {
        const isShown = frame.style.display === 'block';
        const style: Record<string, string> = {
            ...PLAIN_STYLE,
            ...styles[element.id],
            ...(isShown ? shownStyles[element.id] : {}),
        };
        return {
            display: style.display,
            boxSizing: style['box-sizing'],
            writingMode: style['writing-mode'],
            getPropertyValue: (name: string) => style[name],
        };
    }) as never;
});

afterEach(() => {
    frame.remove();
    delete (Paginator.prototype as { columnCount?: number }).columnCount;
    if (nativeColumnCount) {
        Object.defineProperty(Paginator.prototype, 'columnCount', nativeColumnCount);
    }
});

/** Lays the section out as foliate does: it sets the column count, then lays out. */
function layOut(size = 1000, columnCount = 1): void {
    (paginator as { size: number }).size = size;
    paginator.columnCount = columnCount;
}

function limit(html: string): void {
    doc.body.innerHTML = html;
    dataSource.readPictures(paginator, doc);
    layOut();
}

/** Lays the whole section out in horizontal text. */
function setHorizontal(): void {
    styles[''] = { 'writing-mode': 'horizontal-tb' };
    paginator = buildPaginator('width');
}

/** What the element of [id] has for [name], px rounded. */
function readWritten(name: string, id: string): string {
    return readStyleOf(doc.getElementById(id)!, name);
}

function readStyleOf(element: HTMLElement, name: string): string {
    const value = element.style.getPropertyValue(name).replace(/[\d.]+px/g, (px) => `${Math.round(parseFloat(px))}px`);
    return value && `${value} !${element.style.getPropertyPriority(name)}`;
}

describe('a picture', () => {
    it.each(['img', 'video', 'svg'])('%s with no maximum of its own may be as high as the page in vertical text', (name) => {
        limit(`<${name} id="picture"></${name}>`);

        expect(readWritten('max-height', 'picture')).toBe('min(100%, 800px) !important');
        expect(readWritten('max-width', 'picture')).toBe('');
    });

    it('may be as wide as the page in horizontal text', () => {
        setHorizontal();

        limit('<img id="picture">');

        expect(readWritten('max-width', 'picture')).toBe('min(100%, 800px) !important');
        expect(readWritten('max-height', 'picture')).toBe('');
    });

    it('may be as long as one column of a page with two', () => {
        limit('<img id="picture">');

        layOut(1000, 2);

        expect(readWritten('max-height', 'picture')).toBe('min(100%, 300px) !important');
    });

    it.each([
        ['none', 'min(100%, 800px) !important'],
        ['0px', 'min(100%, 800px) !important'],
        ['1200px', '800px !important'],
        ['400px', '400px !important'],
        ['80%', 'min(80%, 800px) !important'],
        ['max-content', ''],
    ])('with a maximum of %s has %p', (maximum, written) => {
        styles.picture = { 'max-height': maximum };

        limit('<img id="picture">');

        expect(readWritten('max-height', 'picture')).toBe(written);
    });

    it('follows a page that shrinks and grows again', () => {
        styles.picture = { 'max-height': '700px', 'min-height': '600px' };
        limit('<img id="picture">');
        expect(readWritten('min-height', 'picture')).toBe('');

        layOut(500);
        expect(readWritten('max-height', 'picture')).toBe('400px !important');
        expect(readWritten('min-height', 'picture')).toBe('400px !important');

        layOut(1000);
        expect(readWritten('max-height', 'picture')).toBe('700px !important');
        expect(readWritten('min-height', 'picture')).toBe('600px !important');
    });

    it('leaves a minimum in percent as it is', () => {
        styles.picture = { 'min-height': '100%' };

        limit('<img id="picture">');

        expect(readWritten('min-height', 'picture')).toBe('');
    });

    it('inside another drawing is part of it', () => {
        limit('<svg id="outer"><svg id="inner"></svg></svg>');

        expect(readWritten('max-height', 'outer')).not.toBe('');
        expect(readWritten('max-height', 'inner')).toBe('');
    });

    it('leaves room for what stands before it, up to the body', () => {
        doc.body.id = 'body';
        styles.body = { 'padding-top': '1px' };
        styles.box = { 'margin-top': '2px', 'border-top-width': '4px', 'padding-top': '8px', 'padding-bottom': '500px' };
        styles.picture = { 'margin-top': '16px', 'padding-top': '500px', 'margin-bottom': '500px', 'margin-left': '500px' };

        limit('<div id="box"><img id="picture"></div>');

        expect(readWritten('max-height', 'picture')).toBe('min(100%, 769px) !important');
    });

    it.each([['5%', 760], ['auto', 800], ['-50px', 800]])('with a margin of %s has room for %i px', (margin, room) => {
        styles.picture = { 'margin-top': margin };

        limit('<img id="picture">');

        expect(readWritten('max-height', 'picture')).toBe(`min(100%, ${room}px) !important`);
    });

    it('gets no limit below 0', () => {
        styles.picture = { 'margin-top': '900px' };

        limit('<img id="picture">');

        expect(readWritten('max-height', 'picture')).toBe('min(100%, 0px) !important');
    });
});

describe('a box around a picture', () => {
    it.each([
        ['auto', ''],
        ['100%', ''],
        ['min-content', ''],
        ['799px', ''],
        ['801px', '800px !important'],
    ])('with a length of %s has a maximum of %p', (height, written) => {
        styles.box = { height };

        limit('<div id="box"><img></div>');

        expect(readWritten('max-height', 'box')).toBe(written);
    });

    it.each([
        ['700px', ''],
        ['900px', '800px !important'],
        ['50%', ''],
    ])('with its own maximum of %s has %p written over it', (maximum, written) => {
        styles.box = { height: '1200px', 'max-height': maximum };

        limit('<div id="box"><img></div>');

        expect(readWritten('max-height', 'box')).toBe(written);
    });

    it('gets its length back on a page long enough for it', () => {
        styles.box = { height: '1200px' };
        limit('<div id="box"><img></div>');

        layOut(2000);
        expect(readWritten('max-height', 'box')).toBe('none !important');
    });

    it('is shortened at each level', () => {
        styles.outer = { height: '1200px', 'padding-top': '10px' };
        styles.inner = { height: '1100px' };

        limit('<div id="outer"><div id="inner"><img></div></div>');

        expect(readWritten('max-height', 'outer')).toBe('790px !important');
        expect(readWritten('max-height', 'inner')).toBe('790px !important');
    });

    it.each([['content-box', 774], ['border-box', 799]])('that is %s has %i px left between its edges', (boxSizing, room) => {
        styles.box = {
            height: '1200px',
            'box-sizing': boxSizing,
            'margin-top': '1px',
            'border-top-width': '2px',
            'padding-top': '4px',
            'border-bottom-width': '8px',
            'padding-bottom': '11px',
        };

        limit('<div id="box"><img></div>');

        expect(readWritten('max-height', 'box')).toBe(`${room}px !important`);
    });

    it('has a minimum no longer than the page', () => {
        styles.box = { 'min-height': '1200px' };

        limit('<div id="box"><img></div>');

        expect(readWritten('min-height', 'box')).toBe('800px !important');
        expect(readWritten('max-height', 'box')).toBe('');
    });

    it('that is a table is left alone', () => {
        styles.box = { height: '1200px', display: 'table-cell' };

        limit('<div id="box"><img></div>');

        expect(readWritten('max-height', 'box')).toBe('');
    });

    it('that holds no picture is left alone', () => {
        styles.box = { height: '1200px' };

        limit('<div id="box">text</div><img>');

        expect(readWritten('max-height', 'box')).toBe('');
    });

    it('that is the body is given a length, since foliate takes its maximum off', () => {
        doc.body.id = 'body';
        styles.body = { height: '1200px' };

        limit('<img>');
        expect(readStyleOf(doc.body, 'height')).toBe('800px !important');

        layOut(2000);
        expect(readStyleOf(doc.body, 'height')).toBe('1200px !important');
    });
});

describe('a length in viewport units, which is 0 in a hidden frame', () => {
    beforeEach(() => {
        styles.picture = { 'max-height': '0px', 'margin-top': '0px' };
        shownStyles.picture = { 'max-height': '700px', 'margin-top': '150px' };
        styles.box = { height: '0px', 'margin-top': 'auto' };
        shownStyles.box = { height: '300px', 'margin-top': '99px' };
    });

    it.each([
        ['a style attribute', '<div id="box"><img id="picture" style="max-height: 70vh"></div>'],
        ['a style element', '<style>img { max-height: 70vh }</style><div id="box"><img id="picture"></div>'],
    ])('in %s is read with the frame shown, and the box may be as long as the page', (_label, html) => {
        limit(html);

        expect(readWritten('max-height', 'picture')).toBe('650px !important');
        expect(readWritten('max-height', 'box')).toBe('800px !important');
        expect(frame.style.display).toBe('none');
    });

    it('is not looked for in a section that has none', () => {
        limit('<div id="box"><img id="picture" style="max-height: 0"></div>');

        expect(readWritten('max-height', 'picture')).toBe('min(100%, 800px) !important');
        expect(readWritten('max-height', 'box')).toBe('');
    });

    it('leaves a box of no length at all alone', () => {
        shownStyles.box = { height: '0px' };

        limit('<div id="box"><img id="picture" style="max-height: 70vh"></div>');

        expect(readWritten('max-height', 'box')).toBe('');
    });
});

describe('the column count of a paginator', () => {
    it('is still the one foliate set, for each paginator', () => {
        const other = buildPaginator('height');
        expect(other.columnCount).toBeUndefined();

        other.columnCount = 2;
        paginator.columnCount = 1;

        expect([other.columnCount, paginator.columnCount]).toEqual([2, 1]);
    });

    it('is wrapped once', () => {
        const defineProperty = jest.spyOn(Object, 'defineProperty');

        dataSource.install();

        expect(defineProperty).not.toHaveBeenCalled();
        defineProperty.mockRestore();
    });

    it('limits nothing in a section without pictures, or a drawing with no body', () => {
        limit('<p id="text">text</p>');
        expect(doc.getElementById('text')!.getAttribute('style')).toBeNull();

        const drawing = document.implementation.createDocument('http://www.w3.org/2000/svg', 'svg');
        dataSource.readPictures(paginator, drawing);
        expect(() => layOut()).not.toThrow();
    });
});
