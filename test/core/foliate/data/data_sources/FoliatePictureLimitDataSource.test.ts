import { FoliatePictureLimitDataSource } from '@src/core/foliate/data/data_sources/FoliatePictureLimitDataSource';

/**
 * The limits that keep a picture from being cut by the edge of the page
 * (gotcha #53).
 *
 * jsdom computes neither `writing-mode` nor a limit in `vh`, so each test
 * gives its elements the computed style a browser answers. What the limits do
 * to a real page was checked in Chromium and WebKitGTK.
 *
 * Techniques: decision table (who has a length of its own, and which kind →
 * what is written), state (what is read while the frame is hidden and shown).
 */
const PLAIN_STYLE: Record<string, string> = {
    'writing-mode': 'vertical-rl',
    display: 'block',
    float: 'none',
    position: 'static',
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

let frame: HTMLIFrameElement;
let doc: Document;
/** The computed style of an element by its id, where it isn't the plain one. */
let styles: Record<string, Record<string, string>>;
/** The same, only while the frame is shown. */
let shownStyles: Record<string, Record<string, string>>;

beforeEach(() => {
    frame = document.createElement('iframe');
    frame.style.display = 'none';
    document.body.append(frame);
    doc = frame.contentDocument!;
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
            cssFloat: style.float,
            position: style.position,
            boxSizing: style['box-sizing'],
            writingMode: style['writing-mode'],
            getPropertyValue: (name: string) => style[name],
        };
    }) as never;
});

afterEach(() => {
    frame.remove();
});

function limit(html: string): void {
    doc.body.innerHTML = html;
    new FoliatePictureLimitDataSource().limitPictures(doc);
}

/** What is written on the element of [id], as `name: value` with its priority. */
function listWritten(id: string): string[] {
    const { style } = doc.getElementById(id)!;
    return Array.from(style).map((name) => {
        const priority = style.getPropertyPriority(name);
        return `${name}: ${style.getPropertyValue(name)}${priority && ` !${priority}`}`;
    });
}

/** Lays the whole section out in horizontal text. */
function setHorizontal(...ids: string[]): void {
    for (const id of ['', ...ids]) {
        styles[id] = { ...styles[id], 'writing-mode': 'horizontal-tb' };
    }
}

describe('a picture', () => {
    it.each(['img', 'video', 'svg'])('%s with no maximum of its own may be as high as the page in vertical text', (name) => {
        limit(`<${name} id="picture"></${name}>`);

        expect(listWritten('picture')).toEqual(['max-height: calc(100%) !important']);
    });

    it('may be as wide as the page in horizontal text', () => {
        setHorizontal('picture');

        limit('<img id="picture">');

        expect(listWritten('picture')).toEqual(['max-width: calc(100%) !important']);
    });

    it.each(['1200px', '80%'])('keeps the maximum of %s the book gives it, up to the page', (maximum) => {
        styles.picture = { 'max-height': maximum };

        limit('<img id="picture">');

        expect(listWritten('picture')).toEqual([`max-height: min(100%, ${maximum}) !important`]);
    });

    it('keeps a maximum in vh, which is 0 until the frame is shown', () => {
        styles.picture = { 'max-height': '0px' };
        shownStyles.picture = { 'max-height': '950px' };

        limit('<img id="picture">');

        expect(listWritten('picture')).toEqual(['max-height: min(100%, 950px) !important']);
    });

    it('leaves the frame as hidden as it was', () => {
        limit('<img id="picture">');

        expect(frame.style.display).toBe('none');
    });

    it('takes a minimum of the book no further than the page', () => {
        styles.picture = { 'min-height': '1200px' };

        limit('<img id="picture">');

        expect(listWritten('picture')).toContain('min-height: min(100%, 1200px) !important');
    });

    it('leaves room for its margins, not for its padding: foliate makes it border-box', () => {
        styles.picture = { 'margin-top': '16px', 'margin-bottom': 'auto', 'padding-top': '8px', 'margin-left': '3px' };

        limit('<img id="picture">');

        expect(listWritten('picture')).toEqual(['max-height: calc(100% - 16px) !important']);
    });

    it('inside another drawing is part of it', () => {
        limit('<svg id="outer"><svg id="inner"></svg></svg>');

        expect(listWritten('outer')).toEqual(['max-height: calc(100%) !important']);
        expect(listWritten('inner')).toEqual([]);
    });

    it('in a box that runs the other way is left alone', () => {
        styles.box = { 'writing-mode': 'horizontal-tb' };
        styles.picture = { 'writing-mode': 'horizontal-tb', 'max-height': '400px' };

        limit('<div id="box"><img id="picture"></div>');

        expect(listWritten('picture')).toEqual([]);
    });

    describe.each([
        ['an inline block', { display: 'inline-block' }],
        ['a flex box', { display: 'flex' }],
        ['an inline flex box', { display: 'inline-flex' }],
        ['a grid', { display: 'grid' }],
        ['an inline grid', { display: 'inline-grid' }],
        ['a table cell', { display: 'table-cell' }],
        ['a float', { float: 'left' }],
        ['an absolute box', { position: 'absolute' }],
        ['a fixed box', { position: 'fixed' }],
    ])('in %s, sized by what is in it', (_label, boxStyle) => {
        beforeEach(() => {
            styles.box = boxStyle as unknown as Record<string, string>;
        });

        it('keeps a maximum in px as it is', () => {
            styles.picture = { 'max-height': '400px' };

            limit('<div id="box"><p><img id="picture"></p></div>');

            expect(listWritten('picture')).toEqual([]);
        });

        it.each([['none', 'calc(100%)'], ['50%', 'min(100%, 50%)']])('is still limited with a maximum of %s', (maximum, written) => {
            styles.picture = { 'max-height': maximum };

            limit('<div id="box"><p><img id="picture"></p></div>');

            expect(listWritten('picture')).toEqual([`max-height: ${written} !important`]);
        });
    });
});

describe('a box around a picture', () => {
    it('with a length of its own is held to the page, each one up to the body', () => {
        styles.outer = { height: '1200px' };
        styles.inner = { height: '100%' };

        limit('<div id="outer"><div id="inner"><img></div></div>');

        expect(listWritten('outer')).toEqual(['max-height: calc(100%) !important']);
        expect(listWritten('inner')).toEqual(['max-height: calc(100%) !important']);
        expect(doc.body.getAttribute('style')).toBeNull();
    });

    it('is held to the page along the width in horizontal text', () => {
        setHorizontal('box', 'picture');
        styles.box.width = '1500px';

        limit('<div id="box"><img id="picture"></div>');

        expect(listWritten('box')).toEqual(['max-width: calc(100%) !important']);
    });

    it('with no length of its own is left alone', () => {
        styles.box = { width: '1500px' };

        limit('<div id="box"><img></div>');

        expect(listWritten('box')).toEqual([]);
    });

    it('with only a minimum is held to the page too', () => {
        styles.box = { 'min-height': '1200px' };

        limit('<div id="box"><img></div>');

        expect(listWritten('box').sort()).toEqual([
            'max-height: calc(100%) !important',
            'min-height: min(100%, 1200px) !important',
        ]);
    });

    const EDGES = {
        'margin-top': '1px',
        'margin-bottom': '-2px',
        'padding-top': '3px',
        'padding-bottom': '4px',
        'border-top-width': '5px',
        'border-bottom-width': '6px',
    };

    it.each([
        ['content-box', 'calc(100% - 1px - -2px - 3px - 4px - 5px - 6px)'],
        ['border-box', 'calc(100% - 1px - -2px)'],
    ])('that is %s leaves room for what its edges add', (boxSizing, written) => {
        styles.box = { height: '1200px', 'box-sizing': boxSizing, ...EDGES };
        const setProperty = jest.spyOn(frame.contentWindow!.CSSStyleDeclaration.prototype, 'setProperty');

        limit('<div id="box"><img></div>');

        expect(setProperty).toHaveBeenCalledWith('max-height', written, 'important');
    });

    it('that is a table is left alone', () => {
        styles.box = { height: '1200px', display: 'table' };

        limit('<div id="box"><img></div>');

        expect(listWritten('box')).toEqual([]);
    });

    it('that holds no picture is left alone', () => {
        styles.box = { height: '1200px' };

        limit('<div id="box">text</div><img>');

        expect(listWritten('box')).toEqual([]);
    });
});

describe('a section with nothing to limit', () => {
    it('never shows its frame', () => {
        const setDisplay = jest.spyOn(frame.style, 'display', 'set');

        limit('<p>text</p>');

        expect(setDisplay).not.toHaveBeenCalled();
    });

    it('may be a drawing with no body', () => {
        const drawing = document.implementation.createDocument('http://www.w3.org/2000/svg', 'svg');

        expect(() => new FoliatePictureLimitDataSource().limitPictures(drawing)).not.toThrow();
    });
});
