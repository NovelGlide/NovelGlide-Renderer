import { FoliateFixedLayoutOverlayDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutOverlayDataSource';
import { FoliatePatchDataSource } from '@src/core/foliate/data/data_sources/FoliatePatchDataSource';

/**
 * `FoliatePatchDataSource.installFixedLayoutOverlayer`: the two wraps that give
 * foliate's `FixedLayout` an overlayer, through the real
 * `FoliateFixedLayoutOverlayDataSource`. `view.js` never registers
 * `foliate-fxl` by itself (`app/index.js` imports it once), so the test
 * defines its own stand-in, whose `getContents` is foliate's: it lists each
 * frame's `doc` and nothing else.
 *
 * Techniques: equivalence partitioning (an element not registered, one
 * registered; the `load` event and any other), state transition (nothing
 * loaded, a page loaded, listed), decision table (what a listener of the
 * `load` itself reads, by whether it was added before the patch or after).
 */
class FakeStaleColumnizePatcher {}

describe('FoliatePatchDataSource.installFixedLayoutOverlayer', () => {
    const installer = new FoliatePatchDataSource(
        new FakeStaleColumnizePatcher() as never,
        new FoliateFixedLayoutOverlayDataSource(),
    );

    describe('when foliate-fxl is not registered', () => {
        it('patches nothing and does not throw', () => {
            expect(customElements.get('foliate-fxl')).toBeUndefined();

            expect(() => installer.installFixedLayoutOverlayer()).not.toThrow();
        });
    });

    describe('when foliate-fxl is registered', () => {
        class FakeFixedLayout extends HTMLElement {
            getContents(): { doc: Document }[] {
                return Array.from(this.shadowRoot!.querySelectorAll('iframe'), (frame) => ({
                    doc: frame.contentDocument!,
                }));
            }
        }

        beforeAll(() => {
            customElements.define('foliate-fxl', FakeFixedLayout);
            installer.installFixedLayoutOverlayer();
        });

        let renderer: FakeFixedLayout;
        let frame: HTMLIFrameElement;

        beforeEach(() => {
            renderer = document.createElement('foliate-fxl') as FakeFixedLayout;
            // jsdom loads no iframe inside a shadow tree, so the "shadow root"
            // is a plain element of the renderer's light DOM.
            const pages = document.createElement('div');
            renderer.append(pages);
            Object.defineProperty(renderer, 'shadowRoot', { value: pages });
            document.body.append(renderer);
            frame = document.createElement('iframe');
            const page = document.createElement('div');
            page.append(frame);
            pages.append(page);
        });

        afterEach(() => {
            renderer.remove();
        });

        /** What `View` does when the renderer asks for an overlayer: makes one and attaches it. */
        function answerOverlayerRequests(): { element: SVGSVGElement; redraw: jest.Mock } {
            const overlayer = {
                element: document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
                redraw: jest.fn(),
            };
            renderer.addEventListener('create-overlayer', (event) => {
                (event as CustomEvent).detail.attach(overlayer);
            });
            return overlayer;
        }

        function loadSection(index: number): void {
            renderer.dispatchEvent(new CustomEvent('load', { detail: { doc: frame.contentDocument, index } }));
        }

        it('lists a section that loaded with its index and an overlayer', () => {
            const overlayer = answerOverlayerRequests();

            loadSection(2);

            expect(renderer.getContents()).toEqual([{ doc: frame.contentDocument, index: 2, overlayer }]);
        });

        it('has the section mounted before a listener of the load itself reads it, as a footnote\'s view does', () => {
            const overlayer = answerOverlayerRequests();
            // Added after the patch, as `View`'s own listeners are: it still hears the load second.
            const readByListener: unknown[] = [];
            renderer.addEventListener('load', () => {
                readByListener.push(...renderer.getContents());
            });

            loadSection(4);

            expect(readByListener).toEqual([{ doc: frame.contentDocument, index: 4, overlayer }]);
        });

        it('lists no section before one has loaded', () => {
            answerOverlayerRequests();

            expect(renderer.getContents()).toEqual([]);
        });

        it('leaves other events as foliate dispatches them: nothing is asked for', () => {
            const asked = jest.fn();
            renderer.addEventListener('create-overlayer', asked);
            const heard = jest.fn();
            renderer.addEventListener('relocate', heard);

            renderer.dispatchEvent(new CustomEvent('relocate', { detail: { doc: frame.contentDocument, index: 1 } }));

            expect(heard).toHaveBeenCalledTimes(1);
            expect(asked).not.toHaveBeenCalled();
        });

        it('answers a dispatch as the platform does: false for a cancelled event, true otherwise', () => {
            renderer.addEventListener('link', (event) => event.preventDefault());

            expect(renderer.dispatchEvent(new CustomEvent('link', { cancelable: true }))).toBe(false);
            expect(renderer.dispatchEvent(new CustomEvent('other', { cancelable: true }))).toBe(true);
        });
    });
});
