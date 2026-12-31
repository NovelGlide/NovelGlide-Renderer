jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { FakeBookSection } from '../../../../support/FakeBookSection';
import { FakeEmptyBook } from '../../../../support/FakeFoliateViewElement';
import { ReaderPage } from '../../../../support/ReaderPage';

/** Counts what a moment told it. */
class CountingListener {
    count = 0;

    onPageChanged(): void { this.count += 1; }

    onActiveSectionLoaded(): void { this.count += 1; }

    onWritingModeChanged(): void { this.count += 1; }
}

/** A layout-settled listener whose work fails. */
class FailingLayoutSettledListener {
    constructor(private readonly _failure: Error) {}

    async onLayoutSettledAsync(): Promise<void> { throw this._failure; }
}

/**
 * `FoliateReaderRepositoryImpl` while the listener of a moment is not set (as before the
 * container sets them) or fails, and while a re-layout settles: the moment is
 * dropped without an error and the rest of the work still runs.
 */
describe('FoliateReaderRepositoryImpl without a listener for a moment', () => {
    const page = new ReaderPage();
    const uncaught: unknown[] = [];
    let errorSpy: jest.SpyInstance;

    function collectUncaught(event: ErrorEvent): void {
        uncaught.push(event.error);
        event.preventDefault();
    }

    function unsetListeners(): void {
        const bridge = page.graph.foliateReaderRepository;
        bridge.setDocumentLoadedListener(null as never);
        bridge.setActiveSectionLoadedListener(null as never);
        bridge.setWritingModeListener(null as never);
        bridge.setPageLandedListener(null as never);
        bridge.setPositionListener(null as never);
        bridge.setPageChangedListener(null as never);
        bridge.setNavigationLandedListener(null as never);
        bridge.setLinkJumpListener(null as never);
        bridge.setLayoutSettledListener(null as never);
        bridge.setSectionLaidOutListener(null as never);
    }

    /** Has the view in viewport load [doc] without the helper that hides the reader's logging. */
    function loadInView(doc: Document): void {
        page.findActiveView().book = new FakeEmptyBook([new FakeBookSection('a.xhtml')]);
        page.findActiveView().dispatchEvent(new CustomEvent('load', { detail: { doc, index: 0 } }));
    }

    beforeEach(async () => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        await page.graph.flutter.sendMainAsync({});
        errorSpy.mockClear();
        uncaught.length = 0;
        window.addEventListener('error', collectUncaught);
    });

    afterEach(() => {
        window.removeEventListener('error', collectUncaught);
        page.tearDown();
    });

    it('a relocate with no position listener still tells the page-changed listener', () => {
        const pageChanged = new CountingListener();
        page.graph.foliateReaderRepository.setPositionListener(null as never);
        page.graph.foliateReaderRepository.setPageChangedListener(pageChanged);

        page.relocate({});

        expect(pageChanged.count).toBe(1);
        expect(uncaught).toEqual([]);
    });

    it('a relocate with no page-changed listener ends without an error', () => {
        page.graph.foliateReaderRepository.setPageChangedListener(null as never);

        page.relocate({});

        expect(uncaught).toEqual([]);
    });

    it('a section loaded with no document-loaded listener still tells the active-section listener', () => {
        const activeSection = new CountingListener();
        page.graph.foliateReaderRepository.setDocumentLoadedListener(null as never);
        page.graph.foliateReaderRepository.setActiveSectionLoadedListener(activeSection);

        loadInView(page.createSectionDocument());

        expect(activeSection.count).toBe(1);
        expect(uncaught).toEqual([]);
    });

    it('a section laid out with no listener for it ends without an error', () => {
        page.graph.foliateReaderRepository.setSectionLaidOutListener(null as never);
        page.renderer.getContents.mockReturnValue([{ index: 0, doc: page.createSectionDocument() }]);

        page.findActiveView().dispatchEvent(new CustomEvent('create-overlay', { detail: { index: 0 } }));

        expect(uncaught).toEqual([]);
    });

    it('a landing with no page-landed listener still tells the page-changed listener', () => {
        const pageChanged = new CountingListener();
        page.graph.foliateReaderRepository.setPageLandedListener(null as never);
        page.graph.foliateReaderRepository.setPageChangedListener(pageChanged);
        page.renderer.getContents.mockReturnValue([{ index: 0, doc: page.createSectionDocument() }]);

        page.relocate({});

        expect(pageChanged.count).toBe(1);
        expect(uncaught).toEqual([]);
    });

    it('a section loaded with no active-section listener ends without an error', () => {
        page.graph.foliateReaderRepository.setActiveSectionLoadedListener(null as never);

        loadInView(page.createSectionDocument());

        expect(uncaught).toEqual([]);
    });

    it('a vertical section loaded with no writing-mode listener still tells the active-section listener', () => {
        const activeSection = new CountingListener();
        page.graph.foliateReaderRepository.setWritingModeListener(null as never);
        page.graph.foliateReaderRepository.setActiveSectionLoadedListener(activeSection);
        const doc = page.createSectionDocument();
        doc.body.style.writingMode = 'vertical-rl';

        loadInView(doc);

        expect(activeSection.count).toBe(1);
        expect(uncaught).toEqual([]);
    });

    it('a section document with no window is horizontal: the writing-mode listener is told nothing and the load goes on', () => {
        const activeSection = new CountingListener();
        const writingMode = new CountingListener();
        page.graph.foliateReaderRepository.setActiveSectionLoadedListener(activeSection);
        page.graph.foliateReaderRepository.setWritingModeListener(writingMode);

        loadInView(document.implementation.createHTMLDocument(''));

        expect(writingMode.count).toBe(0);
        expect(activeSection.count).toBe(1);
        expect(uncaught).toEqual([]);
    });

    it('a page turn with no navigation-landed listener completes', async () => {
        page.graph.foliateReaderRepository.setNavigationLandedListener(null as never);

        await expect(page.graph.foliateReaderRepository.turnPageForwardAsync()).resolves.not.toThrow();
    });

    it('a tapped link with no link-jump listener still takes the reader to its target', async () => {
        page.graph.foliateReaderRepository.setLinkJumpListener(null as never);
        const view = page.findActiveView();
        const doc = page.createSectionDocument();
        const a = doc.body.appendChild(doc.createElement('p')).appendChild(doc.createElement('a'));
        loadInView(doc);
        view.resolveNavigation.mockReturnValue({ index: 0 });
        view.goTo.mockClear();
        errorSpy.mockClear();

        view.dispatchEvent(new CustomEvent('link', {
            detail: { a, href: 'a.xhtml' },
            cancelable: true,
        }));
        await jest.advanceTimersByTimeAsync(0);

        expect(view.goTo.mock.calls).toEqual([['a.xhtml']]);
        expect(errorSpy).not.toHaveBeenCalled();
        expect(uncaught).toEqual([]);
    });

    it('a tapped link whose jump rejects with no link-jump listener is logged, and nothing more', async () => {
        const failure = new Error('jump failed');
        page.graph.foliateReaderRepository.setLinkJumpListener(null as never);
        const doc = page.createSectionDocument();
        const a = doc.body.appendChild(doc.createElement('p')).appendChild(doc.createElement('a'));
        loadInView(doc);
        errorSpy.mockClear();
        jest.spyOn(page.graph.foliateReaderRepository, 'gotoAsync').mockRejectedValueOnce(failure);

        page.findActiveView().dispatchEvent(new CustomEvent('link', {
            detail: { a, href: 'b.xhtml' },
            cancelable: true,
        }));
        await jest.advanceTimersByTimeAsync(0);

        expect(errorSpy.mock.calls).toEqual([['[Link] jump failed:', failure]]);
    });

    it('a re-layout settling with no layout-settled listener logs nothing', async () => {
        page.graph.foliateReaderRepository.setLayoutSettledListener(null as never);

        page.graph.foliateReaderRepository.startLayoutSettleTimer();
        await jest.advanceTimersByTimeAsync(1000);

        expect(errorSpy).not.toHaveBeenCalled();
    });

    it('a layout-settled listener that fails is logged with the failure, once', async () => {
        const failure = new Error('settle work failed');
        page.graph.foliateReaderRepository.setLayoutSettledListener(new FailingLayoutSettledListener(failure));

        page.graph.foliateReaderRepository.startLayoutSettleTimer();
        await jest.advanceTimersByTimeAsync(1000);

        expect(errorSpy.mock.calls).toEqual([['[LayoutSettled] settle failed:', failure]]);
    });

    it('the section in view loading while the paginator has no container logs the error that names it', () => {
        loadInView(page.createSectionDocument());

        expect(errorSpy).toHaveBeenCalledWith(
            new Error('[LayoutSettled] #container unreachable — resize reseeding disabled'),
        );
    });

    it('with every listener unset, a relocate, a load and a settle all end without an error', async () => {
        unsetListeners();

        page.relocate({});
        loadInView(page.createSectionDocument());
        page.graph.foliateReaderRepository.startLayoutSettleTimer();
        await jest.advanceTimersByTimeAsync(1000);

        expect(uncaught).toEqual([]);
    });
});

describe('FoliateReaderRepositoryImpl re-layout settling after a relocate', () => {
    const page = new ReaderPage();

    beforeEach(async () => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
        await page.graph.flutter.sendMainAsync({});
    });

    afterEach(() => {
        page.tearDown();
    });

    it('a relocate while a re-layout settles makes the settle wait for it', async () => {
        page.graph.foliateReaderRepository.startLayoutSettleTimer();
        await jest.advanceTimersByTimeAsync(140);

        page.relocate({});
        await jest.advanceTimersByTimeAsync(110);
        expect(page.listSentOf('layoutSettled')).toHaveLength(0);

        await jest.advanceTimersByTimeAsync(500);
        expect(page.listSentOf('layoutSettled')).toHaveLength(1);
    });

    it('a relocate with no re-layout settling (a page turn) starts no settle', async () => {
        page.relocate({});
        await jest.advanceTimersByTimeAsync(1000);

        expect(page.listSentOf('layoutSettled')).toHaveLength(0);
    });
});

describe('FoliateReaderRepositoryImpl scroll lock over a document that has no selection object', () => {
    const page = new ReaderPage();
    let container: HTMLElement;
    const uncaught: unknown[] = [];

    function collectUncaught(event: ErrorEvent): void {
        uncaught.push(event.error);
        event.preventDefault();
    }

    beforeEach(async () => {
        page.setUp();
        jest.spyOn(console, 'log').mockImplementation(() => undefined);
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
        const shadow = document.createElement('div').attachShadow({ mode: 'open' });
        container = document.createElement('div');
        container.id = 'container';
        shadow.appendChild(container);
        page.renderer.shadowRoot = shadow;
        await page.graph.flutter.sendMainAsync({});
        uncaught.length = 0;
        window.addEventListener('error', collectUncaught);
    });

    afterEach(() => {
        window.removeEventListener('error', collectUncaught);
        page.tearDown();
    });

    it('a scroll while the section in view answers no selection ends without an error', () => {
        const doc = page.createSectionDocument();
        Object.assign(doc, { getSelection: (): null => null });
        page.loadSectionInView(doc);

        container.dispatchEvent(new Event('scroll'));

        expect(uncaught).toEqual([]);
    });
});

/** `FoliateReaderRepositoryImpl` before a book was opened through its entry loader. */
describe('FoliateReaderRepositoryImpl before a book is opened through its entries', () => {
    const page = new ReaderPage();

    beforeEach(() => page.setUp());

    afterEach(() => page.tearDown());

    it('findChapterLoadFailure answers null: no load has been refused', () => {
        page.findActiveView().book = new FakeEmptyBook([new FakeBookSection('a.xhtml')]);

        expect(page.graph.foliateReaderRepository.findChapterLoadFailure(0)).toBeNull();
    });
});
