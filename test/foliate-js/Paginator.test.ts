import { Paginator } from '@foliate/paginator.js';
import { FoliatePictureLimitDataSource } from '@src/core/foliate/data/data_sources/FoliatePictureLimitDataSource';
import { FoliateTrailingBlankPageDataSource } from '@src/core/foliate/data/data_sources/FoliateTrailingBlankPageDataSource';
import { FakeFontFaceSet } from '../support/FakeFontFaceSet';
import { FakeResizeObserver } from '../support/FakeResizeObserver';
import { ShadowFrameLoader } from '../support/ShadowFrameLoader';

/**
 * What our foliate fork changes in `Paginator` (`foliate-js/paginator.js`),
 * run on the real element: an open shadow root (gotcha #1), a re-layout asked
 * for while a section is still loading that waits for the section instead of
 * throwing (gotcha #16, and the replay gotcha #23 needs), `no-swipe`, which
 * turns the paginator's own swipe off wherever the finger lands (gotcha #45),
 * `no-selection-turn`, which keeps the page still under a selection dragged past
 * its end or start (gotcha #46), and the two callbacks `setStyles()` schedules, which do nothing once the view is gone
 * (gotcha #25). Also that foliate's own moves go by the page count and the
 * anchors we wrap from our side (gotcha #51), and that its layouts limit the
 * pictures (gotcha #53).
 *
 * jsdom lays nothing out and loads no frame in a shadow root: `ShadowFrameLoader`
 * gives each frame a blank page, `Range` measures as an empty box, and the
 * test runs animation frames itself.
 *
 * Techniques: state transition (loading, loaded, destroyed), error guessing
 * (a re-layout in the loading window, a callback after `destroy()`).
 */
const observers: FakeResizeObserver[] = [];

/** The `ResizeObserver` foliate builds with one argument, kept in [observers]. */
class RecordedResizeObserver extends FakeResizeObserver {
    constructor(callback: ResizeObserverCallback) {
        super(callback, observers);
    }
}

/** A `matchMedia` answer that never matches and never changes. */
class StillMediaQueryList {
    readonly matches = false;

    addEventListener(): void {}

    removeEventListener(): void {}
}

/** A section of a book, its page loaded as a blank document. */
class TestSection {
    readonly linear = 'yes';

    async load(): Promise<string> {
        return 'about:blank';
    }

    unload(): void {}
}

/** A book of [count] sections. */
class TestBook {
    readonly dir = 'ltr';

    readonly sections: TestSection[];

    constructor(count: number) {
        this.sections = Array.from({ length: count }, () => new TestSection());
    }
}

/** The fork's `Paginator` as these tests drive it. */
interface PaginatorElement extends HTMLElement {
    open(book: TestBook): void;
    goTo(target: { index: number; anchor?: (doc: Document) => unknown }): Promise<void>;
    readonly page: number;
    render(): void;
    setStyles(styles: string): void;
    getContents(): Array<{ doc: Document; index: number }>;
    scrollBy(dx: number, dy: number): void;
    snap(vx: number, vy: number): void;
    scrollToAnchor(anchor: number): Promise<void>;
    next(): Promise<void>;
    prev(): Promise<void>;
    destroy(): void;
}

/** A promise and the function that fulfils it. */
class Deferred {
    readonly promise: Promise<void>;
    resolve: () => void = () => undefined;

    constructor() {
        this.promise = new Promise((resolve) => {
            this.resolve = resolve;
        });
    }
}

describe('the foliate fork\'s Paginator', () => {
    const frames = new ShadowFrameLoader();
    let paginator: PaginatorElement;
    let layouts: number;
    let frameQueue: FrameRequestCallback[];

    /** Runs the animation frames asked for so far. */
    function runFrames(): void {
        for (const callback of frameQueue.splice(0)) {
            callback(0);
        }
    }

    beforeAll(async () => {
        frames.install();
        window.ResizeObserver = RecordedResizeObserver;
        window.matchMedia = () => new StillMediaQueryList() as unknown as MediaQueryList;
        // `expand()` measures the section's text once per layout: the tests count layouts by it.
        Range.prototype.getBoundingClientRect = () => {
            layouts += 1;
            return new DOMRect();
        };
        Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
        await import('@foliate/paginator.js');
    });

    afterAll(() => {
        frames.uninstall();
    });

    beforeEach(() => {
        frames.hold = false;
        frames.setFontsReady(Promise.resolve());
        frameQueue = [];
        jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
            frameQueue.push(callback);
            return frameQueue.length;
        });
        layouts = 0;
        paginator = document.createElement('foliate-paginator') as PaginatorElement;
        document.body.append(paginator);
        paginator.open(new TestBook(2));
    });

    afterEach(() => {
        paginator.remove();
        jest.restoreAllMocks();
    });

    it('[#1] has an open shadow root', () => {
        expect(paginator.shadowRoot).not.toBeNull();
    });

    describe('[#16] a re-layout while the section is loading', () => {
        /**
         * Starts opening section 0 and stops while its frame has no page yet;
         * the opening is returned in an array, which an `async` function does
         * not wait for.
         */
        async function startLoading(): Promise<[Promise<void>]> {
            frames.hold = true;
            const opened = paginator.goTo({ index: 0 });
            // Let the section's `load()` resolve and the frame be given its `src`.
            await new Promise((resolve) => setTimeout(resolve, 0));
            return [opened];
        }

        it('does not throw', async () => {
            const [opened] = await startLoading();

            expect(() => paginator.render()).not.toThrow();

            frames.release();
            await opened;
        });

        it('is done once the section has loaded', async () => {
            await paginator.goTo({ index: 1 });
            const layoutsWithoutRelayout = layouts;
            layouts = 0;

            const [opened] = await startLoading();
            paginator.render();
            frames.release();
            await opened;

            expect(layouts).toBe(layoutsWithoutRelayout + 1);
        });

        it('is done once only, however many were asked for', async () => {
            await paginator.goTo({ index: 1 });
            const layoutsWithoutRelayout = layouts;
            layouts = 0;

            const [opened] = await startLoading();
            paginator.render();
            paginator.render();
            frames.release();
            await opened;

            expect(layouts).toBe(layoutsWithoutRelayout + 1);
        });

        it('is not done again after a section that loaded with none asked for', async () => {
            await paginator.goTo({ index: 1 });
            const layoutsOfOneOpen = layouts;
            layouts = 0;

            await paginator.goTo({ index: 0 });

            expect(layouts).toBe(layoutsOfOneOpen);
        });
    });

    describe('[#45] a swipe', () => {
        const visualViewport = Object.getOwnPropertyDescriptor(window, 'visualViewport');

        beforeEach(() => {
            Object.defineProperty(window, 'visualViewport', { configurable: true, value: { scale: 1 } });
        });

        afterEach(() => {
            if (visualViewport === undefined) {
                delete (window as Partial<Window>).visualViewport;
            } else {
                Object.defineProperty(window, 'visualViewport', visualViewport);
            }
        });

        /** Dispatches one touch event of a single finger at [x] on [target]. */
        function sendTouch(target: EventTarget, type: string, x: number): void {
            const touch = { screenX: x, screenY: 0 };
            target.dispatchEvent(Object.assign(new Event(type), { touches: [touch], changedTouches: [touch] }));
        }

        /** Swipes on [target]; answers how often the page scrolled with the finger and snapped on the lift. */
        function swipe(target: EventTarget): [number, number] {
            const scrollBy = jest.spyOn(paginator, 'scrollBy').mockImplementation(() => undefined);
            const snap = jest.spyOn(paginator, 'snap').mockImplementation(() => undefined);
            scrollBy.mockClear();
            snap.mockClear();
            sendTouch(target, 'touchstart', 200);
            sendTouch(target, 'touchmove', 100);
            sendTouch(target, 'touchend', 100);
            runFrames();
            return [scrollBy.mock.calls.length, snap.mock.calls.length];
        }

        it.each(['the text', 'the margins'])('on %s turns the page, unless `no-swipe` is set', async (place) => {
            await paginator.goTo({ index: 0 });
            runFrames();
            const target = place === 'the text' ? paginator.getContents()[0].doc : paginator;

            expect(swipe(target)).toEqual([1, 1]);

            paginator.toggleAttribute('no-swipe', true);
            expect(swipe(target)).toEqual([0, 0]);

            paginator.toggleAttribute('no-swipe', false);
            expect(swipe(target)).toEqual([1, 1]);
        });
    });

    describe('[#46] a selection dragged past the page', () => {
        const turnDelay = 700;
        const pageSize = 100;

        afterEach(() => {
            jest.useRealTimers();
        });

        /**
         * Drags a selection from the paragraph on the page to [to]; answers how often the page turned back and on.
         */
        function dragSelection(to: 'the previous page' | 'the next page' | 'the same page'): [number, number] {
            const prev = jest.spyOn(paginator, 'prev').mockResolvedValue(undefined);
            const next = jest.spyOn(paginator, 'next').mockResolvedValue(undefined);
            const [{ doc }] = paginator.getContents();
            const [before, shown, after] = Array.from(doc.querySelectorAll('p'), (p) => p.firstChild as Text);
            const [end, offset] = {
                'the previous page': [before, 0] as const,
                'the next page': [after, 3] as const,
                'the same page': [shown, 3] as const,
            }[to];
            jest.useFakeTimers();
            doc.dispatchEvent(new Event('pointerdown'));
            doc.getSelection()?.setBaseAndExtent(shown, 1, end, offset);
            doc.dispatchEvent(new Event('selectionchange'));
            jest.advanceTimersByTime(turnDelay);
            return [prev.mock.calls.length, next.mock.calls.length];
        }

        beforeEach(async () => {
            await paginator.goTo({ index: 0 });
            const [{ doc }] = paginator.getContents();
            // The page shows the second paragraph and the rule after it.
            doc.body.innerHTML = '<p>before</p><p>shown</p><hr><p>after</p>';
            const lefts = [-pageSize, 0, 0, 2 * pageSize];
            Array.from(doc.body.children).forEach((element, i) => {
                element.getBoundingClientRect = () => new DOMRect(lefts[i], 0, pageSize / 2, 0);
            });
            // The frame has a `Range` of its own, which jsdom gives no geometry either.
            const frameRange = Object.getPrototypeOf(doc.createRange()) as Range;
            frameRange.getBoundingClientRect = () => new DOMRect();
            frameRange.getClientRects = () => [] as unknown as DOMRectList;
            Object.defineProperty(paginator, 'size', { value: pageSize });
            Object.defineProperty(paginator, 'viewSize', { value: 5 * pageSize });
            await paginator.scrollToAnchor(0);
        });

        it.each([
            ['the next page', false, [0, 1]],
            ['the previous page', false, [1, 0]],
            ['the same page', false, [0, 0]],
            ['the next page', true, [0, 0]],
            ['the previous page', true, [0, 0]],
        ] as const)('to %s, `no-selection-turn` %s, turns back and on %j times', (to, isOff, turns) => {
            paginator.toggleAttribute('no-selection-turn', isOff);

            expect(dragSelection(to)).toEqual(turns);
        });
    });

    describe('a page turn', () => {
        const pageSize = 100;

        beforeEach(async () => {
            await paginator.goTo({ index: 0 });
            Object.defineProperty(paginator, 'size', { value: pageSize });
            Object.defineProperty(paginator, 'viewSize', { value: 7 * pageSize });
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        it.each(['next', 'prev'] as const)('%s() is over once the page is there, on no timer', async (turn) => {
            await paginator.scrollToAnchor(0.5);
            const relocated = jest.fn();
            paginator.addEventListener('relocate', relocated);
            jest.useFakeTimers();

            // On a timer, the first turn would never end.
            await paginator[turn]();
            await paginator[turn]();

            expect(relocated).toHaveBeenCalledTimes(2);
        });
    });

    describe('[#51] a section that ends in a blank page', () => {
        const pageSize = 100;
        let nativePages: PropertyDescriptor;
        let nativeScrollToAnchor: typeof Paginator.prototype.scrollToAnchor;

        /** Gives [element] one box from [start] to [end] px along the pages. */
        function place(element: Element, start: number, end: number): void {
            element.getClientRects = () => [new DOMRect(start, 0, end - start, end - start)] as unknown as DOMRectList;
        }

        beforeEach(async () => {
            const { prototype } = Paginator;
            nativePages = Object.getOwnPropertyDescriptor(prototype, 'pages')!;
            nativeScrollToAnchor = prototype.scrollToAnchor;
            new FoliateTrailingBlankPageDataSource().install();
            await paginator.goTo({ index: 0 });
            const [{ doc }] = paginator.getContents();
            doc.body.innerHTML = '<div><img></div><a></a>';
            // The picture's box reaches onto page 2, where only an empty anchor stands.
            place(doc.querySelector('div')!, 0, 150);
            place(doc.querySelector('img')!, 0, 90);
            place(doc.querySelector('a')!, 110, 110);
            jest.spyOn(doc.defaultView!, 'getComputedStyle').mockReturnValue({
                content: 'none',
                backgroundImage: 'none',
                backgroundColor: 'rgba(0, 0, 0, 0)',
                boxShadow: 'none',
                outlineStyle: 'none',
            } as CSSStyleDeclaration);
            Object.defineProperty(paginator, 'size', { value: pageSize });
            Object.defineProperty(paginator, 'viewSize', { value: 4 * pageSize });
        });

        afterEach(() => {
            Object.defineProperty(Paginator.prototype, 'pages', nativePages);
            Paginator.prototype.scrollToAnchor = nativeScrollToAnchor;
        });

        it.each<[string, (doc: Document) => unknown]>([
            ['its end', () => 1],
            ['an anchor on the blank page', (doc) => doc.querySelector('a')],
        ])('is gone to on the page before it, for %s', async (_label, anchor) => {
            await paginator.goTo({ index: 0, anchor });

            expect(paginator.page).toBe(1);
        });

        it('is turned past to the next section', async () => {
            await paginator.goTo({ index: 0, anchor: () => 0 });

            await paginator.next();

            expect(paginator.getContents()[0].index).toBe(1);
        });
    });

    describe('[#53] a picture longer than the page', () => {
        const nativeRender = Paginator.prototype.render;

        afterEach(() => {
            Paginator.prototype.render = nativeRender;
        });

        it('is limited after each layout foliate does, and free during it', async () => {
            new FoliatePictureLimitDataSource().install();
            await paginator.goTo({ index: 0 });
            const [{ doc }] = paginator.getContents();
            doc.body.innerHTML = '<img>';
            const picture = doc.querySelector('img')!;
            picture.getClientRects = () => [new DOMRect(0, 0, 500, 500)] as unknown as DOMRectList;
            Object.defineProperty(paginator, 'size', { value: 300 });
            // jsdom measures no page, so foliate works out no count.
            Object.defineProperty(paginator, 'columnCount', { get: () => 1, set: () => undefined });
            const minWidthsInLayout: string[] = [];
            const measureText = Range.prototype.getBoundingClientRect;
            jest.spyOn(Range.prototype, 'getBoundingClientRect').mockImplementation(function (this: Range) {
                minWidthsInLayout.push(picture.style.minWidth);
                return measureText.call(this);
            });

            paginator.render();
            paginator.render();

            expect(picture.style.maxWidth).toBe('300px');
            expect(minWidthsInLayout).toEqual(['', '']);
        });
    });

    describe('[#25] setStyles callbacks after the view is gone', () => {
        it('the background repaint does nothing', async () => {
            await paginator.goTo({ index: 0 });
            paginator.setStyles('p { color: red }');

            paginator.destroy();

            expect(() => runFrames()).not.toThrow();
        });

        it('the background repaint still runs while the view is live', async () => {
            await paginator.goTo({ index: 0 });
            runFrames();
            paginator.setStyles('p { color: red }');

            expect(frameQueue).toHaveLength(1);
            expect(() => runFrames()).not.toThrow();
        });

        it('the re-expand once fonts are ready does nothing', async () => {
            await paginator.goTo({ index: 0 });
            // Only the fonts `setStyles()` waits for are held: the ones the
            // section waited for at load were ready then.
            const fontsReady = new Deferred();
            const [{ doc }] = paginator.getContents();
            Object.defineProperty(doc, 'fonts', { configurable: true, value: new FakeFontFaceSet(fontsReady.promise) });
            paginator.setStyles('p { color: red }');
            paginator.destroy();
            const errors: unknown[] = [];
            const onRejection = (reason: unknown): void => {
                errors.push(reason);
            };
            process.on('unhandledRejection', onRejection);

            fontsReady.resolve();
            await new Promise((resolve) => setTimeout(resolve, 0));
            process.off('unhandledRejection', onRejection);

            expect(errors).toEqual([]);
        });
    });
});
