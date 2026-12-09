import { FoliatePatchInstaller } from '@src/foliate/runners/FoliatePatchInstaller';
import type { FoliateBook } from '@src/foliate/types/FoliateBook';

/**
 * `FoliatePatchInstaller.installFixedLayoutOverlayer`: the two wraps that give
 * foliate's `FixedLayout` an overlayer, through the real
 * `FoliateFixedLayoutOverlayMounter`. `view.js` never registers
 * `foliate-fxl` by itself (`app/index.js` imports it once), so the test
 * defines its own stand-in, whose `open` and `getContents` are foliate's:
 * `getContents` lists each frame's `doc` and nothing else.
 *
 * Techniques: equivalence partitioning (an element not registered, one
 * registered), state transition (opened, section loaded, listed).
 */
class FakeStaleColumnizePatcher {}

describe('FoliatePatchInstaller.installFixedLayoutOverlayer', () => {
    const installer = new FoliatePatchInstaller({
        foliateStaleColumnizePatcher: new FakeStaleColumnizePatcher() as never,
    });

    describe('when foliate-fxl is not registered', () => {
        it('patches nothing and does not throw', () => {
            expect(customElements.get('foliate-fxl')).toBeUndefined();

            expect(() => installer.installFixedLayoutOverlayer()).not.toThrow();
        });
    });

    describe('when foliate-fxl is registered', () => {
        const openedBooks: FoliateBook[] = [];

        class FakeFixedLayout extends HTMLElement {
            open(book: FoliateBook): void {
                openedBooks.push(book);
            }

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

        beforeEach(() => {
            openedBooks.length = 0;
            renderer = document.createElement('foliate-fxl') as FakeFixedLayout;
            // jsdom loads no iframe inside a shadow tree, so the "shadow root"
            // is a plain element of the renderer's light DOM.
            const pages = document.createElement('div');
            renderer.append(pages);
            Object.defineProperty(renderer, 'shadowRoot', { value: pages });
            document.body.append(renderer);
        });

        afterEach(() => {
            renderer.remove();
        });

        it('opens the book as foliate does', () => {
            const book = { sections: [] } as never as FoliateBook;

            renderer.open(book);

            expect(openedBooks).toEqual([book]);
        });

        it('lists a section that loads after the book opens with its index and an overlayer', () => {
            renderer.open({ sections: [] } as never as FoliateBook);
            const frame = document.createElement('iframe');
            const page = document.createElement('div');
            page.append(frame);
            renderer.shadowRoot!.append(page);
            const overlayer = { element: document.createElementNS('http://www.w3.org/2000/svg', 'svg'), redraw: jest.fn() };
            renderer.addEventListener('create-overlayer', (event) => {
                (event as CustomEvent).detail.attach(overlayer);
            });

            renderer.dispatchEvent(new CustomEvent('load', { detail: { doc: frame.contentDocument, index: 2 } }));

            expect(renderer.getContents()).toEqual([{ doc: frame.contentDocument, index: 2, overlayer }]);
        });

        it('lists no section a book that was never opened has loaded', () => {
            const frame = document.createElement('iframe');
            renderer.shadowRoot!.append(frame);

            expect(renderer.getContents()).toEqual([]);
        });
    });
});
