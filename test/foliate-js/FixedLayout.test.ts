import 'construct-style-sheets-polyfill';

import { FakeResizeObserver } from '../support/FakeResizeObserver';
import { ShadowFrameLoader } from '../support/ShadowFrameLoader';

/**
 * What our foliate fork adds to `FixedLayout` (`foliate-js/fixed-layout.js`),
 * run on the real element: an open shadow root (gotcha #1), an overlayer for
 * each page it loads, listed by `getContents()` with the page's `index`, and
 * a spread that always opens on its first page (both gotcha #43).
 *
 * jsdom loads no frame inside a shadow root, so `ShadowFrameLoader` gives
 * each frame a blank page and its `load`, as a browser does. jsdom lays nothing out either, so the element scales every page by 1;
 * what a scale does to a page is not tested here.
 *
 * Techniques: decision table (book direction x side asked for), state
 * transition (a spread shown, then another), error guessing (the blank side
 * of a spread, a page loaded before anyone asks for an overlayer).
 */
const SVG_NS = 'http://www.w3.org/2000/svg';
const observers: FakeResizeObserver[] = [];

/** The `ResizeObserver` foliate builds with one argument, kept in [observers]. */
class RecordedResizeObserver extends FakeResizeObserver {
    constructor(callback: ResizeObserverCallback) {
        super(callback, observers);
    }
}

/** An overlayer as foliate's `View` hands one over: an SVG and a `redraw`. */
class TestOverlayer {
    readonly element: SVGSVGElement = document.createElementNS(SVG_NS, 'svg');

    readonly redraw = jest.fn();
}

/** A section of a fixed-layout book, its page loaded as a blank document. */
class TestSection {
    constructor(readonly pageSpread?: string) {}

    async load(): Promise<string> {
        return 'about:blank';
    }
}

/** A fixed-layout book of [sections], read in [dir]. */
class TestBook {
    readonly rendition = {};

    constructor(readonly sections: TestSection[], readonly dir: string = 'ltr') {}
}

/** One `create-overlayer` the layout sent: the page it was for and the overlayer given. */
class OverlayerRequest {
    constructor(readonly index: number, readonly overlayer: TestOverlayer) {}
}

/** One `relocate` the layout sent. */
class RelocateRecord {
    constructor(readonly index: number, readonly reason: string | undefined) {}
}

/** The fork's `FixedLayout` as these tests drive it. */
interface FixedLayoutElement extends HTMLElement {
    readonly index: number;
    open(book: TestBook): void;
    goToSpread(index: number, side: string, reason?: string): Promise<void>;
    getContents(): Array<{ doc: Document; index: number; overlayer: TestOverlayer }>;
}

describe('the foliate fork\'s FixedLayout', () => {
    let layout: FixedLayoutElement;
    let requests: OverlayerRequest[];
    let relocations: RelocateRecord[];
    const frames = new ShadowFrameLoader();

    beforeAll(async () => {
        frames.install();
        window.ResizeObserver = RecordedResizeObserver;
        await import('@foliate/fixed-layout.js');
    });

    afterAll(() => {
        frames.uninstall();
    });

    beforeEach(() => {
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        requests = [];
        relocations = [];
        layout = document.createElement('foliate-fxl') as FixedLayoutElement;
        layout.addEventListener('create-overlayer', (event) => {
            const { index, attach } = (event as CustomEvent).detail;
            const overlayer = new TestOverlayer();
            requests.push(new OverlayerRequest(index, overlayer));
            attach(overlayer);
        });
        layout.addEventListener('relocate', (event) => {
            const { index, reason } = (event as CustomEvent).detail;
            relocations.push(new RelocateRecord(index, reason));
        });
        document.body.append(layout);
    });

    afterEach(() => {
        layout.remove();
        jest.restoreAllMocks();
    });

    /** A book of [count] plain pages, paired into spreads. */
    function openPages(count: number, dir: string = 'ltr'): void {
        layout.open(new TestBook(Array.from({ length: count }, () => new TestSection()), dir));
    }

    it('[#1] has an open shadow root', () => {
        expect(layout.shadowRoot).not.toBeNull();
    });

    describe('[#43] overlayers', () => {
        it('lists each page of a spread with its index and the overlayer it was given', async () => {
            openPages(3);

            await layout.goToSpread(1, 'left');

            expect(layout.getContents().map(({ index, overlayer }) => [index, overlayer]))
                .toEqual(requests.map(({ index, overlayer }) => [index, overlayer]));
            expect(requests.map(({ index }) => index)).toEqual([1, 2]);
        });

        it('lists the document each page loaded', async () => {
            openPages(3);

            await layout.goToSpread(1, 'left');

            const shown = Array.from(layout.shadowRoot!.querySelectorAll('iframe'));
            expect(layout.getContents().map(({ doc }) => doc)).toEqual(shown.map((frame) => frame.contentDocument));
        });

        it('leaves out the blank side of a spread', async () => {
            openPages(3);

            await layout.goToSpread(0, 'left');

            expect(layout.getContents().map(({ index }) => index)).toEqual([0]);
        });

        it('gives a page its overlayer before a load listener hears of the page', async () => {
            openPages(3);
            const listedAtLoad: number[][] = [];
            layout.addEventListener('load', () => {
                listedAtLoad.push(layout.getContents().map(({ index }) => index));
            });

            await layout.goToSpread(1, 'left');

            expect(listedAtLoad).toEqual([[1], [1, 2]]);
        });

        it('puts the overlayer\'s SVG in the page\'s box, which it positions', async () => {
            openPages(3);

            await layout.goToSpread(0, 'left');

            const [{ overlayer }] = requests;
            const page = overlayer.element.parentElement!;
            expect(page.querySelector('iframe')).not.toBeNull();
            expect(page.style.position).toBe('relative');
        });

        it('gives the overlayer a viewBox of the page\'s own size and draws it again once laid out', async () => {
            openPages(3);

            await layout.goToSpread(0, 'left');

            const [{ overlayer }] = requests;
            // A blank page has no viewport, so foliate falls back to 1000 x 2000.
            expect(overlayer.element.getAttribute('viewBox')).toBe('0 0 1000 2000');
            expect(overlayer.redraw.mock.calls.length).toBeGreaterThanOrEqual(2);
        });

        it('drops the pages of a spread no longer shown', async () => {
            openPages(5);
            await layout.goToSpread(1, 'left');

            await layout.goToSpread(2, 'left');

            expect(layout.getContents().map(({ index }) => index)).toEqual([3, 4]);
        });
    });

    describe('[#43] the side a spread opens on', () => {
        it.each([
            ['a left-to-right book reached from the back', 'ltr', 'right', 1],
            ['a left-to-right book reached from the front', 'ltr', 'left', 1],
            ['a right-to-left book reached from the back', 'rtl', 'left', 1],
            ['a right-to-left book reached from the front', 'rtl', 'right', 1],
        ])('%s opens on its first page', async (_name, dir, asked, firstIndex) => {
            openPages(3, dir);

            await layout.goToSpread(1, asked, 'page');

            expect(layout.index).toBe(firstIndex);
            expect(relocations).toEqual([new RelocateRecord(firstIndex, 'page')]);
        });

        it.each([
            ['left-to-right', 'ltr'],
            ['right-to-left', 'rtl'],
        ])('a centred page of a %s book stays in view', async (_name, dir) => {
            layout.open(new TestBook([new TestSection(), new TestSection('center')], dir));

            await layout.goToSpread(1, 'center');

            expect(layout.index).toBe(1);
            const frame = layout.shadowRoot!.querySelector('iframe')!;
            expect(frame.style.display).toBe('block');
        });

        it('the spread already shown goes back to its first page', async () => {
            openPages(3);
            await layout.goToSpread(1, 'left');

            await layout.goToSpread(1, 'right');

            expect(layout.index).toBe(1);
        });

        it('a spread whose first side is blank opens on the page it has', async () => {
            openPages(3);

            await layout.goToSpread(0, 'right');

            expect(layout.index).toBe(0);
        });
    });
});
