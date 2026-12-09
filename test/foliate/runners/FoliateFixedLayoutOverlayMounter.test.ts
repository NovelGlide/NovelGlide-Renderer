import { FoliateFixedLayoutOverlayMounter } from '@src/foliate/runners/FoliateFixedLayoutOverlayMounter';

/**
 * `FoliateFixedLayoutOverlayMounter`: the overlayer foliate's `FixedLayout`
 * lacks. The renderer is a stand-in element holding a page (a `div` with an
 * `iframe`) for each section, and what foliate's `View` does with a
 * `create-overlayer` event (creates an overlayer and hands it to `attach`) is
 * played by the test.
 *
 * Techniques: equivalence partitioning (a page with its frame, a frame with
 * no parent, a document with no frame), state transition (loaded, laid out,
 * laid out again), error guessing (watched twice, a renderer with no shadow
 * root, a frame not yet sized).
 */

/** The `Overlayer` `View` creates: an SVG, and a `redraw` to count. */
class FakeOverlayer {
    readonly element = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

    readonly redraw = jest.fn();
}

/** The `FixedLayout` stand-in: an element whose `shadowRoot` holds its pages. */
class FakeFixedLayout extends HTMLElement {}

customElements.define('fake-mounted-fixed-layout', FakeFixedLayout);

/**
 * A `FakeFixedLayout` in the document, with a `shadowRoot` the test can read
 * its pages from. jsdom loads no iframe inside a shadow tree (its
 * `contentDocument` stays `null`), so the root is a plain element in the
 * renderer's own light DOM: the mounter only asks it for its `iframe`s.
 */
function createRenderer(): FakeFixedLayout {
    const renderer = document.createElement('fake-mounted-fixed-layout') as FakeFixedLayout;
    const pages = document.createElement('div');
    renderer.append(pages);
    Object.defineProperty(renderer, 'shadowRoot', { value: pages });
    document.body.append(renderer);
    return renderer;
}

describe('FoliateFixedLayoutOverlayMounter', () => {
    let renderer: FakeFixedLayout;
    let mounter: FoliateFixedLayoutOverlayMounter;
    let overlayers: Map<number, FakeOverlayer>;
    let requests: { doc: Document; index: number }[];

    beforeEach(() => {
        renderer = createRenderer();
        mounter = new FoliateFixedLayoutOverlayMounter();
        overlayers = new Map();
        requests = [];
        // What `View` does with the request: it makes the overlayer and attaches it.
        renderer.addEventListener('create-overlayer', (event) => {
            const detail = (event as CustomEvent).detail as {
                doc: Document;
                index: number;
                attach: (overlayer: FakeOverlayer) => void;
            };
            requests.push({ doc: detail.doc, index: detail.index });
            const overlayer = new FakeOverlayer();
            overlayers.set(detail.index, overlayer);
            detail.attach(overlayer);
        });
    });

    afterEach(() => {
        renderer.remove();
    });

    /** A page of the renderer: a `div` holding an `iframe`, as `FixedLayout` builds one. */
    function addPage(): { page: HTMLElement; frame: HTMLIFrameElement } {
        const page = document.createElement('div');
        const frame = document.createElement('iframe');
        page.append(frame);
        renderer.shadowRoot!.append(page);
        return { page, frame };
    }

    /** The renderer's `load` for [frame]'s document, as section [index]. */
    function load(frame: HTMLIFrameElement, index: number): void {
        renderer.dispatchEvent(new CustomEvent('load', {
            detail: { doc: frame.contentDocument, index },
        }));
    }

    describe('a section loads', () => {
        it('is asked for an overlayer by the renderer\'s `create-overlayer`, for its document and index', () => {
            mounter.watch(renderer);
            const { frame } = addPage();

            load(frame, 3);

            expect(requests).toEqual([{ doc: frame.contentDocument, index: 3 }]);
        });

        it('mounts the overlayer\'s SVG in the page the frame sits in, which holds it', () => {
            mounter.watch(renderer);
            const { page, frame } = addPage();

            load(frame, 3);

            expect(overlayers.get(3)!.element.parentElement).toBe(page);
            expect(page.style.position).toBe('relative');
        });

        it('gives each page of a spread its own overlayer and index', () => {
            mounter.watch(renderer);
            const left = addPage();
            const right = addPage();

            load(left.frame, 4);
            load(right.frame, 5);

            expect([...overlayers.keys()]).toEqual([4, 5]);
            expect(overlayers.get(4)!.element.parentElement).toBe(left.page);
            expect(overlayers.get(5)!.element.parentElement).toBe(right.page);
        });

        it('asks once however often the renderer is watched', () => {
            mounter.watch(renderer);
            mounter.watch(renderer);
            const { frame } = addPage();

            load(frame, 1);

            expect(requests).toHaveLength(1);
        });

        it('asks nothing for a renderer it does not watch', () => {
            const { frame } = addPage();

            load(frame, 1);

            expect(requests).toEqual([]);
        });

        it('asks nothing for a document that is in no frame', () => {
            mounter.watch(renderer);

            renderer.dispatchEvent(new CustomEvent('load', {
                detail: { doc: document.implementation.createHTMLDocument('detached'), index: 0 },
            }));

            expect(requests).toEqual([]);
        });
    });

    describe('what the renderer lists', () => {
        it('has each mounted section with its document, index and overlayer', () => {
            mounter.watch(renderer);
            const left = addPage();
            const right = addPage();
            load(left.frame, 4);
            load(right.frame, 5);

            expect(mounter.listContents(renderer)).toEqual([
                { doc: left.frame.contentDocument, index: 4, overlayer: overlayers.get(4) },
                { doc: right.frame.contentDocument, index: 5, overlayer: overlayers.get(5) },
            ]);
        });

        it('leaves out a page that has no section, as the blank side of a spread has none', () => {
            mounter.watch(renderer);
            const loaded = addPage();
            addPage();
            load(loaded.frame, 2);

            expect(mounter.listContents(renderer).map((content) => content.index)).toEqual([2]);
        });

        it('leaves out a page whose section is still loading', () => {
            mounter.watch(renderer);
            addPage();

            expect(mounter.listContents(renderer)).toEqual([]);
        });

        it('lists a section whose frame sits straight in the shadow root, though it mounts nothing', () => {
            mounter.watch(renderer);
            // A frame in a shadow root has no parent element; jsdom loads none
            // there, so the document and frame are stand-ins.
            const frame = { parentElement: null, style: { width: '', height: '' } };
            const doc = { defaultView: { frameElement: frame } } as never as Document;
            jest.spyOn(renderer.shadowRoot!, 'querySelectorAll').mockReturnValue(
                [{ contentDocument: doc }] as never as NodeListOf<Element>,
            );

            renderer.dispatchEvent(new CustomEvent('load', { detail: { doc, index: 6 } }));

            expect(mounter.listContents(renderer).map((content) => content.index)).toEqual([6]);
            expect(overlayers.get(6)!.element.parentNode).toBeNull();
            expect(overlayers.get(6)!.redraw).not.toHaveBeenCalled();
        });

        it('has nothing for a renderer with no shadow root', () => {
            const bare = document.createElement('div');

            expect(mounter.listContents(bare)).toEqual([]);
        });
    });

    describe('the overlayer follows the page\'s size', () => {
        it('has a viewBox of the frame\'s own size, so what it draws is scaled with the page', () => {
            mounter.watch(renderer);
            const { frame } = addPage();
            frame.style.width = '600px';
            frame.style.height = '800px';

            load(frame, 0);

            expect(overlayers.get(0)!.element.getAttribute('viewBox')).toBe('0 0 600 800');
        });

        it('draws what it holds again, as it was read at another size', () => {
            mounter.watch(renderer);
            const { frame } = addPage();

            load(frame, 0);

            expect(overlayers.get(0)!.redraw).toHaveBeenCalledTimes(1);
        });

        it('waits for a size before it has a viewBox', () => {
            mounter.watch(renderer);
            const { frame } = addPage();

            load(frame, 0);

            expect(overlayers.get(0)!.element.hasAttribute('viewBox')).toBe(false);
        });

        it.each([
            ['no height', '600px', ''],
            ['no width', '', '800px'],
        ])('waits for both sides of the size: %s', (_name, width, height) => {
            mounter.watch(renderer);
            const { frame } = addPage();
            frame.style.width = width;
            frame.style.height = height;

            load(frame, 0);

            expect(overlayers.get(0)!.element.hasAttribute('viewBox')).toBe(false);
        });

        it('is fitted again, and draws again, each time the renderer lays the frame out', async () => {
            mounter.watch(renderer);
            const { frame } = addPage();
            load(frame, 0);
            const overlayer = overlayers.get(0)!;
            overlayer.redraw.mockClear();

            frame.style.width = '300px';
            frame.style.height = '400px';
            await Promise.resolve();

            expect(overlayer.element.getAttribute('viewBox')).toBe('0 0 300 400');
            expect(overlayer.redraw).toHaveBeenCalledTimes(1);
        });

        it('is not fitted again for a change of something else on the frame', async () => {
            mounter.watch(renderer);
            const { frame } = addPage();
            load(frame, 0);
            const overlayer = overlayers.get(0)!;
            overlayer.redraw.mockClear();

            frame.setAttribute('title', 'page');
            await Promise.resolve();

            expect(overlayer.redraw).not.toHaveBeenCalled();
        });
    });
});
