jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

import { FoliatePictureLimitDataSource } from '@src/core/foliate/data/data_sources/FoliatePictureLimitDataSource';
import type { FoliateReaderRepositoryImpl } from '@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { ReaderPage } from '../../../../support/ReaderPage';

/** Hears one moment of the bridge and keeps what it was told. */
abstract class RecordingListener {
    readonly heard: unknown[][] = [];
}

class RecordingDocumentLoadedListener extends RecordingListener {
    onDocumentLoaded(...told: unknown[]): void { this.heard.push(told); }
}

class RecordingSectionLaidOutListener extends RecordingListener {
    onSectionLaidOut(...told: unknown[]): void { this.heard.push(told); }
}

class RecordingActiveSectionLoadedListener extends RecordingListener {
    onActiveSectionLoaded(...told: unknown[]): void { this.heard.push(told); }
}

class RecordingWritingModeListener extends RecordingListener {
    onWritingModeChanged(...told: unknown[]): void { this.heard.push(told); }
}

class RecordingPageLandedListener extends RecordingListener {
    onPageLanded(...told: unknown[]): void { this.heard.push(told); }
}

class RecordingPositionListener extends RecordingListener {
    onPositionChanged(...told: unknown[]): void { this.heard.push(told); }
}

class RecordingPageChangedListener extends RecordingListener {
    onPageChanged(...told: unknown[]): void { this.heard.push(told); }
}

class RecordingNavigationLandedListener extends RecordingListener {
    onNavigationLanded(...told: unknown[]): void { this.heard.push(told); }
}

class RecordingLayoutSettledListener extends RecordingListener {
    async onLayoutSettledAsync(...told: unknown[]): Promise<void> { this.heard.push(told); }
}

/** One moment of the bridge: the setter that takes its listener, a listener, and what makes the moment happen. */
class MomentCase {
    constructor(
        readonly name: string,
        readonly setListener: (bridge: FoliateReaderRepositoryImpl, listener: any) => void,
        readonly createListener: () => RecordingListener,
        readonly happensAsync: (page: ReaderPage) => Promise<void>,
    ) {}
}

const MOMENTS: readonly MomentCase[] = [
    new MomentCase(
        'a document loaded',
        (bridge, listener) => bridge.setDocumentLoadedListener(listener),
        () => new RecordingDocumentLoadedListener(),
        async (page) => { page.loadSectionInView(page.createSectionDocument()); },
    ),
    new MomentCase(
        'the active section loaded',
        (bridge, listener) => bridge.setActiveSectionLoadedListener(listener),
        () => new RecordingActiveSectionLoadedListener(),
        async (page) => { page.loadSectionInView(page.createSectionDocument()); },
    ),
    new MomentCase(
        'the writing mode changed',
        (bridge, listener) => bridge.setWritingModeListener(listener),
        () => new RecordingWritingModeListener(),
        async (page) => {
            const doc = page.createSectionDocument();
            doc.body.style.writingMode = 'vertical-rl';
            page.loadSectionInView(doc);
        },
    ),
    new MomentCase(
        'a view landed on a page',
        (bridge, listener) => bridge.setPageLandedListener(listener),
        () => new RecordingPageLandedListener(),
        async (page) => {
            page.renderer.getContents.mockReturnValue([{ index: 0, doc: page.createSectionDocument() }]);
            page.relocate({});
        },
    ),
    new MomentCase(
        'the position changed',
        (bridge, listener) => bridge.setPositionListener(listener),
        () => new RecordingPositionListener(),
        async (page) => { page.relocate({}); },
    ),
    new MomentCase(
        'the page changed',
        (bridge, listener) => bridge.setPageChangedListener(listener),
        () => new RecordingPageChangedListener(),
        async (page) => { page.relocate({}); },
    ),
    new MomentCase(
        'a navigation is over',
        (bridge, listener) => bridge.setNavigationLandedListener(listener),
        () => new RecordingNavigationLandedListener(),
        async (page) => { await page.graph.foliateReaderRepository.turnPageForwardAsync(); },
    ),
    new MomentCase(
        'a layout settled',
        (bridge, listener) => bridge.setLayoutSettledListener(listener),
        () => new RecordingLayoutSettledListener(),
        async (page) => {
            page.graph.foliateReaderRepository.startLayoutSettleTimer();
            await jest.advanceTimersByTimeAsync(1000);
        },
    ),
    new MomentCase(
        'a section laid out',
        (bridge, listener) => bridge.setSectionLaidOutListener(listener),
        () => new RecordingSectionLaidOutListener(),
        async (page) => {
            page.renderer.getContents.mockReturnValue([{ index: 0, doc: page.createSectionDocument() }]);
            page.findActiveView().dispatchEvent(new CustomEvent('create-overlay', { detail: { index: 0 } }));
        },
    ),
];

/**
 * `FoliateReaderRepositoryImpl`'s seven moments, each with one setter holding one listener.
 * Written from the service's design: a listener set for a moment
 * hears it, a second set replaces the first, and the bridge keeps no list.
 */
describe('FoliateReaderRepositoryImpl listeners', () => {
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

    it.each(MOMENTS)('the listener set for %s hears it', async (moment) => {
        const listener = moment.createListener();
        moment.setListener(page.graph.foliateReaderRepository, listener);

        await moment.happensAsync(page);

        expect(listener.heard.length).toBeGreaterThan(0);
    });

    it.each(MOMENTS)('a second listener set for %s replaces the first', async (moment) => {
        const first = moment.createListener();
        const second = moment.createListener();
        moment.setListener(page.graph.foliateReaderRepository, first);
        moment.setListener(page.graph.foliateReaderRepository, second);

        await moment.happensAsync(page);

        expect(first.heard).toEqual([]);
        expect(second.heard.length).toBeGreaterThan(0);
    });

    it('the layout is settling from the change on, and no longer once the listener is told', async () => {
        const repository = page.graph.foliateReaderRepository;
        const heard: boolean[] = [];
        repository.setLayoutSettledListener({
            onLayoutSettledAsync: async () => { heard.push(repository.isLayoutSettling); },
        });
        await jest.advanceTimersByTimeAsync(1000);
        heard.length = 0;
        expect(repository.isLayoutSettling).toBe(false);

        repository.startLayoutSettleTimer();
        expect(repository.isLayoutSettling).toBe(true);
        await jest.advanceTimersByTimeAsync(1000);

        expect(heard).toEqual([false]);
    });

    it('a writing-mode listener is told whether the section is vertical-rl', async () => {
        const listener = new RecordingWritingModeListener();
        page.graph.foliateReaderRepository.setWritingModeListener(listener);

        await MOMENTS[2].happensAsync(page);

        expect(listener.heard).toEqual([[true]]);
    });

    it('a document-loaded listener is told the document, once however often it is reported', async () => {
        const listener = new RecordingDocumentLoadedListener();
        page.graph.foliateReaderRepository.setDocumentLoadedListener(listener);
        const doc = page.createSectionDocument();

        page.loadSectionInView(doc);
        page.loadSectionInView(doc);

        expect(listener.heard).toEqual([[doc]]);
    });

    it('an active-section listener is told the document and the section index', () => {
        const listener = new RecordingActiveSectionLoadedListener();
        page.graph.foliateReaderRepository.setActiveSectionLoadedListener(listener);
        const doc = page.createSectionDocument();

        page.loadSectionInView(doc, 1);

        expect(listener.heard).toEqual([[doc, 1]]);
    });

    it('a document a preload slot loads reaches the document-loaded listener and not the active-section one', () => {
        const documentLoaded = new RecordingDocumentLoadedListener();
        const activeSectionLoaded = new RecordingActiveSectionLoadedListener();
        page.graph.foliateReaderRepository.setDocumentLoadedListener(documentLoaded);
        page.graph.foliateReaderRepository.setActiveSectionLoadedListener(activeSectionLoaded);

        page.loadSectionIn(page.views[1], page.createSectionDocument(), 1);

        expect(documentLoaded.heard).toHaveLength(1);
        expect(activeSectionLoaded.heard).toEqual([]);
    });

    it('a section laid out tells the section-laid-out listener of its own document only', () => {
        const laidOut = new RecordingSectionLaidOutListener();
        const [first, second] = [page.createSectionDocument(), page.createSectionDocument()];
        page.graph.foliateReaderRepository.setSectionLaidOutListener(laidOut);
        page.renderer.getContents.mockReturnValue([{ index: 0, doc: first }, { index: 1, doc: second }]);

        page.views[1].dispatchEvent(new CustomEvent('create-overlay', { detail: { index: 1 } }));

        expect(laidOut.heard).toEqual([[second]]);
        expect(laidOut.heard[0][0]).toBe(second);
    });

    it('[#53] the pictures of a section laid out are limited before its listener measures the tables they are in', () => {
        const order: string[] = [];
        const watchPictures = jest.spyOn(FoliatePictureLimitDataSource.prototype, 'watchPictures')
            .mockImplementation(() => { order.push('pictures'); });
        page.graph.foliateReaderRepository.setSectionLaidOutListener({
            onSectionLaidOut: () => { order.push('listener'); },
        });
        page.renderer.getContents.mockReturnValue([{ index: 1, doc: page.createSectionDocument() }]);

        page.views[1].dispatchEvent(new CustomEvent('create-overlay', { detail: { index: 1 } }));
        watchPictures.mockRestore();

        expect(order).toEqual(['pictures', 'listener']);
    });

    it('a landing of a view out of viewport reaches the page-landed listener, and not the position one', () => {
        const pageLanded = new RecordingPageLandedListener();
        const position = new RecordingPositionListener();
        page.graph.foliateReaderRepository.setPageLandedListener(pageLanded);
        page.graph.foliateReaderRepository.setPositionListener(position);
        const doc = page.createSectionDocument();
        page.renderer.getContents.mockReturnValue([{ index: 1, doc }]);

        page.views[1].dispatchEvent(new CustomEvent('relocate', { detail: {} }));

        expect(pageLanded.heard).toEqual([[doc]]);
        expect(position.heard).toEqual([]);
    });

    it('a layout that sends no relocate is a landing too, told once', async () => {
        const pageLanded = new RecordingPageLandedListener();
        page.graph.foliateReaderRepository.setPageLandedListener(pageLanded);
        const doc = page.createSectionDocument();
        page.renderer.getContents.mockReturnValue([{ index: 1, doc }]);
        const footer = document.createElement('div');
        Object.defineProperty(page.renderer, 'shadowRoot', {
            configurable: true,
            value: { getElementById: (id: string) => (id === 'footer' ? footer : null) },
        });
        const laidOut = { detail: { index: 1 } };
        page.views[1].dispatchEvent(new CustomEvent('create-overlay', laidOut));
        page.views[1].dispatchEvent(new CustomEvent('create-overlay', laidOut));

        footer.replaceChildren(document.createElement('div'));
        await Promise.resolve();

        expect(pageLanded.heard.map(([told]) => told === doc)).toEqual([true]);
    });

    it('a page laid out as one lands too', () => {
        const pageLanded = new RecordingPageLandedListener();
        page.graph.foliateReaderRepository.setPageLandedListener(pageLanded);
        const doc = page.createSectionDocument();
        page.renderer.getContents.mockReturnValue([{ index: 1, doc }]);
        Object.assign(page.views[1], { isFixedLayout: true });

        page.views[1].dispatchEvent(new CustomEvent('relocate', { detail: {} }));

        expect(pageLanded.heard.map(([told]) => told === doc)).toEqual([true]);
    });

    it('relayoutDocument lays out the view the document is in', () => {
        const doc = page.createSectionDocument();
        page.loadSectionIn(page.views[1], doc, 1);
        page.renderer.render!.mockClear();

        page.graph.foliateReaderRepository.relayoutDocument(doc);

        expect(page.renderer.render).toHaveBeenCalledTimes(1);
    });

    it('the bridge keeps no list of listeners to add to', () => {
        expect('addListener' in page.graph.foliateReaderRepository).toBe(false);
    });
});
