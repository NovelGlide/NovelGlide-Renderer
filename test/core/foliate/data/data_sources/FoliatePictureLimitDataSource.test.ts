import { Paginator } from '@foliate/paginator.js';
import { FoliatePictureLimitDataSource } from '@src/core/foliate/data/data_sources/FoliatePictureLimitDataSource';
import { FakeLaidOutSize, FakeResizeObserver } from '../../../../support/FakeResizeObserver';

/**
 * The limits that keep a picture from being cut by the edge of the page
 * (gotcha #53).
 *
 * jsdom lays nothing out, so each test says where its elements stand along the
 * side pages follow one another, and a maximum written on one shortens its
 * box. A page is 1000 px here, 800 px of it between the gaps.
 *
 * Techniques: decision table (which box is too long → what is written),
 * boundary values (a box as long as the page), state transition (a page that
 * shrinks and grows again).
 */
interface TestBox {
    start: number;
    length: number;
    /** Whether the box stands in the middle of the page, however long it is. */
    isCentered?: boolean;
    style?: Record<string, string>;
}

const PAGE = 1000;
const GAP = 200;
/** Where the section itself stands in the frame, on both sides. */
const ROOT_START = -70;

const observers: FakeResizeObserver[] = [];
const nativeRender = Paginator.prototype.render;
const nativeResizeObserver = window.ResizeObserver;

let frame: HTMLIFrameElement;
let doc: Document;
let boxes: Record<string, TestBox>;
let dataSource: FoliatePictureLimitDataSource;
let paginator: Paginator;
let layOutNatively: jest.Mock<void, []>;

function buildPaginator(sideProp: string): Paginator {
    const target = new EventTarget();
    return Object.create(Paginator.prototype, {
        sideProp: { value: sideProp },
        size: { value: PAGE, writable: true },
        columnCount: { value: 1, writable: true },
        scrolled: { value: false, writable: true },
        getContents: { value: () => [{ index: 0, doc }], writable: true },
        // An element made without its constructor takes no listener itself.
        addEventListener: { value: target.addEventListener.bind(target) },
        removeEventListener: { value: target.removeEventListener.bind(target) },
        dispatchEvent: { value: target.dispatchEvent.bind(target) },
    }) as Paginator;
}

/** The rect of [element] along [sideProp], shortened by the maximum written on it. */
function measure(element: HTMLElement): DOMRect {
    const isVertical = paginator.sideProp === 'height';
    const box = boxes[element.id || element.localName];
    if (!box) {
        return new DOMRect();
    }
    const limit = element.style.getPropertyValue(`max-${paginator.sideProp}`);
    const length = Math.min(box.length, limit.endsWith('px') ? parseFloat(limit) : Infinity);
    // A box shrinks towards the side its line starts on.
    const shrinkage = box.length - length;
    const shift = box.style?.direction === 'rtl' ? shrinkage : box.isCentered ? shrinkage / 2 : 0;
    const start = box.start + shift + ROOT_START;
    return isVertical
        ? new DOMRect(0, start, 50, length)
        : new DOMRect(start, 0, length, 50);
}

beforeEach(() => {
    window.ResizeObserver = class extends FakeResizeObserver {
        constructor(callback: ResizeObserverCallback) {
            super(callback, observers);
        }
    };
    observers.length = 0;
    frame = document.createElement('iframe');
    document.body.append(frame);
    doc = frame.contentDocument!;
    boxes = {};
    const frameWindow = frame.contentWindow! as Window & typeof globalThis;
    frameWindow.getComputedStyle = (element) => {
        const box = boxes[element.id || element.localName];
        return {
            columnGap: element === doc.documentElement ? `${GAP}px` : 'normal',
            boxSizing: 'content-box',
            cssFloat: 'none',
            direction: 'ltr',
            getPropertyValue: (name: string) => box?.style?.[name] ?? '',
            ...box?.style,
        } as never;
    };
    frameWindow.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
        return this === doc.documentElement
            ? new DOMRect(ROOT_START, ROOT_START, 3 * PAGE, 3 * PAGE)
            : measure(this as HTMLElement);
    };
    frameWindow.Element.prototype.getClientRects = function getClientRects() {
        // Boxes with no area say nothing of where the element is.
        return [new DOMRect(0, 0, 5, 0), new DOMRect(0, 0, 0, 5), this.getBoundingClientRect()] as unknown as DOMRectList;
    };
    layOutNatively = jest.fn();
    Paginator.prototype.render = layOutNatively;
    dataSource = new FoliatePictureLimitDataSource();
    dataSource.install();
    paginator = buildPaginator('width');
});

afterEach(() => {
    frame.remove();
    Paginator.prototype.render = nativeRender;
    window.ResizeObserver = nativeResizeObserver;
});

function show(html: string, newBoxes: Record<string, TestBox>): void {
    doc.body.innerHTML = html;
    boxes = newBoxes;
}

function readStyle(id: string, name: string): string {
    return doc.getElementById(id)!.style.getPropertyValue(name);
}

describe('FoliatePictureLimitDataSource', () => {
    it.each(['width', 'height'])('shortens a picture longer than the page along its %s', (side) => {
        paginator = buildPaginator(side);
        show('<img id="p">', { p: { start: 100, length: 1500 } });

        dataSource.limitPictures(paginator);

        expect(readStyle('p', `max-${side}`)).toBe('800px');
        expect(readStyle('p', `min-${side}`)).toBe('0px');
        expect(doc.getElementById('p')!.style.getPropertyPriority(`max-${side}`)).toBe('important');
    });

    it.each(['width', 'height'])('leaves a short picture on the second page as it is along its %s', (side) => {
        paginator = buildPaginator(side);
        show('<img id="p">', { p: { start: 1100, length: 200 } });

        dataSource.limitPictures(paginator);

        expect(doc.getElementById('p')!.style.cssText).toBe('');
    });

    it('leaves a picture that fits a page of a right-to-left section', () => {
        show('<img id="p">', {
            body: { start: 2100, length: 800, style: { direction: 'rtl' } },
            p: { start: 2100, length: 800, style: { direction: 'rtl' } },
        });

        dataSource.limitPictures(paginator);

        expect(doc.getElementById('p')!.style.cssText).toBe('');
    });

    it.each([
        ['as long as the page', { start: 100, length: 800 }],
        ['on the second page', { start: 1100, length: 800 }],
        ['short', { start: 300, length: 200 }],
        ['off by rounding alone', { start: 999.5, length: 1000 }],
    ])('leaves a picture that is %s as it is', (_name, box) => {
        show('<div id="box"><img id="p"></div>', { box: { start: 100, length: 1500 }, p: box });

        dataSource.limitPictures(paginator);

        expect(doc.body.innerHTML).toBe('<div id="box"><img id="p"></div>');
    });

    it('shortens the box around a cut picture too, and only what is too long', () => {
        show('<div id="wide"><div id="fit"><img id="p"></div></div>', {
            wide: { start: 100, length: 1500 },
            fit: { start: 100, length: 800 },
            p: { start: 100, length: 1500 },
        });

        dataSource.limitPictures(paginator);

        expect(readStyle('wide', 'max-width')).toBe('800px');
        expect(readStyle('fit', 'max-width')).toBe('');
        expect(readStyle('p', 'max-width')).toBe('800px');
    });

    it.each(['width', 'height'])('shortens a picture that starts further in along its %s to what is left of the page', (side) => {
        paginator = buildPaginator(side);
        show('<img id="p">', { p: { start: 1300, length: 800 } });

        dataSource.limitPictures(paginator);

        expect(readStyle('p', `max-${side}`)).toBe('600px');
    });

    it('leaves one alone that starts where its page has no room left', () => {
        show('<img id="p">', { p: { start: 900, length: 500 } });

        dataSource.limitPictures(paginator);

        expect(readStyle('p', 'max-width')).toBe('');
    });

    it('gives a centered picture the whole page, since it moves as it shrinks', () => {
        show('<img id="p">', { p: { start: -250, length: 1500, isCentered: true } });

        dataSource.limitPictures(paginator);

        expect(readStyle('p', 'max-width')).toBe('800px');
    });

    it('leaves a picture with no box, and shortens the one beside it', () => {
        show('<img id="hidden"><span id="boxless"><img id="p"></span>', { p: { start: 100, length: 1500 } });

        dataSource.limitPictures(paginator);

        expect(readStyle('hidden', 'max-width')).toBe('');
        expect(readStyle('boxless', 'max-width')).toBe('');
        expect(readStyle('p', 'max-width')).toBe('800px');
    });

    it.each([
        ['width', 'left', 'right'],
        ['height', 'top', 'bottom'],
    ])('counts the paddings and borders of a content box along its %s', (side, startEdge, endEdge) => {
        paginator = buildPaginator(side);
        show('<img id="p">', {
            p: {
                start: 100,
                length: 1500,
                style: {
                    [`padding-${startEdge}`]: '20px',
                    [`border-${endEdge}-width`]: '5px',
                },
            },
        });

        dataSource.limitPictures(paginator);

        expect(readStyle('p', `max-${side}`)).toBe('775px');
    });

    it('does not count them for a border box', () => {
        show('<img id="p">', {
            p: { start: 100, length: 1500, style: { boxSizing: 'border-box', 'padding-left': '20px' } },
        });

        dataSource.limitPictures(paginator);

        expect(readStyle('p', 'max-width')).toBe('800px');
    });

    it('keeps the end of a picture that floats to the right', () => {
        show('<img id="p">', { p: { start: 700, length: 700, style: { cssFloat: 'right' } } });

        dataSource.limitPictures(paginator);

        // Its end is at 1400, 300 px past the start of the second page's text.
        expect(readStyle('p', 'max-width')).toBe('300px');
    });

    it('counts the pages from the right in a right-to-left section', () => {
        show('<img id="p">', {
            body: { start: 2100, length: 800, style: { direction: 'rtl' } },
            p: { start: 1600, length: 1100, style: { direction: 'rtl' } },
        });

        dataSource.limitPictures(paginator);

        // It starts 300 px from the section's right edge, so 600 px are left.
        expect(readStyle('p', 'max-width')).toBe('600px');
    });

    it('shortens one with margins of 0', () => {
        show('<img id="p">', {
            p: { start: 100, length: 1200, style: { 'margin-left': '0px', 'margin-right': '0px' } },
        });

        dataSource.limitPictures(paginator);

        expect(readStyle('p', 'max-width')).toBe('800px');
    });

    it.each([
        ['width', 'left'],
        ['width', 'right'],
        ['height', 'top'],
    ])('leaves what the book moves out along its %s with a negative margin at the %s', (side, edge) => {
        paginator = buildPaginator(side);
        show('<div id="box"><img id="p"></div>', {
            box: { start: -50, length: 1200, style: { [`margin-${edge}`]: '-150px' } },
            p: { start: -50, length: 1200 },
        });

        dataSource.limitPictures(paginator);

        expect(doc.body.innerHTML).toBe('<div id="box"><img id="p"></div>');
    });

    it('leaves the pictures inside an svg to the svg', () => {
        show('<svg id="s"><svg id="inner"></svg></svg>', {
            s: { start: 100, length: 1500 },
            inner: { start: 100, length: 1500 },
        });

        dataSource.limitPictures(paginator);

        expect(readStyle('s', 'max-width')).toBe('800px');
        expect(readStyle('inner', 'max-width')).toBe('');
    });

    it('gives half the page in a spread', () => {
        paginator.columnCount = 2;
        show('<img id="p">', { p: { start: 100, length: 800 } });

        dataSource.limitPictures(paginator);

        expect(readStyle('p', 'max-width')).toBe('300px');
    });

    it('does nothing while scrolling, or before the section has a body', () => {
        show('<img id="p">', { p: { start: 100, length: 1500 } });
        Object.assign(paginator, { scrolled: true });
        dataSource.limitPictures(paginator);
        expect(readStyle('p', 'max-width')).toBe('');

        Object.assign(paginator, { scrolled: false, getContents: () => [] });
        expect(() => dataSource.limitPictures(paginator)).not.toThrow();
        expect(() => paginator.render()).not.toThrow();
        expect(() => dataSource.watchPictures(paginator)).not.toThrow();

        Object.assign(paginator, { getContents: () => [{ index: 0, doc: undefined }] });
        expect(() => dataSource.watchPictures(paginator)).not.toThrow();

        Object.assign(paginator, { getContents: () => [{ index: 0, doc: { body: null } }] });
        expect(() => dataSource.watchPictures(paginator)).not.toThrow();
    });

    describe('at a new layout', () => {
        it('shows foliate what the book wrote, then its own limits', () => {
            show('<img id="p" style="max-width: 90%; min-width: 10px !important">', {
                p: { start: 100, length: 1500 },
            });
            dataSource.limitPictures(paginator);
            const stylesInLayout: string[] = [];
            layOutNatively.mockImplementation(() => {
                stylesInLayout.push(doc.getElementById('p')!.style.cssText);
                (paginator as { size: number }).size = 700;
            });

            paginator.render();

            expect(stylesInLayout).toEqual([
                'max-width: 90%; min-width: 10px !important;',
                'max-width: 500px !important; min-width: 0px !important;',
            ]);
            expect(readStyle('p', 'max-width')).toBe('500px');
        });

        it('gives back what the book wrote where it limited twice', () => {
            show('<img id="p" style="max-width: 90%">', { p: { start: 1300, length: 1500 } });
            dataSource.limitPictures(paginator);
            expect(readStyle('p', 'max-width')).toBe('600px');
            layOutNatively.mockImplementation(() => {
                (paginator as { size: number }).size = 9000;
            });

            paginator.render();
            paginator.render();

            expect(doc.getElementById('p')!.style.cssText).toBe('max-width: 90%;');
            // Twice to take the limits off, and once with none left.
            expect(layOutNatively).toHaveBeenCalledTimes(3);
        });

        it('limits the body again, whose maximum foliate takes off', () => {
            show('<img id="p">', {
                body: { start: 100, length: 1500 },
                p: { start: 100, length: 1500 },
            });
            layOutNatively.mockImplementation(() => {
                doc.body.style.setProperty('max-width', 'none', 'important');
            });

            paginator.render();

            expect(doc.body.style.maxWidth).toBe('800px');
        });

        it('lays out once when no picture is cut', () => {
            show('<img id="p">', { p: { start: 100, length: 700 } });

            paginator.render();

            expect(layOutNatively).toHaveBeenCalledTimes(1);
        });

        it('tells no place found without the limits', () => {
            show('<img id="p">', { p: { start: 100, length: 1500 } });
            dataSource.limitPictures(paginator);
            const limitsWhenTold: string[] = [];
            paginator.addEventListener('relocate', () => {
                limitsWhenTold.push(readStyle('p', 'max-width'));
            });
            layOutNatively.mockImplementation(() => {
                paginator.dispatchEvent(new Event('relocate'));
            });

            paginator.render();

            expect(limitsWhenTold).toEqual(['800px']);
        });

        it('tells the place in a section that had no limits', () => {
            show('<img id="p">', { p: { start: 100, length: 700 } });
            const onRelocate = jest.fn();
            paginator.addEventListener('relocate', onRelocate);
            layOutNatively.mockImplementation(() => {
                paginator.dispatchEvent(new Event('relocate'));
            });

            paginator.render();

            expect(onRelocate).toHaveBeenCalledTimes(1);
        });

        it('takes the limit off a picture that now fits', () => {
            show('<img id="p">', { p: { start: 100, length: 1500 } });
            dataSource.limitPictures(paginator);
            layOutNatively.mockImplementation(() => {
                (paginator as { size: number }).size = 2000;
            });

            paginator.render();

            expect(doc.getElementById('p')!.style.cssText).toBe('');
        });
    });

    it('wraps render once, however often it is installed', () => {
        const wrapped = Paginator.prototype.render;

        dataSource.install();

        expect(Paginator.prototype.render).toBe(wrapped);
    });

    it('measures a picture afresh when asked twice', () => {
        show('<img id="p">', { p: { start: 100, length: 1500 } });
        dataSource.limitPictures(paginator);
        boxes.p.length = 700;

        dataSource.limitPictures(paginator);

        expect(readStyle('p', 'max-width')).toBe('');
    });

    describe('watchPictures', () => {
        it('limits at once', () => {
            show('<img id="p">', { p: { start: 100, length: 1500 } });

            dataSource.watchPictures(paginator);

            expect(readStyle('p', 'max-width')).toBe('800px');
        });

        it('limits when the text changes size', () => {
            show('<img id="p">', { p: { start: 100, length: 700 } });
            dataSource.watchPictures(paginator);
            expect(readStyle('p', 'max-width')).toBe('');

            boxes.p.length = 1200;
            observers[0].reportSizeIn(doc, new FakeLaidOutSize(1, 1));

            expect(readStyle('p', 'max-width')).toBe('800px');
        });

        it('lets go of a section that is gone', () => {
            show('<img id="p">', { p: { start: 100, length: 700 } });
            dataSource.watchPictures(paginator);

            doc.defaultView!.dispatchEvent(new Event('pagehide'));

            expect(observers[0].disconnectCount).toBe(1);
        });

        it('watches no section without pictures', () => {
            show('<p>text</p>', {});

            dataSource.watchPictures(paginator);

            expect(observers).toHaveLength(0);
        });
    });
});
