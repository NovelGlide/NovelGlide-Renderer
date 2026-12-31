jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { ReaderPage } from '../../../../support/ReaderPage';

/**
 * The host covers the page while its window is dragged and takes the cover off
 * once `layoutSettled` names the size the window has. `#container`'s width is
 * capped, so in a wide window only the window's own `resize` tells of a new size.
 */
describe('FoliateReaderRepositoryImpl, a window that changes size', () => {
    const page = new ReaderPage();
    const startWidth = window.innerWidth;

    beforeEach(() => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
    });

    afterEach(() => {
        setWindowWidth(startWidth);
        page.tearDown();
    });

    /** Puts a section in view, in a `#container` at its widest. */
    async function openBookAsync(): Promise<void> {
        await page.graph.flutter.sendMainAsync({});
        const container = document.createElement('div');
        container.id = 'container';
        const host = document.createElement('div');
        host.attachShadow({ mode: 'open' }).appendChild(container);
        Object.assign(page.renderer, { shadowRoot: host.shadowRoot });
        page.loadSectionInView(page.createSectionDocument());
        page.reportContainerSize(720, 700);
        await jest.advanceTimersByTimeAsync(1000);
        page.sent.mockClear();
    }

    function setWindowWidth(width: number): void {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    }

    function resizeWindow(width: number): void {
        setWindowWidth(width);
        window.dispatchEvent(new Event('resize'));
    }

    it('tells layoutSettled once, with the last size, though #container keeps its own', async () => {
        await openBookAsync();

        resizeWindow(1300);
        await jest.advanceTimersByTimeAsync(100);
        resizeWindow(1200);
        await jest.advanceTimersByTimeAsync(100);
        expect(page.listSentOf('layoutSettled')).toHaveLength(0);
        await jest.advanceTimersByTimeAsync(1000);

        expect(page.listSentOf('layoutSettled')).toEqual([
            ['layoutSettled', { viewportWidth: 1200, viewportHeight: 768 }],
        ]);
    });

    it('a size readable before its resize event is not told until the page is laid out for it', async () => {
        await openBookAsync();

        resizeWindow(1300);
        setWindowWidth(1200);
        await jest.advanceTimersByTimeAsync(1000);

        expect(page.listSentOf('layoutSettled')).toEqual([
            ['layoutSettled', { viewportWidth: 1300, viewportHeight: 768 }],
        ]);
    });

    it('tells a size that comes before the book is laid out', async () => {
        resizeWindow(1300);
        await jest.advanceTimersByTimeAsync(1000);

        expect(page.listSentOf('layoutSettled')).toEqual([
            ['layoutSettled', { viewportWidth: 1300, viewportHeight: 768 }],
        ]);
    });
});
