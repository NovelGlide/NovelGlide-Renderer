jest.mock('@foliate/view.js', () => ({
    View: jest.fn(),
}));

jest.mock('@src/core/foliate/data/data_sources/FoliateBookEntryDataSource', () => ({
    FoliateBookEntryDataSource: { fetchAsync: jest.fn() },
}));

import type { FoliateReaderRepositoryImpl } from '@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { ReaderPage } from '../../../../support/ReaderPage';

/** Hears one moment of the bridge and keeps what it was told. */
abstract class RecordingListener {
    readonly heard: unknown[][] = [];
}

class RecordingDocumentLoadedListener extends RecordingListener {
    onDocumentLoaded(...told: unknown[]): void { this.heard.push(told); }
}

class RecordingActiveSectionLoadedListener extends RecordingListener {
    onActiveSectionLoaded(...told: unknown[]): void { this.heard.push(told); }
}

class RecordingWritingModeListener extends RecordingListener {
    onWritingModeChanged(...told: unknown[]): void { this.heard.push(told); }
}

class RecordingPositionListener extends RecordingListener {
    onPositionChanged(...told: unknown[]): void { this.heard.push(told); }
}

class RecordingPageChangedListener extends RecordingListener {
    onPageChanged(...told: unknown[]): void { this.heard.push(told); }
}

class RecordingPaintConfirmedListener extends RecordingListener {
    onPaintConfirmed(...told: unknown[]): void { this.heard.push(told); }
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
        'a paint was confirmed',
        (bridge, listener) => bridge.setPaintConfirmedListener(listener),
        () => new RecordingPaintConfirmedListener(),
        async (page) => { await page.graph.foliateReaderRepositoryImpl.turnPageRightAsync(); },
    ),
    new MomentCase(
        'a layout settled',
        (bridge, listener) => bridge.setLayoutSettledListener(listener),
        () => new RecordingLayoutSettledListener(),
        async (page) => {
            page.graph.foliateReaderRepositoryImpl.startLayoutSettleTimer();
            await jest.advanceTimersByTimeAsync(1000);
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
        moment.setListener(page.graph.foliateReaderRepositoryImpl, listener);

        await moment.happensAsync(page);

        expect(listener.heard.length).toBeGreaterThan(0);
    });

    it.each(MOMENTS)('a second listener set for %s replaces the first', async (moment) => {
        const first = moment.createListener();
        const second = moment.createListener();
        moment.setListener(page.graph.foliateReaderRepositoryImpl, first);
        moment.setListener(page.graph.foliateReaderRepositoryImpl, second);

        await moment.happensAsync(page);

        expect(first.heard).toEqual([]);
        expect(second.heard.length).toBeGreaterThan(0);
    });

    it('a writing-mode listener is told whether the section is vertical-rl', async () => {
        const listener = new RecordingWritingModeListener();
        page.graph.foliateReaderRepositoryImpl.setWritingModeListener(listener);

        await MOMENTS[2].happensAsync(page);

        expect(listener.heard).toEqual([[true]]);
    });

    it('a document-loaded listener is told the document, once however often it is reported', async () => {
        const listener = new RecordingDocumentLoadedListener();
        page.graph.foliateReaderRepositoryImpl.setDocumentLoadedListener(listener);
        const doc = page.createSectionDocument();

        page.loadSectionInView(doc);
        page.loadSectionInView(doc);

        expect(listener.heard).toEqual([[doc]]);
    });

    it('an active-section listener is told the document and the section index', () => {
        const listener = new RecordingActiveSectionLoadedListener();
        page.graph.foliateReaderRepositoryImpl.setActiveSectionLoadedListener(listener);
        const doc = page.createSectionDocument();

        page.loadSectionInView(doc, 1);

        expect(listener.heard).toEqual([[doc, 1]]);
    });

    it('a document a preload slot loads reaches the document-loaded listener and not the active-section one', () => {
        const documentLoaded = new RecordingDocumentLoadedListener();
        const activeSectionLoaded = new RecordingActiveSectionLoadedListener();
        page.graph.foliateReaderRepositoryImpl.setDocumentLoadedListener(documentLoaded);
        page.graph.foliateReaderRepositoryImpl.setActiveSectionLoadedListener(activeSectionLoaded);

        page.loadSectionIn(page.views[1], page.createSectionDocument(), 1);

        expect(documentLoaded.heard).toHaveLength(1);
        expect(activeSectionLoaded.heard).toEqual([]);
    });

    it('the bridge keeps no list of listeners to add to', () => {
        expect('addListener' in page.graph.foliateReaderRepositoryImpl).toBe(false);
    });
});
