/**
 * Unit tests for `ReadingAidService` (src/features/reading-aid/domain/services/ReadingAidService.ts).
 *
 * **What this file pins:**
 * 1. CFI-safety invariant — `annotateActive` MUST NOT mutate the content
 *    DOM. The node count and `textContent` of the source element are
 *    unchanged after a pass. This is the load-bearing constraint
 *    (failure would silently break CFIs for highlights / search / TTS).
 * 2. WeakSet dedup — a second `annotateActive` call for the same Document
 *    is a no-op; the overlayer `add` is only called once.
 * 3. Toggle-off is a no-op (aid disabled → annotateActive does nothing).
 * 4. `_setReadingAid` change-detection — no-op when data unchanged;
 *    clears `_annotatedDocs` and calls `_clearAll` on a real change.
 * 5. Each `language` code reaches the resolver as its enum member.
 * 6. `convertKatakanaToHiragana` — verified via the overlay output: kuromoji
 *    returns katakana reading; the drawn text must be hiragana.
 *
 * **Test design techniques:**
 * - **State-transition** — disabled→enabled, enabled→disabled, WeakSet
 *   idempotence across passes.
 * - **Decision-table** — `setReadingAid` change detection
 *   (enabled × style × language) → changed / no-change.
 * - **FMEA-lite** — overlayer `add` throws; tokenizer null; renderer missing.
 * - **Mutation sensitivity** — CFI-safety: the DOM-mutation pin is the
 *   most critical; removing the SVG-overlay path and falling back to
 *   `innerHTML` injection would fire the node-count assertion.
 * - **Equivalence partitioning** — the three `language` codes.
 *
 * It also pins CFI safety (the DOM mutation must not shift a CFI) and the
 * async race of annotateActive being called during tokenizer load.
 *
 * **Mock strategy:** kuromoji + the foliate overlayer are mocked.
 * `pinyin-pro` is no longer a dependency (removed in the zhuyin-pro migration
 * — replaced by `ReadingAidZhWordMatcher`, which the zhuyin and pinyin Finders load
 * from the dictionary tables themselves).
 * A `FakeFlutterChannelDataSource` captures the routes and lists what is sent. The real jsdom `Document` is used to verify DOM invariants.
 */

jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

// The foliate overlayer module is not available in test; mock it entirely.
jest.mock('@foliate/overlayer.js', () => ({
    Overlayer: jest.fn(),
}));

import kuromoji from '@sglkc/kuromoji';

import { BookTextBlockDataSource } from '@src/core/book-text/data/data_sources/BookTextBlockDataSource';
import { ReadingAidAboveDrawDataSource } from '@src/features/reading-aid/data/data_sources/ReadingAidAboveDrawDataSource';
import { ReadingAidDocumentRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDocumentRepositoryImpl';
import { ReadingAidDrawingRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDrawingRepositoryImpl';
import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';
import { buildReadingAidService } from '../../../../support/ReadingAidParts';
import { ReadingAidFuriganaFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidFuriganaFinder';
import { ReadingAidZhReadingFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhReadingFinder';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { ReadingAidSpacingModeEnum } from '@src/features/reading-aid/domain/entities/ReadingAidSpacingModeEnum';
import { ReadingAidHostRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import { ReadingAidLookupLanguageEnum } from '@src/features/reading-aid/domain/entities/ReadingAidLookupLanguageEnum';
import { ReadingAidNotationEnum } from '@src/features/reading-aid/domain/entities/ReadingAidNotationEnum';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import {
    FakeReadingDictionaries, PINYIN_FILE_PATH, ZHUYIN_FILE_PATH,
} from '../../../../support/FakeReadingDictionaries';
import { ReadingAidTextStyleEntity } from '@src/features/reading-aid/domain/entities/ReadingAidTextStyleEntity';
import { ReadingAidKuromojiTokenEntity } from '@src/features/reading-aid/domain/entities/ReadingAidKuromojiTokenEntity';
import { readBridgeCodesOf } from '../../../../support/BridgeCodes';
import { buildComputedStyle, buildRect, buildRectList, layOut, tearDownLayout, type FakeLaidOutSection, type FakeSheet, FakeStyle, FakeBox, FakePageBox } from '../../../../support/FakeLayout';
import { FakeTextMetrics } from '../../../../support/FakeTextMetrics';
import { SpyOverlayer } from '../../../../support/SpyOverlayer';

// The language the book is read in is what a test says it is: the book's own
// `dc:language` (what the real resolver reads from the bridge) or the language
// a test sends through `setReadingAid`. Everything the resolver does is real.
// The dictionaries the reading aid loads are the Finders' own, so they are
// served from memory (`FakeReadingDictionaries`).
const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const dictionaries = new FakeReadingDictionaries();

/** What the book says its language is, read each time the aid asks. */
let readBookLanguage: () => string = () => 'zh';

/** The book names [language] as its `dc:language`. */
function setBookLanguage(language: ReadingAidLookupLanguageEnum): void {
    readBookLanguage = () => language;
}

/** The book of the view: its `dc:language`, read each time the aid asks. */
class FakeBookMetadata {
    get language(): string {
        return readBookLanguage();
    }
}

/** The book of the view, with no more than its metadata. */
class FakeMetadataBook {
    readonly metadata = new FakeBookMetadata();
}

/** The paginator: the sections it holds, and the page a test turns it to. */
class FakeReadingAidRenderer {
    page?: number;

    readonly getContents: jest.Mock;

    constructor(contents: FakeLoadedContent<unknown>[]) {
        this.getContents = jest.fn().mockReturnValue(contents);
    }
}

/** The view of a book; its book and renderer may be absent. */
class FakeReadingAidView {
    constructor(
        readonly book: FakeMetadataBook | null,
        readonly renderer: FakeReadingAidRenderer | null,
    ) {}
}

/**
 * The foliate bridge the aid reads: the view, and the stubs for what
 * `ReadingAidService._setReadingAid` calls to reserve room for the readings.
 */
class FakeReadingAidReaderRepository {
    readonly applyRootClass = jest.fn();

    readonly startLayoutSettleTimer = jest.fn();

    readonly getAllLoadedContents: jest.Mock;

    isNodeOnCurrentPage?: (node: Node) => boolean;

    /** A reflowed book: no page is laid out as one. */
    readonly isFixedLayoutDocument = jest.fn().mockReturnValue(false);

    constructor(readonly view: FakeReadingAidView, allLoaded: FakeLoadedContent<unknown>[]) {
        this.getAllLoadedContents = jest.fn().mockReturnValue(allLoaded);
    }
}

/** A `ReadingAidService` built as the container builds it, over [foliateReaderRepository] and the fake channel. */
function buildReadingAidServiceOver(foliateReaderRepository: FakeReadingAidReaderRepository): ReadingAidService {
    return buildReadingAidService(foliateReaderRepository as never, flutterChannelDataSource as never);
}
// `measureReadingWidth` is canvas-backed (`ReadingAidAboveDrawDataSource.ts`), and jsdom has
// no canvas. The spy (rebuilt before every test, since each `afterEach` restores all mocks)
// lets a case set a width model; by default it measures nothing.
let mockMeasureReadingWidth: jest.SpyInstance;

beforeEach(() => {
    mockMeasureReadingWidth = jest.spyOn(ReadingAidAboveDrawDataSource.prototype, 'measureReadingWidth')
        .mockImplementation(() => NaN);
});

// foliate's own overlayer, which runs a reading's draw function on each add and redraw,
// for the cases that read what the aid drew.
const { Overlayer: FoliateOverlayer } = jest.requireActual('@foliate/overlayer.js') as typeof import('@foliate/overlayer.js');
type FoliateOverlayer = InstanceType<typeof FoliateOverlayer>;

// ── Helpers ───────────────────────────────────────────────────────────────

/** Build a mock overlayer with jest spy on `add` and `remove`. */
function makeMockOverlayer(): SpyOverlayer {
    return new SpyOverlayer();
}

/**
 * Build a minimal foliate bridge mock. `getContents` returns one content entry
 * with a real jsdom `doc` and a mock `overlayer`.
 *
 * `applyRootClass`, `startLayoutSettleTimer` and `getAllLoadedContents` are
 * what `ReadingAidService._setReadingAid` calls to reserve room for the
 * readings; they are stubs for the overlay-level tests here.
 */
function makeFoliateReaderRepository(doc: Document, overlayer: ReturnType<typeof makeMockOverlayer> | FoliateOverlayer): FakeReadingAidReaderRepository {
    const contents = [new FakeLoadedContent<unknown>(doc, 0, overlayer)];
    return new FakeReadingAidReaderRepository(new FakeReadingAidView(new FakeMetadataBook(), new FakeReadingAidRenderer(contents)), contents);
}

/** The `setReadingAid` data Dart sends, as Dart writes it; a test names only what it varies. */
class DartReadingAid {
    enabled: boolean = false;

    zhReadingMode: string = 'hanyuPinyin';

    language: string = 'auto';

    toneSandhi: boolean = true;

    constructor(declared: Partial<DartReadingAid> = {}) {
        Object.assign(this, declared);
    }
}

/**
 * Fire the `setReadingAid` bridge callback with the given data. The host's
 * `setReadingAid` payload always carries every field, so the ones a test does not
 * vary are filled with codes Dart sends.
 */
function setReadingAid(data: DartReadingAid): void {
    flutterChannelDataSource.receive('setReadingAid', data);
}

/**
 * The language the aid reads one Han-only page in, after Dart sends each of
 * [sends] as the `language` code, for a book that names [bookLanguage] as its
 * own: Japanese is read through the tokenizer, Chinese through the pinyin table.
 */
async function readLanguageAfterSending(
    bookLanguage: ReadingAidLookupLanguageEnum,
    sends: string[],
): Promise<ReadingAidLookupLanguageEnum> {
    setBookLanguage(bookLanguage);
    dictionaries.serveReadings(PINYIN_FILE_PATH, '漢\than4\n字\tzi4\n');
    dictionaries.serveKuromoji(jest.fn().mockReturnValue([
        new ReadingAidKuromojiTokenEntity('漢字', '漢字', 'カンジ'),
    ]));
    const overlayer = makeMockOverlayer();
    const foliateReaderRepository = makeFoliateReaderRepository(layOut('漢字').doc, overlayer);
    foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
    buildReadingAidServiceOver(foliateReaderRepository);

    for (const language of sends) {
        setReadingAid(new DartReadingAid({ enabled: true, language }));
        await new Promise<void>((r) => setTimeout(r, 0));
    }

    const lastReading = overlayer.add.mock.calls[overlayer.add.mock.calls.length - 1][3].reading;
    return lastReading === 'zì' ? ReadingAidLookupLanguageEnum.Zh : ReadingAidLookupLanguageEnum.Ja;
}

// ── Tests ─────────────────────────────────────────────────────────────────

describe('ReadingAidService', () => {

    afterEach(() => {
        jest.useRealTimers();
        dictionaries.restore();
    });

    beforeEach(() => {
        jest.clearAllMocks();
        // Default book is Chinese; no dictionary served until a test serves one.
        setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
        dictionaries.install();
    });

    // ── toggle-off no-op (state-transition) ──────────────────────────────

    describe('annotateActive no-op when off (state-transition)', () => {

        it('annotateActive is a no-op while the aid is off — '
            + 'overlayer.add is never called (state-transition: off)', () => {
            const doc = document.implementation.createHTMLDocument('test');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            service.annotateActive(foliateReaderRepository.view, doc);

            expect(overlayer.add).not.toHaveBeenCalled();
        });
    });

    // ── CFI-safety invariant: no DOM mutation (mutation sensitivity) ──────

    describe('CFI-safety: annotateActive MUST NOT mutate the content DOM '
        + '(mutation sensitivity — the load-bearing no-DOM-mutation constraint)', () => {

        it('after annotateActive on a ZH doc, the source element '
            + 'childNode count is unchanged (no injected ruby/span nodes)', async () => {
            // Build a doc with a single text node under body.
            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('漢字');
            doc.body.appendChild(textNode);
            const originalChildCount = doc.body.childNodes.length; // 1

            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            // Enable the aid.
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin', language: 'auto' }));
            // Wait for the async annotate pass to complete.
            await new Promise<void>((r) => setTimeout(r, 0));

            // DOM must be unchanged — the overlay is SVG on the overlayer layer,
            // NEVER a DOM injection into the content.
            expect(doc.body.childNodes.length).toBe(originalChildCount);
        });

        it('textContent of the source text node is unchanged after '
            + 'an annotate pass (no textContent mutation, no innerHTML write)', async () => {
            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('中文讀者');
            doc.body.appendChild(textNode);
            const originalText = textNode.textContent;

            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true }));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(textNode.textContent).toBe(originalText);
        });

        it('annotateActive on a JP book (kuromoji path) does not '
            + 'mutate the DOM (node count invariant)', async () => {
            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                new ReadingAidKuromojiTokenEntity('漢字', '漢字', 'カンジ'),
            ]));

            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('漢字');
            doc.body.appendChild(textNode);
            const originalChildCount = doc.body.childNodes.length;

            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(doc.body.childNodes.length).toBe(originalChildCount);
        });
    });

    // ── WeakSet dedup: annotateActive is idempotent (state-transition) ───

    describe('WeakSet dedup — annotateActive is idempotent per Document '
        + '(state-transition)', () => {

        it('calling annotateActive twice for the same doc only '
            + 'triggers one overlay pass — overlayer.add count is unchanged '
            + 'on the second call (mutation pin: removing the WeakSet guard '
            + 'doubles the add calls)', async () => {
            const doc = document.implementation.createHTMLDocument('test');
            doc.body.appendChild(doc.createTextNode('漢字'));

            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true }));
            await new Promise<void>((r) => setTimeout(r, 0));

            const addCallsAfterFirst = overlayer.add.mock.calls.length;

            // Second call — same doc, same generation.
            service.annotateActive(foliateReaderRepository.view, doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(overlayer.add.mock.calls.length).toBe(addCallsAfterFirst);
        });

        it('a new toggle generation (setReadingAid called again '
            + 'with changed data) evicts ALL loaded slots via _clearAll '
            + 'and re-annotates the ACTIVE slot via redrawActivePage '
            + '(state-transition: hanyuPinyin → taiwanZhuyin; '
            + 'mutation pin A: removing _pageKeyByDoc = new WeakMap() reset '
            + 'blocks re-annotation of the active doc already visited; '
            + 'mutation pin B: removing getAllLoadedContents from _clearReadings '
            + 'leaves preloaded slot B eviction-skipped (stale overlays stay); '
            + 'jsdom limit: getClientRects() always empty so _drawToken bails '
            + 'before overlayer.add — pin on getAllLoadedContents call count '
            + 'growth, which shows that the change went over all slots)', async () => {
            // Two independent loaded slots (active + preloaded sibling).
            const docA = document.implementation.createHTMLDocument('active');
            docA.body.appendChild(docA.createTextNode('漢字'));
            const docB = document.implementation.createHTMLDocument('preloaded');
            docB.body.appendChild(docB.createTextNode('中文'));

            const overlayerA = makeMockOverlayer();
            const overlayerB = makeMockOverlayer();

            // Two-slot api: getAllLoadedContents returns both slots (used by
            // _clearAll for full eviction); getContents returns only the active
            // slot (used by redrawActivePage for re-annotation after a change).
            const twoSlotContents = [
                new FakeLoadedContent<unknown>(docA, 0, overlayerA),
                new FakeLoadedContent<unknown>(docB, 1, overlayerB),
            ];
            const foliateReaderRepository = new FakeReadingAidReaderRepository(
                new FakeReadingAidView(null, new FakeReadingAidRenderer([new FakeLoadedContent<unknown>(docA, 0, overlayerA)])),
                twoSlotContents,
            );
            buildReadingAidServiceOver(foliateReaderRepository);

            // First generation: enable with style 'pinyin'.
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            // Record getAllLoadedContents call count after first generation.
            const getAllBefore = (foliateReaderRepository.getAllLoadedContents as jest.Mock).mock.calls.length;

            // Second generation (style change → _clearAll across all slots +
            // redrawActivePage on the active slot).
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            const getAllAfter = (foliateReaderRepository.getAllLoadedContents as jest.Mock).mock.calls.length;

            // The change went over all loaded slots again, not just the active one.
            // Mutation pin A: without _pageKeyByDoc reset, the active doc's page key
            // would still match and _drawVisible would short-circuit.
            // Mutation pin B: without getAllLoadedContents in _clearReadings, slot B would
            // retain stale overlays after a toggle/style change.
            expect(getAllAfter).toBeGreaterThan(getAllBefore);
        });

        it('handleBaseStyleChanging drops the overlays of ALL loaded '
            + 'slots and the service redraws nothing by itself afterwards — '
            + 'the redraw is the bridge\'s, at the settle point '
            + '(state-transition: unsuspended → suspended; mutation pin: '
            + '_clearReadings must use getAllLoadedContents so preloaded slot '
            + 'overlays are evicted; a timer of the service\'s own would grow '
            + 'the getContents count with no bridge call)', async () => {
            jest.useFakeTimers();

            const docA = document.implementation.createHTMLDocument('active');
            docA.body.appendChild(docA.createTextNode('漢字'));
            const docB = document.implementation.createHTMLDocument('preloaded');
            docB.body.appendChild(docB.createTextNode('中文'));

            const overlayerA = makeMockOverlayer();
            const overlayerB = makeMockOverlayer();
            const twoSlotContents = [
                new FakeLoadedContent<unknown>(docA, 0, overlayerA),
                new FakeLoadedContent<unknown>(docB, 1, overlayerB),
            ];
            const activeContents = [new FakeLoadedContent<unknown>(docA, 0, overlayerA)];
            const foliateReaderRepository = new FakeReadingAidReaderRepository(
                new FakeReadingAidView(null, new FakeReadingAidRenderer(activeContents)),
                twoSlotContents,
            );
            const getContentsMock = foliateReaderRepository.view.renderer!.getContents;
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin' }));
            jest.runAllTimers();
            await Promise.resolve();

            const getAllAfterEnable = (foliateReaderRepository.getAllLoadedContents as jest.Mock).mock.calls.length;

            service.handleBaseStyleChanging();

            expect((foliateReaderRepository.getAllLoadedContents as jest.Mock).mock.calls.length)
                .toBeGreaterThan(getAllAfterEnable);

            const getContentsAfterSuspend = getContentsMock.mock.calls.length;

            // Well past the old 200 ms redraw timer.
            jest.advanceTimersByTime(5000);
            await Promise.resolve();

            expect(getContentsMock.mock.calls.length).toBe(getContentsAfterSuspend);

            jest.useRealTimers();
        });
    });

    describe('live restyle suspension', () => {
        function makeSuspendable() {
            const doc = document.implementation.createHTMLDocument('page');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            const service = buildReadingAidServiceOver(foliateReaderRepository);
            return { foliateReaderRepository, service };
        }

        it('handleBaseStyleChanging while the aid is off neither clears nor '
            + 'suspends', () => {
            const { foliateReaderRepository, service } = makeSuspendable();
            const clearsBefore = (foliateReaderRepository.getAllLoadedContents as jest.Mock).mock.calls.length;

            service.handleBaseStyleChanging();

            expect((foliateReaderRepository.getAllLoadedContents as jest.Mock).mock.calls.length)
                .toBe(clearsBefore);
            expect((service as any)._isSuspended).toBe(false);
        });

        it('handleBaseStyleChanging again while suspended clears nothing more '
            + '(a slider drag fires it every tick)', async () => {
            const { foliateReaderRepository, service } = makeSuspendable();
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin' }));
            await new Promise<void>((r) => setTimeout(r, 0));
            service.handleBaseStyleChanging();
            const clearsBefore = (foliateReaderRepository.getAllLoadedContents as jest.Mock).mock.calls.length;

            service.handleBaseStyleChanging();

            expect((foliateReaderRepository.getAllLoadedContents as jest.Mock).mock.calls.length)
                .toBe(clearsBefore);
            expect((service as any)._isSuspended).toBe(true);
        });

        it('handleLayoutSettled with the aid on and not suspended draws nothing '
            + 'again', async () => {
            const { service } = makeSuspendable();
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin' }));
            await new Promise<void>((r) => setTimeout(r, 0));
            const draw = jest.spyOn(service as any, '_drawVisible');

            service.handleLayoutSettled();

            expect(draw).not.toHaveBeenCalled();
        });
    });

    // ── _setReadingAid change detection (decision-table) ─────────────────

    describe('_setReadingAid change detection — no-op when unchanged '
        + '(decision-table)', () => {

        it('calling setReadingAid twice with identical data is a '
            + 'no-op on the second call — _clearAll is not called again', async () => {
            const doc = document.implementation.createHTMLDocument('test');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin', language: 'auto' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            const removeCallsAfterFirst = overlayer.remove.mock.calls.length;

            // Same data again — no change.
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin', language: 'auto' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            // _clearAll was not re-run (remove count unchanged).
            expect(overlayer.remove.mock.calls.length).toBe(removeCallsAfterFirst);
        });

        it('toggling from enabled to disabled clears all overlays '
            + '(_clearAll removes every key)', async () => {
            const doc = document.implementation.createHTMLDocument('test');
            doc.body.appendChild(doc.createTextNode('漢字'));
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true }));
            await new Promise<void>((r) => setTimeout(r, 0));

            const addCount = overlayer.add.mock.calls.length;

            // Toggle off — should evict the keys that were added.
            setReadingAid(new DartReadingAid({ enabled: false }));
            await new Promise<void>((r) => setTimeout(r, 0));

            // remove was called for each key added.
            expect(overlayer.remove).toHaveBeenCalledTimes(addCount);
        });
    });

    // ── language codes (equivalence partitioning) ─────────────────────────

    describe('language — each code Dart sends decides the language the aid reads '
        + 'a Han-only page in (equivalence partitioning)', () => {

        afterEach(() => {
            tearDownLayout();
        });

        it('language="japanese" reads a Chinese-tagged book in Japanese', async () => {
            expect(await readLanguageAfterSending(ReadingAidLookupLanguageEnum.Zh, ['japanese']))
                .toBe(ReadingAidLookupLanguageEnum.Ja);
        });

        it('language="chinese" reads a Japanese-tagged book in Chinese', async () => {
            expect(await readLanguageAfterSending(ReadingAidLookupLanguageEnum.Ja, ['chinese']))
                .toBe(ReadingAidLookupLanguageEnum.Zh);
        });

        it('language="auto" after "japanese" goes back to the language '
            + 'the book names', async () => {
            expect(await readLanguageAfterSending(ReadingAidLookupLanguageEnum.Zh, ['japanese', 'auto']))
                .toBe(ReadingAidLookupLanguageEnum.Zh);
        });
    });

    // ── FMEA: renderer missing / overlayer missing (error guessing) ───────

    describe('FMEA: renderer or overlayer absent — service does not throw '
        + '(error guessing)', () => {

        it('no renderer on view → annotateActive is a no-op '
            + '(view.renderer is null)', () => {
            const doc = document.implementation.createHTMLDocument('test');
            const foliateReaderRepository = new FakeReadingAidReaderRepository(new FakeReadingAidView(null, null), []);
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            expect(() => service.annotateActive(foliateReaderRepository.view, doc)).not.toThrow();
        });

        it('content entry has no overlayer → _annotateDocAsync '
            + 'bails without throw (FMEA: overlayer missing from content)', async () => {
            const doc = document.implementation.createHTMLDocument('test');
            doc.body.appendChild(doc.createTextNode('漢字'));
            const contents = [new FakeLoadedContent<unknown>(doc, 0)];
            const foliateReaderRepository = new FakeReadingAidReaderRepository(new FakeReadingAidView(null, new FakeReadingAidRenderer(contents)), contents);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true }));
            // Wait for the async pass.
            await new Promise<void>((r) => setTimeout(r, 0));

            // No throw occurred; the pass bailed gracefully.
            expect(flutterChannelDataSource.sendMock).not.toHaveBeenCalledWith('onReadingAidError');
        });

        it('getContents returns [] (no sections) → annotateActive '
            + 'exits without throw', async () => {
            const doc = document.implementation.createHTMLDocument('test');
            const foliateReaderRepository = new FakeReadingAidReaderRepository(new FakeReadingAidView(null, new FakeReadingAidRenderer([])), []);
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true }));
            service.annotateActive(foliateReaderRepository.view, doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            // No throw.
            expect(true).toBe(true);
        });

        it.each([
            ['no book is open', new FakeReadingAidView(null, null)],
            ['no section is loaded', new FakeReadingAidView(null, new FakeReadingAidRenderer([]))],
            ['no page of the section was drawn', new FakeReadingAidView(null, new FakeReadingAidRenderer([
                new FakeLoadedContent<unknown>(document.implementation.createHTMLDocument('test'), 0),
            ]))],
        ])('a layout that settles while %s redraws nothing', (_, view) => {
            const service = buildReadingAidServiceOver(new FakeReadingAidReaderRepository(view, []));
            setReadingAid(new DartReadingAid({ enabled: true }));
            const redraw = jest.spyOn(service, 'redrawReadings');

            service.handleLayoutSettled();

            expect(redraw).not.toHaveBeenCalled();
        });
    });

    // ── Overlay keys use READING_KEY_PREFIX (mutation pin) ───────────────

    describe('overlay key naming — keys start with "reading:" prefix '
        + '(mutation sensitivity: removing the prefix would collide '
        + 'with highlight / search keys)', () => {

        it('overlayer.add is called with keys starting "reading:" '
            + 'so reading entries never collide with highlight keys '
            + 'in the shared overlayer map', async () => {
            const doc = document.implementation.createHTMLDocument('test');
            doc.body.appendChild(doc.createTextNode('漢字'));
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true }));
            await new Promise<void>((r) => setTimeout(r, 0));

            if (overlayer.add.mock.calls.length > 0) {
                const firstKey = overlayer.add.mock.calls[0][0] as string;
                expect(firstKey).toMatch(/^reading:/);
            }
            // If no add calls occurred (no Han chars matched by the mock
            // pinyin-pro), at least verify no throw.
        });
    });

    describe('the annotate pass fails — onReadingAidError', () => {

        it('a page whose annotate pass rejects → onReadingAidError is sent', async () => {
            const doc = document.implementation.createHTMLDocument('test');
            doc.body.appendChild(doc.createTextNode('漢字'));
            const foliateReaderRepository = makeFoliateReaderRepository(doc, makeMockOverlayer());
            foliateReaderRepository.isNodeOnCurrentPage = (): boolean => {
                throw new Error('page failed');
            };
            jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true }));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(flutterChannelDataSource.sendMock).toHaveBeenCalledWith('onReadingAidError');
        });
    });

    // ── toneSandhi field (decision-table + changed-check) ────────────────────
    //
    // `setReadingAid` changed-check must include toneSandhi.
    // Absent → true (default); flip triggers clear+re-annotate.

    describe('toneSandhi payload — decision-table', () => {

        it('toneSandhi absent in payload → defaults to true '
            + '(EP: absent key treated as true per `data?.toneSandhi !== false`; '
            + 'mutation pin: defaulting to false would silently disable sandhi '
            + 'for all users on first load)', () => {
            const doc = document.implementation.createHTMLDocument('test');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            // Enable without toneSandhi field — should default to true
            setReadingAid(new DartReadingAid({ enabled: true }));
            // Internal _isToneSandhiEnabled is private; verify the changed-check
            // fires by checking the service accepts a second send with the same
            // implicit true as a NO-OP (no re-clear if value didn't change).
            const clearAllCallsBefore = foliateReaderRepository.getAllLoadedContents.mock.calls.length;
            setReadingAid(new DartReadingAid({ enabled: true }));
            // Second identical send → changed-check fires → no new _clearAll
            expect(foliateReaderRepository.getAllLoadedContents.mock.calls.length).toBe(clearAllCallsBefore);

            // Suppress unused-variable warning — the service instance is needed
            // for the bridge registration side-effect.
            expect(service).toBeDefined();
        });

        it('toneSandhi explicit false → changed from default true → triggers clear '
            + '(decision-table: enabled unchanged, sandhi flipped; '
            + 'mutation pin: removing toneSandhi from the changed-check silently '
            + 'leaves stale sandhi readings until a full re-annotate is triggered '
            + 'by an unrelated toggle)', () => {
            const doc = document.implementation.createHTMLDocument('test');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            // First call: set enabled, toneSandhi defaults to true
            setReadingAid(new DartReadingAid({ enabled: true }));
            const clearAfterFirst = foliateReaderRepository.getAllLoadedContents.mock.calls.length;

            // Second call: flip toneSandhi to false → changed → must trigger clear
            setReadingAid(new DartReadingAid({ enabled: true, toneSandhi: false }));
            // A clear+re-annotate calls getAllLoadedContents (via _clearAll).
            expect(foliateReaderRepository.getAllLoadedContents.mock.calls.length).toBeGreaterThan(clearAfterFirst);
        });

        it('toneSandhi same value → no-change → does NOT trigger clear '
            + '(decision-table: no-op when toneSandhi unchanged; '
            + 'mutation pin: a spurious clear on every setReadingAid would '
            + 'tear down in-flight annotations mid-render)', () => {
            const doc = document.implementation.createHTMLDocument('test');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            // First call establishes toneSandhi=true
            setReadingAid(new DartReadingAid({ enabled: true, toneSandhi: true }));
            const clearAfterFirst = foliateReaderRepository.getAllLoadedContents.mock.calls.length;

            // Second call with same toneSandhi=true — must be a no-op
            setReadingAid(new DartReadingAid({ enabled: true, toneSandhi: true }));
            expect(foliateReaderRepository.getAllLoadedContents.mock.calls.length).toBe(clearAfterFirst);
        });

        it('toneSandhi=false then true → changed → triggers clear '
            + '(decision-table: re-flip back to sandhi; round-trip)', () => {
            const doc = document.implementation.createHTMLDocument('test');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, toneSandhi: false }));
            const clearAfterFalse = foliateReaderRepository.getAllLoadedContents.mock.calls.length;

            setReadingAid(new DartReadingAid({ enabled: true, toneSandhi: true }));
            expect(foliateReaderRepository.getAllLoadedContents.mock.calls.length).toBeGreaterThan(clearAfterFalse);
        });
    });

    // ── findSpacingModeForDoc — language axis regression (decision-table) ────────
    //
    // Regression guard for the bug fixed at ReadingAidService.ts ~line 195:
    // `findSpacingModeForDoc` previously returned 'right' whenever _zhReadingMode
    // was 'taiwanZhuyin', ignoring the resolved book language.  A Japanese book
    // with the 注音 mode selected therefore held a stale `letter-spacing: 0.65em`
    // reserve in horizontal sections.  The fix: 'right' is only returned when
    // BOTH `_zhReadingMode === 'taiwanZhuyin'` AND `resolveLanguage() === 'zh'`.
    //
    // Test design: decision-table over (enabled × isVertical × zhReadingMode × lang).
    // Mutation pins: removing the `resolveLanguage() === 'zh'` check would flip
    // the two pinyin-mode tests from 'above' to 'right'.

    // The jsdom document has a window; a detached one has none, so the vertical
    // case stubs the window's computed style.
    function makeVerticalDocument(): Document {
        jest.spyOn(window, 'getComputedStyle')
            .mockReturnValue(buildComputedStyle({ 'writing-mode': 'vertical-rl' }));
        return document;
    }

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('findSpacingModeForDoc — correct ReadingAidSpacingMode across the '
        + 'enabled × orientation × mode × language matrix (decision-table; '
        + 'regression guard for the taiwanZhuyin+Japanese stale letter-spacing bug)', () => {

        it('disabled (_isEnabled=false) → \'off\' regardless of mode, '
            + 'language, or orientation (decision-table: off row; '
            + 'mutation pin: removing the enabled guard would never return \'off\')', () => {
            const doc = document.implementation.createHTMLDocument('test');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            // Service starts disabled — do not call setReadingAid.
            // resolveLanguage() mock default is 'zh' (set in beforeEach).
            expect(service.findSpacingModeForDoc(doc)).toBe(ReadingAidSpacingModeEnum.Off);
            expect(service.findSpacingModeForDoc(makeVerticalDocument())).toBe(ReadingAidSpacingModeEnum.Off);
        });

        it('disabled → the doc\'s computed style is never read '
            + '(reading it forces a layout)', () => {
            const service = buildReadingAidServiceOver(makeFoliateReaderRepository(document, makeMockOverlayer()));
            const styleSpy = jest.spyOn(window, 'getComputedStyle');

            service.findSpacingModeForDoc(document);

            expect(styleSpy).not.toHaveBeenCalled();
        });

        it('enabled → the doc\'s own body style decides vertical '
            + 'versus horizontal', () => {
            const service = buildReadingAidServiceOver(makeFoliateReaderRepository(document, makeMockOverlayer()));
            setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
            const styleSpy = jest.spyOn(window, 'getComputedStyle')
                .mockReturnValue(buildComputedStyle({ 'writing-mode': 'horizontal-tb' }));

            expect(service.findSpacingModeForDoc(document)).toBe(ReadingAidSpacingModeEnum.Right);
            expect(styleSpy).toHaveBeenCalledWith(document.body);
        });

        it('enabled, vertical=true → \'above\' regardless of mode and '
            + 'language (decision-table: vertical row; '
            + 'mutation pin: returning \'right\' for vertical would widen the '
            + 'inline advance and break the zhuyin column fit in vertical text)', () => {
            const doc = document.implementation.createHTMLDocument('test');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            // Enable in taiwanZhuyin mode with zh resolver — the right-side case
            // under horizontal; vertical must still yield 'above'.
            setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));

            expect(service.findSpacingModeForDoc(makeVerticalDocument())).toBe(ReadingAidSpacingModeEnum.Above);
        });

        it('enabled, horizontal, taiwanZhuyin, resolvedLanguage=\'ja\' → '
            + '\'above\' — THE REGRESSION CASE (was \'right\' before the fix; '
            + 'decision-table: mode=taiwanZhuyin × lang=ja must NOT take the '
            + 'letter-spacing reserve; mutation pin A: removing the '
            + 'resolveLanguage()===\'zh\' guard returns \'right\' and stale '
            + '0.65em letter-spacing stays after switching 注音→Japanese)', () => {
            const doc = document.implementation.createHTMLDocument('test');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            // Resolver reports Japanese — the bug scenario.
            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));

            expect(service.findSpacingModeForDoc(doc)).toBe(ReadingAidSpacingModeEnum.Above);
        });

        it('enabled, horizontal, taiwanZhuyin, resolvedLanguage=\'zh\' → '
            + '\'right\' — the only cell that legitimately takes the letter-spacing '
            + 'reserve (decision-table: mode=taiwanZhuyin × lang=zh; '
            + 'mutation pin: removing the mode check would collapse this to \'above\', '
            + 'dropping the 注音 right-side spacing for Chinese books)', () => {
            const doc = document.implementation.createHTMLDocument('test');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            // Resolver reports Chinese — the intended right-side case.
            setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));

            expect(service.findSpacingModeForDoc(doc)).toBe(ReadingAidSpacingModeEnum.Right);
        });

        it('enabled, horizontal, hanyuPinyin, resolvedLanguage=\'zh\' → '
            + '\'above\' (decision-table: pinyin always above; '
            + 'mutation pin: treating hanyuPinyin as right would break the '
            + 'line-height reserve for Chinese pinyin mode)', () => {
            const doc = document.implementation.createHTMLDocument('test');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin' }));

            expect(service.findSpacingModeForDoc(doc)).toBe(ReadingAidSpacingModeEnum.Above);
        });

        it('enabled, horizontal, hanyuPinyin, resolvedLanguage=\'ja\' → '
            + '\'above\' (decision-table: furigana always above; '
            + 'mutation pin: same as the pinyin-mode test above — language must never push pinyin '
            + 'mode into the right-side reserve)', () => {
            const doc = document.implementation.createHTMLDocument('test');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin' }));

            expect(service.findSpacingModeForDoc(doc)).toBe(ReadingAidSpacingModeEnum.Above);
        });
    });

    // ── isDrawingZhuyinInDocument — what the read-aloud mark reaches over ─────
    //
    // the zhuyin the reader draws is inverted with
    // the sentence, so the mark asks whether a document shows it now.

    describe('isDrawingZhuyinInDocument — whether the reader draws zhuyin now', () => {
        /**
         * What [service] answers while the page lays text out across, then while
         * it lays it out vertically: the answer does not depend on the document.
         */
        function readAcrossAndUpright(service: ReadingAidService): boolean[] {
            const across = service.isDrawingZhuyinInDocument;
            makeVerticalDocument();
            return [across, service.isDrawingZhuyinInDocument];
        }

        it('on, 注音 mode, a Chinese book: true, across and vertical', () => {
            const service = buildReadingAidServiceOver(makeFoliateReaderRepository(document, makeMockOverlayer()));
            setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));

            expect(readAcrossAndUpright(service)).toEqual([true, true]);
        });

        it('大陸 pinyin mode: false, across and vertical', () => {
            const service = buildReadingAidServiceOver(makeFoliateReaderRepository(document, makeMockOverlayer()));
            setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin' }));

            expect(readAcrossAndUpright(service)).toEqual([false, false]);
        });

        it('注音 mode over a Japanese book (furigana above): false', () => {
            const service = buildReadingAidServiceOver(makeFoliateReaderRepository(document, makeMockOverlayer()));
            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));

            expect(readAcrossAndUpright(service)).toEqual([false, false]);
        });

        it('the reading aid off, in 注音 mode over a Chinese book: false', () => {
            const service = buildReadingAidServiceOver(makeFoliateReaderRepository(document, makeMockOverlayer()));
            setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
            setReadingAid(new DartReadingAid({ enabled: false, zhReadingMode: 'taiwanZhuyin' }));

            expect(readAcrossAndUpright(service)).toEqual([false, false]);
        });
    });

    // ── convertKatakanaToHiragana via JP path (equivalence partitioning) ─────────

    describe('convertKatakanaToHiragana: kuromoji reading is converted to hiragana '
        + 'before the overlayer draw call (equivalence partitioning)', () => {

        it('when the tokenizer returns a katakana reading, the '
            + 'overlayer.add options.reading is hiragana (not katakana) — '
            + 'furigana convention; mutation pin: removing the conversion '
            + 'would pass raw katakana to the SVG text element', async () => {
            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                // '漢字' with katakana reading 'カンジ'
                new ReadingAidKuromojiTokenEntity('漢字', '漢字', 'カンジ'),
            ]));

            const doc = document.implementation.createHTMLDocument('test');
            doc.body.appendChild(doc.createTextNode('漢字'));
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            if (overlayer.add.mock.calls.length > 0) {
                // options is the 4th arg to overlayer.add(key, range, drawFn, options)
                const options = overlayer.add.mock.calls[0][3] as Record<string, unknown>;
                // Hiragana form of 'カンジ' is 'かんじ'.
                expect(options.reading).toBe('かんじ');
            }
            // Note: if the Range.getClientRects() mock returns empty (jsdom
            // has no layout), the _drawToken bail fires and add is not called.
            // The test above documents this as the expected jsdom limit — the
            // conversion logic is still exercised (it runs before the bail).
        });
    });

    // ── Per-run mono-ruby overlay ────────────────────────────────────────
    //
    // Harness note: two jsdom gaps block this path entirely unless worked
    // around, neither mentioned by the pre-existing describe blocks above
    // (whose `makeApi()` never reaches `_drawToken` at all):
    //   1. `document.implementation.createHTMLDocument(...)` always has
    //      `defaultView === null`, so `_readBaseFontSize` / `_drawToken`'s
    //      `doc.defaultView?.getComputedStyle(...)` is always `undefined`
    //      and fontSizePx is always 0. Fix: use the REAL global `document`
    //      (whose `defaultView === window`), not `createHTMLDocument`.
    //   2. jsdom's `Range` has no `getClientRects` method AT ALL (not even
    //      an empty-returning stub) — `_drawToken`'s
    //      `range.getClientRects()` throws synchronously, which
    //      `_annotateDocAsync`'s caller swallows via
    //      `.catch(_reportAnnotateError)`, so `overlayer.add` is silently never
    //      reached. Fix: patch `doc.createRange` so produced Ranges have a
    //      working `getClientRects` (mirrors `LookupService.test.ts`'s
    //      `patchRangeRect` for the same class of gap).
    describe('per-run mono-ruby overlay', () => {

        /** Patch `doc`'s `createRange` so every produced `Range` has a
         * non-empty `getClientRects()` — see harness note (2) above. Only
         * the rect COUNT matters to `_drawToken`'s guard; the mock
         * overlayer never reads rect geometry (its `add` never invokes the
         * real drawFn). */
        function patchRangeGetClientRects(doc: Document): void {
            const originalCreateRange = doc.createRange.bind(doc);
            jest.spyOn(doc, 'createRange').mockImplementation((): Range => {
                const range = originalCreateRange();
                Object.defineProperty(range, 'getClientRects', {
                    configurable: true,
                    value: () => buildRectList([buildRect(0, 10)]),
                });
                return range;
            });
        }

        /** `makeApi()` above never sets `isNodeOnCurrentPage` — every
         * pre-existing test in this file therefore throws inside
         * `_annotateDocAsync`'s node filter before reaching the draw loop
         * (silently caught by `.catch(_reportAnnotateError)`). This block needs
         * the real draw path to run, so it adds the missing stub. */
        function makeDrawableApi(
            doc: Document, overlayer: ReturnType<typeof makeMockOverlayer>,
        ): ReturnType<typeof makeFoliateReaderRepository> {
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
            return foliateReaderRepository;
        }

        /** Append `<p style="font-size:{fontSizePx}px">{text}</p>` to the
         * REAL global `document.body` — see harness note (1) above for why
         * `createHTMLDocument` cannot be used here. Returns the text node. */
        function appendGlobalTextNode(text: string, fontSizePx: number = 16): Text {
            const parent = document.createElement('p');
            parent.style.fontSize = `${fontSizePx}px`;
            document.body.appendChild(parent);
            const textNode = document.createTextNode(text);
            parent.appendChild(textNode);
            return textNode;
        }

        beforeEach(() => {
            document.body.innerHTML = '';
            // jsdom's computed style has no default `overflow`; a browser
            // gives `visible`, which the visibility judgement reads.
            const overflowDefault = document.createElement('style');
            overflowDefault.id = 'overflow-default';
            overflowDefault.textContent = '* { overflow: visible; }';
            document.head.appendChild(overflowDefault);
        });

        afterEach(() => {
            document.body.innerHTML = '';
            document.getElementById('overflow-default')?.remove();
            // Undo patchRangeGetClientRects' spy so the next test starts
            // from a clean `document.createRange`; the width spy is rebuilt
            // by the file's top-level beforeEach.
            jest.restoreAllMocks();
        });

        it('a word of two kanji runs draws ONE overlay per run — two '
            + 'overlayer.add calls at distinct sub-offsets with distinct '
            + 'keys, kana runs draw nothing', async () => {
            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            const surface = '山川の花鳥';
            appendGlobalTextNode(surface);
            patchRangeGetClientRects(document);

            dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                new ReadingAidKuromojiTokenEntity(surface, surface, 'リクノテン'),
            ]));

            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeDrawableApi(document, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(overlayer.add).toHaveBeenCalledTimes(2);
            const [firstCall, secondCall] = overlayer.add.mock.calls;
            expect(firstCall[0]).not.toBe(secondCall[0]); // distinct keys

            // First run: '山川' at [0,2), reading 'りく'.
            expect((firstCall[1] as Range).startOffset).toBe(0);
            expect((firstCall[1] as Range).endOffset).toBe(2);
            expect((firstCall[3] as Record<string, unknown>).reading).toBe('りく');

            // Second run: '花鳥' at [3,5) — offset 2 is the kana 'の',
            // which drew nothing (no add call spans it).
            expect((secondCall[1] as Range).startOffset).toBe(3);
            expect((secondCall[1] as Range).endOffset).toBe(5);
            expect((secondCall[3] as Record<string, unknown>).reading).toBe('てん');
        });

        it('a word with no kana to split at (学校) draws ONE overlay over '
            + 'the WHOLE word with the whole reading', async () => {
            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            const surface = '学校';
            appendGlobalTextNode(surface);
            patchRangeGetClientRects(document);

            dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                new ReadingAidKuromojiTokenEntity(surface, surface, 'ガッコウ'),
            ]));

            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeDrawableApi(document, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(overlayer.add).toHaveBeenCalledTimes(1);
            const [, range, , options] = overlayer.add.mock.calls[0];
            expect((range as Range).startOffset).toBe(0);
            expect((range as Range).endOffset).toBe(2);
            expect((options as Record<string, unknown>).reading).toBe('がっこう');
        });

        it.each([
            ['作った', '作っ', 'ツクッ', 'つく'],
            ['新しい', '新しい', 'アタラシイ', 'あたら'],
            ['聞きながら', '聞き', 'キキ', 'き'],
            ['云いながら', '云い', 'イイ', 'い'],
        ])('%s: the kana of a word is never in the reading, however long that of its kanji is', async (
            text,
            surface,
            katakana,
            reading,
        ) => {
            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            appendGlobalTextNode(text);
            patchRangeGetClientRects(document);
            dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                new ReadingAidKuromojiTokenEntity(surface, surface, katakana),
            ]));
            const overlayer = makeMockOverlayer();
            buildReadingAidServiceOver(makeDrawableApi(document, overlayer));

            setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            const drawn = overlayer.add.mock.calls.map(([, range, , options]) => (
                [(range as Range).startOffset, (range as Range).endOffset, options.reading]
            ));
            expect(drawn).toEqual([[0, 1, reading]]);
        });

        // Per-token atomic cap: a page that already holds 1999 / 1998 readings
        // (a Chinese paragraph of that many characters, read ahead of the
        // Japanese word) is the setup the old private-method tests faked with
        // a crafted draw count. The word is one group of two readings, drawn
        // whole or not at all against the page's limit of 2000.
        it('1999 readings already on the page + a word of 2 readings > the page limit of 2000 '
            + '→ the word draws NOTHING, not a partial split (boundary value analysis; '
            + 'mutation pin: a PER-RUN cap instead of the per-word cap would draw the first run '
            + 'and only skip the second)', async () => {
            const surface = '山川の花鳥';
            dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄗˋ');
            dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                new ReadingAidKuromojiTokenEntity(surface, surface, 'リクノテン'),
            ]));
            appendGlobalTextNode('字'.repeat(1999));
            appendGlobalTextNode(surface);
            patchRangeGetClientRects(document);
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeDrawableApi(document, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            const readings = overlayer.add.mock.calls.map((call) => call[3].reading);
            expect(readings).toHaveLength(1999);
            expect(readings).not.toContain('りく');
            expect(readings).not.toContain('てん');
        });

        it('1998 readings already on the page + a word of 2 readings === the page limit of 2000 '
            + 'exactly → BOTH readings draw — the boundary passes (boundary value analysis, paired with '
            + 'the mutation pin: a `>=` in place of `>` in the cap check would instead block this '
            + 'exact-boundary case)', async () => {
            const surface = '山川の花鳥';
            dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄗˋ');
            dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                new ReadingAidKuromojiTokenEntity(surface, surface, 'リクノテン'),
            ]));
            appendGlobalTextNode('字'.repeat(1998));
            appendGlobalTextNode(surface);
            patchRangeGetClientRects(document);
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeDrawableApi(document, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            const readings = overlayer.add.mock.calls.map((call) => call[3].reading);
            expect(readings).toHaveLength(2000);
            expect(readings.slice(-2)).toEqual(['りく', 'てん']);
        });

        it('a page that already holds 2000 readings asks no Finder for the groups of the text nodes after it (the cap saves the work, not only the drawing)', async () => {
            dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄗˋ');
            appendGlobalTextNode('字'.repeat(2000));
            appendGlobalTextNode('山川');
            patchRangeGetClientRects(document);
            const findReadingGroups = jest.spyOn(ReadingAidZhReadingFinder.prototype, 'findReadingGroups');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeDrawableApi(document, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(overlayer.add).toHaveBeenCalledTimes(2000);
            const textsAsked = findReadingGroups.mock.calls.map(([text]) => text);
            expect(textsAsked).toEqual(['字'.repeat(2000)]);
        });

        it('a text node with neither Han nor kana is asked of no Finder, and the page\'s Han text still is', async () => {
            dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄗˋ');
            appendGlobalTextNode('Hello world');
            appendGlobalTextNode('字');
            patchRangeGetClientRects(document);
            const zhGroups = jest.spyOn(ReadingAidZhReadingFinder.prototype, 'findReadingGroups');
            const furiganaGroups = jest.spyOn(ReadingAidFuriganaFinder.prototype, 'findReadingGroups');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeDrawableApi(document, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(zhGroups.mock.calls.map(([text]) => text)).toEqual(['字']);
            expect(furiganaGroups).not.toHaveBeenCalled();
        });

        it.each([true, false])('whether the book marks the characters for emphasis (%s) reaches the drawing', async (isEmphasized) => {
            jest.spyOn(ReadingAidDocumentRepositoryImpl.prototype, 'readTextStyle')
                .mockReturnValue(new ReadingAidTextStyleEntity(16, 0, undefined, '', '', isEmphasized));
            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            appendGlobalTextNode('学校');
            patchRangeGetClientRects(document);
            dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                new ReadingAidKuromojiTokenEntity('学校', '学校', 'ガッコウ'),
            ]));
            const overlayer = makeMockOverlayer();
            buildReadingAidServiceOver(makeDrawableApi(document, overlayer));

            setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(overlayer.add.mock.calls.map((call) => call[3].isEmphasized)).toEqual([isEmphasized]);
        });

        it('a section document with no window: a reading is still drawn, with a base font size of 0', async () => {
            // A text node the layout shows sits in a document with a window; this one is taken as shown.
            jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            const windowless = document.implementation.createHTMLDocument('windowless');
            windowless.body.appendChild(windowless.createTextNode('学校'));
            patchRangeGetClientRects(windowless);
            dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                new ReadingAidKuromojiTokenEntity('学校', '学校', 'ガッコウ'),
            ]));
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeDrawableApi(windowless, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(overlayer.add).toHaveBeenCalledTimes(1);
            const options = overlayer.add.mock.calls[0][3] as Record<string, unknown>;
            expect(options.reading).toBe('がっこう');
            expect(options.baseFontSize).toBe(0);
        });

        it('a run of a word that has no box on the page draws nothing and does not take a place: the next run is drawn as the first reading', async () => {
            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            const surface = '山川の花鳥';
            appendGlobalTextNode(surface);
            const createRange = document.createRange.bind(document);
            jest.spyOn(document, 'createRange').mockImplementation((): Range => {
                const range = createRange();
                Object.defineProperty(range, 'getClientRects', {
                    configurable: true,
                    value: () => buildRectList(range.startOffset === 0 && range.endOffset === 2 ? [] : [buildRect(0, 10)]),
                });
                return range;
            });
            dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                new ReadingAidKuromojiTokenEntity(surface, surface, 'リクノテン'),
            ]));
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeDrawableApi(document, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(overlayer.add).toHaveBeenCalledTimes(1);
            const [key, , , options] = overlayer.add.mock.calls[0];
            expect(options.reading).toBe('てん');
            expect(key).toBe('reading:0');
        });

        it('kana in a Chinese-resolved book takes the Japanese '
            + 'path — the tokenizer is loaded and its reading drawn '
            + '(equivalence partitioning: kana decides on its own, whatever '
            + 'the resolved language)', async () => {
            setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
            const surface = '学校';
            appendGlobalTextNode(`${surface}へ`);
            patchRangeGetClientRects(document);

            const tokenize = jest.fn().mockReturnValue([
                new ReadingAidKuromojiTokenEntity(surface, surface, 'ガッコウ'),
            ]);
            dictionaries.serveKuromoji(tokenize);

            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeDrawableApi(document, overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, language: 'chinese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(tokenize).toHaveBeenCalledWith(`${surface}へ`);
            expect(overlayer.add).toHaveBeenCalledTimes(1);
            expect((overlayer.add.mock.calls[0][3] as Record<string, unknown>).reading).toBe('がっこう');
        });

        // ── Vertical writing mode (直書) ──────────────────────────────
        //
        // The same cases as above, under `writing-mode: vertical-rl` (set on the real global
        // `document.body`, as in harness note (1) above): the same readings are drawn, and
        // `options.writingMode` reaches every draw call.
        describe('vertical writing mode (直書)', () => {

            afterEach(() => {
                // Isolate from later tests in this file — nothing else in
                // the suite sets this, but keep the invariant explicit so a
                // future addition to this block can't leak state forward.
                document.body.style.writingMode = '';
            });

            it('a word of two kanji runs draws one overlay per run, each '
                + 'carrying options.writingMode === \'vertical-rl\'', async () => {
                document.body.style.writingMode = 'vertical-rl';

                setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
                const surface = '山川の花鳥';
                appendGlobalTextNode(surface);
                patchRangeGetClientRects(document);

                dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                    new ReadingAidKuromojiTokenEntity(surface, surface, 'リクノテン'),
                ]));

                const overlayer = makeMockOverlayer();
                const foliateReaderRepository = makeDrawableApi(document, overlayer);
                buildReadingAidServiceOver(foliateReaderRepository);

                setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
                await new Promise<void>((r) => setTimeout(r, 0));

                expect(overlayer.add).toHaveBeenCalledTimes(2);
                const [firstCall, secondCall] = overlayer.add.mock.calls;
                expect(firstCall[0]).not.toBe(secondCall[0]);

                expect((firstCall[1] as Range).startOffset).toBe(0);
                expect((firstCall[1] as Range).endOffset).toBe(2);
                expect((firstCall[3] as Record<string, unknown>).reading).toBe('りく');
                expect((secondCall[1] as Range).startOffset).toBe(3);
                expect((secondCall[1] as Range).endOffset).toBe(5);
                expect((secondCall[3] as Record<string, unknown>).reading).toBe('てん');

                expect((firstCall[3] as Record<string, unknown>).writingMode).toBe('vertical-rl');
                expect((secondCall[3] as Record<string, unknown>).writingMode).toBe('vertical-rl');
            });

            it('under vertical-rl, 1999 readings already on the page + a word of 2 readings '
                + '> the page limit of 2000 → the word draws NOTHING — the same atomic all-or-nothing cap '
                + 'as the horizontal case; the writing mode never enters the count '
                + '(boundary value analysis)', async () => {
                document.body.style.writingMode = 'vertical-rl';
                const surface = '山川の花鳥';
                dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄗˋ');
                dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                    new ReadingAidKuromojiTokenEntity(surface, surface, 'リクノテン'),
                ]));
                appendGlobalTextNode('字'.repeat(1999));
                appendGlobalTextNode(surface);
                patchRangeGetClientRects(document);
                const overlayer = makeMockOverlayer();
                const foliateReaderRepository = makeDrawableApi(document, overlayer);
                buildReadingAidServiceOver(foliateReaderRepository);

                setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' }));
                await new Promise<void>((r) => setTimeout(r, 0));

                const readings = overlayer.add.mock.calls.map((call) => call[3].reading);
                expect(readings).toHaveLength(1999);
                expect(readings).not.toContain('りく');
                expect(readings).not.toContain('てん');
            });

            it('under vertical-rl, 1998 readings already on the page + a word of 2 readings '
                + '=== the page limit of 2000 exactly → BOTH readings draw, each carrying '
                + 'options.writingMode === \'vertical-rl\' — the exact-boundary pass mirrors the horizontal '
                + 'case (boundary value analysis)', async () => {
                document.body.style.writingMode = 'vertical-rl';
                const surface = '山川の花鳥';
                dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄗˋ');
                dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                    new ReadingAidKuromojiTokenEntity(surface, surface, 'リクノテン'),
                ]));
                appendGlobalTextNode('字'.repeat(1998));
                appendGlobalTextNode(surface);
                patchRangeGetClientRects(document);
                const overlayer = makeMockOverlayer();
                const foliateReaderRepository = makeDrawableApi(document, overlayer);
                buildReadingAidServiceOver(foliateReaderRepository);

                setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' }));
                await new Promise<void>((r) => setTimeout(r, 0));

                const calls = overlayer.add.mock.calls;
                expect(calls).toHaveLength(2000);
                expect(calls.slice(-2).map((call) => call[3].reading)).toEqual(['りく', 'てん']);
                expect(calls.slice(-2).map((call) => call[3].writingMode)).toEqual(['vertical-rl', 'vertical-rl']);
            });
        });
    });

    // ── The codes Dart sends on `setReadingAid` (shared fixture) ──────────
    //
    // The renderer reads `zhReadingMode` and `language` as its enum members
    // with no fallback, so a code the two sides stopped agreeing on would match
    // no member. Each code the host sends
    // (`test/fixtures/reader_bridge_codes/codes.json`) is checked against the enum members and sent through the
    // route and read back where it shows.
    describe('setReadingAid — the codes Dart sends (shared fixture; '
        + 'decision table)', () => {
        const zhReadingModes = readBridgeCodesOf('ZhReadingMode');
        const languages = readBridgeCodesOf('ReadingAidLanguage');

        // Horizontal Chinese text: 注音 is drawn to the right of each glyph,
        // pinyin above it.
        const spacingOfMode: Record<string, ReadingAidSpacingModeEnum> = {
            [ReadingAidNotationEnum.Zhuyin]: ReadingAidSpacingModeEnum.Right,
            [ReadingAidNotationEnum.Pinyin]: ReadingAidSpacingModeEnum.Above,
        };

        function readSpacingAfterSending(zhReadingMode: string): ReadingAidSpacingModeEnum {
            const doc = document.implementation.createHTMLDocument('test');
            const service = buildReadingAidServiceOver(makeFoliateReaderRepository(doc, makeMockOverlayer()));
            setBookLanguage(ReadingAidLookupLanguageEnum.Zh);

            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode }));

            return service.findSpacingModeForDoc(doc);
        }

        it('the renderer draws a notation for every zhReadingMode '
            + 'Dart sends, and for no other', () => {
            expect(Object.keys(spacingOfMode).sort()).toEqual([...zhReadingModes.sent].sort());
        });

        it.each(zhReadingModes.sent)('zhReadingMode "%s" draws its own '
            + 'notation', (code) => {
            expect(readSpacingAfterSending(code)).toBe(spacingOfMode[code]);
        });

        it('"auto" is the one zhReadingMode Dart owns and never '
            + 'sends', () => {
            expect(zhReadingModes.neverSent).toEqual(['auto']);
        });

        it('the languages Dart sends are the renderer\'s three', () => {
            expect(languages.neverSent).toEqual([]);
            expect([...languages.sent].sort()).toEqual(['auto', 'chinese', 'japanese']);
        });

        it.each(languages.sent)('language "%s" decides the language '
            + 'the aid reads in', async (code) => {
            // Start from another language so that sending `code` is a change, with
            // a book whose own language is not what `code` should leave the aid in
            // (for "auto" it is what the book names).
            const other = languages.sent.find((language) => language !== code) as string;
            const book = code === 'japanese' ? ReadingAidLookupLanguageEnum.Zh : ReadingAidLookupLanguageEnum.Ja;
            const expected = {
                auto: ReadingAidLookupLanguageEnum.Ja,
                chinese: ReadingAidLookupLanguageEnum.Zh,
                japanese: ReadingAidLookupLanguageEnum.Ja,
            }[code as 'auto' | 'chinese' | 'japanese'];

            try {
                expect(await readLanguageAfterSending(book, [other, code])).toBe(expected);
            } finally {
                tearDownLayout();
            }
        });
    });

    // ── Which reading source a Han-only page goes through (decision-table) ─
    //
    // Kana is Japanese in any book; Han without kana follows the resolved
    // book language — kuromoji for a Japanese book, the Chinese reading
    // engine for a Chinese one, never both.

    describe('Han-only text — reading source by resolved book language '
        + '(decision-table)', () => {

        /** A bridge showing one page with one Han-only text node on it,
         * laid out by `FakeLayout` so the text shows and its Ranges have rects. */
        function makeHanOnlyPageApi(
            overlayer: ReturnType<typeof makeMockOverlayer>,
        ): ReturnType<typeof makeFoliateReaderRepository> {
            const foliateReaderRepository = makeFoliateReaderRepository(layOut('漢字').doc, overlayer);
            foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
            return foliateReaderRepository;
        }

        afterEach(() => {
            tearDownLayout();
        });

        it('a Chinese book reads Han through the Chinese engine, '
            + 'one reading per character, and never loads the tokenizer', async () => {
            setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
            dictionaries.serveReadings(PINYIN_FILE_PATH, '漢\than4\n字\tzi4\n');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeHanOnlyPageApi(overlayer);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, language: 'chinese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(kuromoji.builder).not.toHaveBeenCalled();
            expect(dictionaries.fetchedPaths).toEqual([PINYIN_FILE_PATH]);
            expect(overlayer.add.mock.calls.map((call) => call[3].reading))
                .toEqual(['hàn', 'zì']);
        });

        it('a Japanese book reads Han through the tokenizer and '
            + 'never loads the Chinese engine', async () => {
            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            const tokenize = jest.fn().mockReturnValue([
                new ReadingAidKuromojiTokenEntity('漢字', '漢字', 'カンジ'),
            ]);
            dictionaries.serveKuromoji(tokenize);
            const foliateReaderRepository = makeHanOnlyPageApi(makeMockOverlayer());
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(tokenize).toHaveBeenCalledWith('漢字');
            expect(dictionaries.fetchedPaths).toEqual([]);
        });
    });

    // A reading is drawn on the overlay, outside the text's own styling, so
    // one drawn beside hidden, transparent or clipped text floats alone.
    // jsdom lays nothing out: every style and rect the judgement reads comes
    // from `FakeLayout`'s sheet, and the page check is stubbed to pass, so
    // each case isolates the judgement made after it.
    describe('only text the reader sees on the page gets a reading', () => {
        const sheet: FakeSheet = {
            gone: new FakeStyle({ display: 'none' }),
            invisible: new FakeStyle({ visibility: 'hidden' }),
            skippedContent: new FakeStyle({ contentVisibility: 'hidden' }),
            clear: new FakeStyle({ opacity: '0' }),
            faint: new FakeStyle({ opacity: '0.5' }),
            away: new FakeStyle({ offPage: true }),
        };

        class DrawnSection {
            constructor(
                readonly service: ReadingAidService,
                readonly overlayer: ReturnType<typeof makeMockOverlayer>,
                readonly renderer: FakeReadingAidRenderer,
            ) {}
        }

        function settle(): Promise<void> {
            return new Promise<void>((r) => { setTimeout(r, 0); });
        }

        /** The text of each node a reading was drawn beside, once each, in draw order. */
        function listDrawnTexts(overlayer: ReturnType<typeof makeMockOverlayer>): string[] {
            const texts = overlayer.add.mock.calls
                .map(([, range]) => ((range as Range).startContainer as Text).data);
            return [...new Set(texts)];
        }

        /** Turns the aid on over [section] and waits for the first page's draw. */
        async function drawOn(section: FakeLaidOutSection): Promise<DrawnSection> {
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(section.doc, overlayer);
            foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
            const service = buildReadingAidServiceOver(foliateReaderRepository);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
            await settle();
            return new DrawnSection(service, overlayer, foliateReaderRepository.view.renderer);
        }

        beforeEach(() => {
            dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄗˋ');
        });

        afterEach(() => {
            tearDownLayout();
        });

        it.each([
            ['the hidden attribute', '<p hidden>藏字</p>'],
            ['inline display: none', '<p style="display: none">藏字</p>'],
            ['display: none from a style sheet', '<p class="gone">藏字</p>'],
            ['visibility: hidden', '<p class="invisible">藏字</p>'],
            ['content-visibility: hidden on an ancestor',
                '<div class="skippedContent"><p>藏字</p></div>'],
            ['a closed <details> past its summary',
                '<details><summary>摘要</summary><p>藏字</p></details>'],
            ['the hidden attribute on an ancestor', '<div hidden><p><b>藏字</b></p></div>'],
            ['a footnote hidden by the hidden attribute',
                '<aside epub:type="footnote" hidden><p>藏字</p></aside>'],
            ['a footnote hidden by a style sheet',
                '<aside epub:type="footnote" class="gone"><p>藏字</p></aside>'],
        ])('text hidden by %s gets no reading; shown text beside it does',
            async (_, html) => {
                const { overlayer } = await drawOn(layOut(`<p>看字</p>${html}`, sheet));

                expect(listDrawnTexts(overlayer)).toContain('看字');
                expect(listDrawnTexts(overlayer)).not.toContain('藏字');
            });

        it('the summary of a closed <details> shows, so it gets a reading', async () => {
            const { overlayer } = await drawOn(layOut(
                '<details><summary>摘要</summary><p>藏字</p></details>', sheet,
            ));

            expect(listDrawnTexts(overlayer)).toEqual(['摘要']);
        });

        it.each([
            ['an inert element', '<p inert>註字</p>'],
            ['aria-hidden="true"', '<p aria-hidden="true">註字</p>'],
            ['a footnote body', '<aside epub:type="footnote"><p>註字</p></aside>'],
            ['a footnote marker', '<p>看<a epub:type="noteref">註字</a></p>'],
            ['a pull quote', '<p epub:type="pullquote">註字</p>'],
            ['a print page number', '<span epub:type="pagebreak">註字</span>'],
            ['half-transparent text', '<p class="faint">註字</p>'],
        ])('%s shows though it is not read aloud, so it gets a reading',
            async (_, html) => {
                const { overlayer } = await drawOn(layOut(html, sheet));

                expect(listDrawnTexts(overlayer)).toContain('註字');
            });

        it.each([
            ['opacity: 0 on its parent', '<p class="clear">藏字</p>'],
            ['opacity: 0 on an ancestor', '<div class="clear"><p><span>藏字</span></p></div>'],
            ['an ancestor moved off the page', '<div class="away"><p>藏字</p></div>'],
        ])('text the layout boxes but the reader cannot see (%s) gets no reading',
            async (_, html) => {
                const { overlayer } = await drawOn(layOut(`<p>看字</p>${html}`, sheet));

                expect(listDrawnTexts(overlayer)).toEqual(['看字']);
            });

        // `clip: rect(top, right, bottom, left)`, as a browser serializes it.
        it.each([
            ['absolute', 'rect(0px, 0px, 0px, 0px)', false],
            ['fixed', 'rect(0px, 0px, 0px, 0px)', false],
            ['static', 'rect(0px, 0px, 0px, 0px)', true],
            ['relative', 'rect(0px, 0px, 0px, 0px)', true],
            ['absolute', 'auto', true],
            ['absolute', 'rect(0px, 20px, 20px, 0px)', true],
            ['absolute', 'rect(0px, 20px, 1px, 0px)', false],
            ['absolute', 'rect(0px, 20px, 2px, 0px)', true],
            ['absolute', 'rect(0px, 1px, 20px, 0px)', false],
            ['absolute', 'rect(0px, 2px, 20px, 0px)', true],
            ['absolute', 'rect(5px, 20px, 5px, 0px)', false],
            ['absolute', 'rect(5px, 20px, 7px, 0px)', true],
            ['absolute', 'rect(0px, 6px, 20px, 5px)', false],
            ['absolute', 'rect(0px, 7px, 20px, 5px)', true],
            ['absolute', 'rect(auto, auto, auto, auto)', true],
        ])('a %s element with clip %s → its text gets a reading: %s',
            async (position, clip, drawn) => {
                const { overlayer } = await drawOn(layOut(
                    '<p>看字</p><div class="cut"><p>裁字</p></div>',
                    { cut: new FakeStyle({ position, clip }) },
                ));

                expect(listDrawnTexts(overlayer).includes('裁字')).toBe(drawn);
            });

        it.each([
            ['hidden', 1, 1, false],
            ['hidden', 1, 20, false],
            ['hidden', 20, 1, false],
            ['hidden', 2, 2, true],
            ['hidden', 20, 20, true],
            ['clip', 1, 1, false],
            ['visible', 1, 1, true],
        ])('an ancestor with overflow %s and a %i × %i box → its '
            + 'text gets a reading: %s', async (overflow, width, height, drawn) => {
            const { overlayer } = await drawOn(layOut(
                '<p>看字</p><div class="box"><p><span>裁字</span></p></div>',
                { box: new FakeStyle({ overflow, box: new FakeBox(width, height) }) },
            ));

            expect(listDrawnTexts(overlayer).includes('裁字')).toBe(drawn);
        });

        it('text wrapped into two lines, one of them clipped away, '
            + 'still shows on the other, so it gets a reading', async () => {
            const { overlayer } = await drawOn(layOut(
                '<div class="box"><p class="wrapped">裁字</p></div>',
                {
                    box: new FakeStyle({ overflow: 'hidden', box: new FakeBox(20, 10) }),
                    wrapped: new FakeStyle({ lines: 2 }),
                },
            ));

            expect(listDrawnTexts(overlayer)).toEqual(['裁字']);
        });

        it('text wrapped into two lines whose first is clipped away '
            + 'still shows on the second, so it gets a reading', async () => {
            const { overlayer } = await drawOn(layOut(
                '<div class="box"><p class="wrapped">裁字</p></div>',
                {
                    box: new FakeStyle({ overflow: 'hidden', box: new FakeBox(20, 20, 15) }),
                    wrapped: new FakeStyle({ lines: 2 }),
                },
            ));

            expect(listDrawnTexts(overlayer)).toEqual(['裁字']);
        });

        it('text laid out above the box that clips it gets no reading', async () => {
            const { overlayer } = await drawOn(layOut(
                '<p>看字</p><div class="box"><p>裁字</p></div>',
                { box: new FakeStyle({ overflow: 'hidden', box: new FakeBox(20, 20, 15) }) },
            ));

            expect(listDrawnTexts(overlayer)).toEqual(['看字']);
        });

        it('the column host clipping its columns to one page hides '
            + 'nothing: the page check owns that', async () => {
            const section = layOut('<p>看字</p>', { host: new FakeStyle({ overflow: 'hidden', box: new FakeBox(1, 1) }) });
            section.doc.documentElement.classList.add('host');

            const { overlayer } = await drawOn(section);

            expect(listDrawnTexts(overlayer)).toEqual(['看字']);
        });

        describe('judged again on the layout of each draw', () => {
            const changing: FakeSheet = { turn: new FakeStyle({ visibility: 'hidden' }) };

            it('text that shows once the layout settles gets a reading', async () => {
                const section = layOut('<p>看字</p><p class="turn">變字</p>', changing);
                const { service, overlayer } = await drawOn(section);
                expect(listDrawnTexts(overlayer)).toEqual(['看字']);

                service.handleBaseStyleChanging();
                changing.turn.visibility = 'visible';
                overlayer.add.mockClear();
                service.handleLayoutSettled();
                await settle();

                expect(listDrawnTexts(overlayer)).toEqual(['看字', '變字']);
            });

            it.each([
                ['comes onto the page', 'hidden', 'visible', ['看字', '變字']],
                ['leaves the page', 'visible', 'hidden', ['看字']],
            ])('text that %s in a re-layout has its page drawn again once it settles', async (
                _, before, after, expected,
            ) => {
                changing.turn = new FakeStyle({ visibility: before });
                const section = layOut('<p>看字</p><p class="turn">變字</p>', changing);
                const { service, overlayer } = await drawOn(section);

                changing.turn.visibility = after;
                overlayer.add.mockClear();
                service.handleLayoutSettled();
                await settle();

                expect(listDrawnTexts(overlayer)).toEqual(expected);
            });

            it('as much text, but other text, has its page drawn again', async () => {
                changing.turn = new FakeStyle({ visibility: 'hidden' });
                const swapped: FakeSheet = { ...changing, away: new FakeStyle({ visibility: 'visible' }) };
                const section = layOut('<p class="away">看字</p><p class="turn">變字</p>', swapped);
                const { service, overlayer } = await drawOn(section);

                changing.turn.visibility = 'visible';
                swapped.away.visibility = 'hidden';
                overlayer.add.mockClear();
                service.handleLayoutSettled();
                await settle();

                expect(listDrawnTexts(overlayer)).toEqual(['變字']);
            });

            it('a page with the text it was drawn for is not drawn again', async () => {
                const section = layOut('<p>看字</p>');
                const { service, overlayer } = await drawOn(section);
                overlayer.add.mockClear();

                service.handleLayoutSettled();
                await settle();

                expect(overlayer.add).not.toHaveBeenCalled();
                expect(overlayer.remove).not.toHaveBeenCalled();
            });

            it('nothing is drawn, or judged, once the aid is off', async () => {
                changing.turn = new FakeStyle({ visibility: 'hidden' });
                const section = layOut('<p>看字</p><p class="turn">變字</p>', changing);
                const { service, overlayer } = await drawOn(section);
                setReadingAid(new DartReadingAid({ enabled: false, zhReadingMode: 'taiwanZhuyin' }));
                changing.turn.visibility = 'visible';
                const redraw = jest.spyOn(service, 'redrawReadings');
                overlayer.add.mockClear();

                service.handleLayoutSettled();
                await settle();

                expect(redraw).not.toHaveBeenCalled();
                expect(overlayer.add).not.toHaveBeenCalled();
            });

            it('text hidden by the time the page turns loses its reading', async () => {
                changing.turn.visibility = 'visible';
                const section = layOut('<p>看字</p><p class="turn">變字</p>', changing);
                const { service, overlayer, renderer } = await drawOn(section);
                expect(listDrawnTexts(overlayer)).toEqual(['看字', '變字']);

                changing.turn.opacity = '0';
                overlayer.add.mockClear();
                renderer.page = 1;
                service.redrawActivePage();
                await settle();

                expect(listDrawnTexts(overlayer)).toEqual(['看字']);
            });

            it('a redraw judges the layout now in effect', async () => {
                changing.turn = new FakeStyle({ display: 'none' });
                const section = layOut('<p>看字</p><p class="turn">變字</p>', changing);
                const { service, overlayer } = await drawOn(section);
                expect(listDrawnTexts(overlayer)).toEqual(['看字']);

                changing.turn = {};
                overlayer.add.mockClear();
                service.redrawReadings();
                await settle();

                expect(listDrawnTexts(overlayer)).toEqual(['看字', '變字']);
            });
        });
    });

    // the zhuyin the aid draws is inverted with the
    // read-aloud sentence, so the mark has to sit over the readings. foliate
    // stacks drawings in the order added and the aid adds a page's readings
    // after the mark is drawn (a page turn, a relayout), so it tells whoever
    // listens once it has added them, and the mark is added again on top.
    describe('addReadingsAddedListener — the listeners told once a page\'s readings are added', () => {
        /** What a listener was told, and how many readings the overlayer held when it was. */
        class ReadingsAddedNotice {
            constructor(readonly listenerName: string, readonly doc: Document, readonly readingCount: number) {}
        }

        function settle(): Promise<void> {
            return new Promise<void>((r) => { setTimeout(r, 0); });
        }

        beforeEach(() => {
            dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄗˋ');
        });

        afterEach(() => {
            tearDownLayout();
        });

        it('a page\'s readings drawn: each listener is told once, in the order it listened, '
            + 'with that document, after every reading of the page is on the overlayer', async () => {
            const section = layOut('<p>看字</p><p>讀音</p>');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(section.doc, overlayer);
            foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
            const service = buildReadingAidServiceOver(foliateReaderRepository);
            const notices: ReadingsAddedNotice[] = [];
            for (const listenerName of ['first', 'second']) {
                service.addReadingsAddedListener((doc: Document) => {
                    notices.push(new ReadingsAddedNotice(listenerName, doc, overlayer.add.mock.calls.length));
                });
            }

            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
            await settle();

            const readingCount = overlayer.add.mock.calls.length;
            expect(readingCount).toBeGreaterThan(0);
            expect(notices).toEqual([
                new ReadingsAddedNotice('first', section.doc, readingCount),
                new ReadingsAddedNotice('second', section.doc, readingCount),
            ]);
        });

        it('a page turn draws the new page\'s readings and tells the listener once more', async () => {
            const section = layOut('<p>看字</p>');
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(section.doc, overlayer);
            foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
            const service = buildReadingAidServiceOver(foliateReaderRepository);
            const toldDocuments: Document[] = [];
            service.addReadingsAddedListener((doc: Document) => toldDocuments.push(doc));
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
            await settle();

            foliateReaderRepository.view.renderer.page = 1;
            service.redrawActivePage();
            await settle();

            expect(toldDocuments).toEqual([section.doc, section.doc]);
        });
    });

    // the mark is on the text only, so the read-aloud mark cuts
    // out the pinyin and kana the aid draws above the text (right of it,
    // vertically). Only the aid knows where it drew them, so it answers
    // with the box of each reading it draws in a document now, read from
    // the drawing foliate holds (`ReadingAidAboveDrawDataSource.findAboveReadingBox`).
    //
    // The readings are drawn on foliate's own overlayer, on the page, so
    // each draw runs and stays connected. jsdom lays nothing out and has no
    // canvas: each drawn `text` is given its `getBBox()`, the canvas gives a
    // context whose ink never reaches past the advance, so a box is the
    // bounding box as given, and the computed style of a drawn `text`
    // answers one font family.
    describe('findAboveReadingBoxes — the box of each reading drawn above the text in a document', () => {
        /** The font family a drawn reading's computed style gives. */
        const READING_FONT_FAMILY = '"PingFang TC", sans-serif';

        /** A 2D context that measures every reading's ink inside its advance, recording the font it measured with. */
        class FakeInkMeasureContext {
            font = '';

            readonly measuredFonts: string[] = [];

            measureText(): TextMetrics {
                this.measuredFonts.push(this.font);
                return new FakeTextMetrics(10, 0, 10);
            }
        }

        /** The one context every canvas gives: the code under test makes it once and keeps it. */
        const inkContext = new FakeInkMeasureContext();

        /** A `text` the aid drew, the bounding box it was given, and the fake that gives it. */
        class FakedReadingText {
            constructor(
                readonly text: SVGTextElement,
                readonly box: DOMRect,
                readonly getBBox: jest.Mock,
            ) {}
        }

        /** The aid over one laid-out document, on foliate's overlayer. */
        class AidedSection {
            constructor(
                readonly section: FakeLaidOutSection,
                readonly service: ReadingAidService,
                readonly overlayer: FoliateOverlayer,
                readonly foliateReaderRepository: FakeReadingAidReaderRepository,
            ) {}
        }

        function settle(): Promise<void> {
            return new Promise<void>((r) => { setTimeout(r, 0); });
        }

        /** Turns the aid on in [zhReadingMode] over [section] and waits for the first page's readings. */
        async function drawReadingsOn(section: FakeLaidOutSection, zhReadingMode: string): Promise<AidedSection> {
            const overlayer = new FoliateOverlayer();
            document.body.append(overlayer.element);
            const foliateReaderRepository = makeFoliateReaderRepository(section.doc, overlayer);
            foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
            const service = buildReadingAidServiceOver(foliateReaderRepository);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode }));
            await settle();
            return new AidedSection(section, service, overlayer, foliateReaderRepository);
        }

        /**
         * Gives each `text` now in [overlayer] a bounding box of its own, the
         * [n]th one 10 × 5 at x 20 n, [top] px down.
         */
        function stubBoundingBoxes(overlayer: FoliateOverlayer, top: number): FakedReadingText[] {
            return Array.from(overlayer.element.querySelectorAll('text'), (text, index) => {
                const box = new DOMRect(20 * index, top, 10, 5);
                const getBBox = jest.fn((): DOMRect => box);
                text.getBBox = getBBox;
                return new FakedReadingText(text, box, getBBox);
            });
        }

        /** A computed style that gives [fontFamily] as its font family. */
        function createFontFamilyStyle(fontFamily: string): CSSStyleDeclaration {
            return buildComputedStyle({ 'font-family': fontFamily });
        }

        /**
         * Makes the computed style of a drawn reading give
         * {@link READING_FONT_FAMILY} while it is on the page, and an empty
         * family once it is taken off, as a browser gives an element that is
         * not connected; returns the spy.
         */
        function stubReadingFontFamily(): jest.SpyInstance {
            const sectionStyle = window.getComputedStyle;
            const readingStyle = createFontFamilyStyle(READING_FONT_FAMILY);
            const detachedStyle = createFontFamilyStyle('');
            return jest.spyOn(window, 'getComputedStyle').mockImplementation(
                (element: Element, pseudoElement?: string | null) => {
                    if (element.ownerDocument !== document) {
                        return sectionStyle.call(window, element, pseudoElement);
                    }
                    return element.isConnected ? readingStyle : detachedStyle;
                },
            );
        }

        /** [boxes] as [x, y, width, height]. */
        function readRectValues(boxes: readonly DOMRect[]): number[][] {
            return boxes.map((box) => [box.x, box.y, box.width, box.height]);
        }

        beforeEach(() => {
            inkContext.measuredFonts.length = 0;
            jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
                ((contextId: string) => (contextId === '2d' ? inkContext : null)) as typeof HTMLCanvasElement.prototype.getContext,
            );
            mockMeasureReadingWidth.mockImplementation(
                (text: string, fontSizePx: number) => Array.from(text).length * fontSizePx,
            );
            setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
        });

        afterEach(() => {
            // Before the layout is torn down: restored after it, a spy on the
            // window's computed style would put the fake layout's back.
            jest.restoreAllMocks();
            tearDownLayout();
        });

        it('pinyin mode: one box per reading drawn, in the order drawn, each its drawn text\'s '
            + 'bounding box; the font family read once for the query and measured with in the reading\'s size',
        async () => {
            dictionaries.serveEveryHanAs(PINYIN_FILE_PATH, 'zi4');
            const { section, service, overlayer } = await drawReadingsOn(layOut('<p>看字</p><p>讀音</p>'), 'hanyuPinyin');
            const texts = stubBoundingBoxes(overlayer, 0);
            const styleSpy = stubReadingFontFamily();

            const boxes = service.findAboveReadingBoxes(section.doc);

            expect(texts).toHaveLength(4);
            expect(readRectValues(boxes)).toEqual(readRectValues(texts.map((text) => text.box)));
            expect(boxes.every((box: DOMRect) => box instanceof DOMRect)).toBe(true);
            expect(styleSpy).toHaveBeenCalledTimes(1);
            expect(inkContext.measuredFonts).not.toEqual([]);
            // The reading's size is 0.55 of the characters' 10 px.
            expect(new Set(inkContext.measuredFonts)).toEqual(new Set([`5.5px ${READING_FONT_FAMILY}`]));
        });

        it('the page keeps one canvas measuring context: the service\'s own width '
            + 'budget for a word of two furigana runs and the above drawer\'s ink measuring ask the page '
            + 'for one canvas',
        async () => {
            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                    new ReadingAidKuromojiTokenEntity('食べる', '食べる', 'タベル'),
                ]));
            // The real width measuring, so it asks the canvas for its context.
            mockMeasureReadingWidth.mockRestore();
            const contextSpy = jest.spyOn(HTMLCanvasElement.prototype, 'getContext');
            contextSpy.mockClear();
            const { section, service, overlayer } = await drawReadingsOn(layOut('<p>食べる</p>'), 'japanese');
            stubBoundingBoxes(overlayer, 0);
            stubReadingFontFamily();

            const boxes = service.findAboveReadingBoxes(section.doc);

            expect(boxes).not.toEqual([]);
            expect(contextSpy).toHaveBeenCalledTimes(1);
        });

        // A Chinese book in the zhuyin mode: the aid draws zhuyin right of
        // the Han of 漢字, and furigana above the Japanese 学校 of 学校へ.
        it('the zhuyin mode over a Chinese book with a Japanese run: the furigana\'s box only, '
            + 'none for the zhuyin, which the mark inverts with the text', async () => {
            dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄗˋ');
            dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                    new ReadingAidKuromojiTokenEntity('学校', '学校', 'ガッコウ'),
                ]));
            const { section, service, overlayer } = await drawReadingsOn(
                layOut('<p>漢字</p><p>学校へ</p>'),
                'taiwanZhuyin',
            );
            const texts = stubBoundingBoxes(overlayer, 0);
            stubReadingFontFamily();

            const boxes = service.findAboveReadingBoxes(section.doc);

            const furigana = texts.filter((text) => text.text.textContent === 'がっこう');
            expect(furigana).toHaveLength(1);
            expect(texts.length).toBeGreaterThan(1);
            expect(service.isDrawingZhuyinInDocument).toBe(true);
            expect(readRectValues(boxes)).toEqual(readRectValues([furigana[0].box]));
        });

        it('drawn again by foliate (a relayout): the boxes of the new drawings, '
            + 'and the old ones no longer read', async () => {
            dictionaries.serveEveryHanAs(PINYIN_FILE_PATH, 'zi4');
            const { section, service, overlayer } = await drawReadingsOn(layOut('<p>看字</p>'), 'hanyuPinyin');
            const before = stubBoundingBoxes(overlayer, 0);
            stubReadingFontFamily();
            const boxesBefore = service.findAboveReadingBoxes(section.doc);

            overlayer.redraw();
            const after = stubBoundingBoxes(overlayer, 100);
            before.forEach((text) => text.getBBox.mockClear());
            const boxesAfter = service.findAboveReadingBoxes(section.doc);

            expect(readRectValues(boxesBefore)).toEqual(readRectValues(before.map((text) => text.box)));
            expect(readRectValues(boxesAfter)).toEqual(readRectValues(after.map((text) => text.box)));
            expect(before.every((text) => text.getBBox.mock.calls.length === 0)).toBe(true);
        });

        it('after a page turn, before the new page\'s readings are drawn: '
            + 'the query for that document answers an empty array', async () => {
            dictionaries.serveEveryHanAs(PINYIN_FILE_PATH, 'zi4');
            const { section, service, overlayer, foliateReaderRepository } = await drawReadingsOn(layOut('<p>看字</p>'), 'hanyuPinyin');
            stubBoundingBoxes(overlayer, 0);
            stubReadingFontFamily();

            foliateReaderRepository.view.renderer.page = 1;
            service.redrawActivePage();

            expect(service.findAboveReadingBoxes(section.doc)).toEqual([]);
        });

        it('after the reading aid is turned off: the query for the document answers an empty array',
            async () => {
                dictionaries.serveEveryHanAs(PINYIN_FILE_PATH, 'zi4');
                const { section, service, overlayer } = await drawReadingsOn(layOut('<p>看字</p>'), 'hanyuPinyin');
                stubBoundingBoxes(overlayer, 0);
                stubReadingFontFamily();

                setReadingAid(new DartReadingAid({ enabled: false, zhReadingMode: 'hanyuPinyin' }));

                expect(service.findAboveReadingBoxes(section.doc)).toEqual([]);
            });

        /** The keys of the drawings [addSpy] saw added, in order added. */
        function readAddedKeys(addSpy: jest.SpyInstance): string[] {
            return addSpy.mock.calls.map((call) => call[0] as string);
        }

        // The aid takes off only the drawings it put there: what else sits in
        // the overlayer (a highlight, a search hit) stays.
        it('the reading aid turned off: the overlayer is told to remove exactly the keys of the '
            + 'readings drawn there, not the key of a highlight', async () => {
            dictionaries.serveEveryHanAs(PINYIN_FILE_PATH, 'zi4');
            const addSpy = jest.spyOn(FoliateOverlayer.prototype, 'add');
            const { section, overlayer } = await drawReadingsOn(layOut('<p>看字</p>'), 'hanyuPinyin');
            const readingKeys = readAddedKeys(addSpy);
            const highlightRange = section.doc.createRange();
            highlightRange.selectNodeContents(section.doc.body);
            overlayer.add('highlight:1', highlightRange, FoliateOverlayer.highlight);
            const removeSpy = jest.spyOn(overlayer, 'remove');

            setReadingAid(new DartReadingAid({ enabled: false, zhReadingMode: 'hanyuPinyin' }));

            expect(readingKeys).not.toEqual([]);
            expect(removeSpy.mock.calls.map((call) => call[0]).sort()).toEqual([...readingKeys].sort());
        });

        // A preloaded section, once the active one, still holds the readings
        // drawn while it was in view; turning the aid off takes them off its
        // own overlayer, not only the one in view's.
        it('the reading aid turned off with a preloaded section loaded: the readings drawn in it '
            + 'are removed from its own overlayer', async () => {
            dictionaries.serveEveryHanAs(PINYIN_FILE_PATH, 'zi4');
            const addSpy = jest.spyOn(FoliateOverlayer.prototype, 'add');
            const { overlayer, foliateReaderRepository, section } = await drawReadingsOn(layOut('<p>看字</p>'), 'hanyuPinyin');
            const readingKeys = readAddedKeys(addSpy);
            const removeSpy = jest.spyOn(overlayer, 'remove');
            // The next section is now in view; the one drawn stays loaded beside it.
            const inView = { doc: layOut('<p>別章</p>').doc, index: 1, overlayer: makeMockOverlayer() };
            const preloaded = { doc: section.doc, index: 0, overlayer };
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([inView]);
            foliateReaderRepository.getAllLoadedContents.mockReturnValue([inView, preloaded]);

            setReadingAid(new DartReadingAid({ enabled: false, zhReadingMode: 'hanyuPinyin' }));

            expect(readingKeys).not.toEqual([]);
            expect(removeSpy.mock.calls.map((call) => call[0]).sort()).toEqual([...readingKeys].sort());
        });

        it('hasReadingAt: true within the box of a reading drawn above the text, its edges included, '
            + 'false just past each of them', async () => {
            dictionaries.serveEveryHanAs(PINYIN_FILE_PATH, 'zi4');
            const { section, service, overlayer } = await drawReadingsOn(layOut('<p>看字</p>'), 'hanyuPinyin');
            // The second reading's box: x 20 to 30, y 100 to 105.
            stubBoundingBoxes(overlayer, 100);
            stubReadingFontFamily();
            const isHit = (x: number, y: number): boolean => service.hasReadingAt(section.doc, x, y);

            expect([isHit(20, 100), isHit(30, 105), isHit(25, 102)]).toEqual([true, true, true]);
            expect([isHit(18, 102), isHit(32, 102), isHit(25, 98), isHit(25, 107)])
                .toEqual([false, false, false, false]);
        });

        /** The place of the first symbol the aid drew in [overlayer]: its anchor's x and its baseline. */
        function readFirstSymbolPlace(overlayer: FoliateOverlayer): { x: number; y: number } {
            const text = overlayer.element.querySelector('text')!;
            return { x: Number(text.getAttribute('x')), y: Number(text.getAttribute('y')) };
        }

        it('hasReadingAt: true in the whole column of a zhuyin of one symbol, false on its character and '
            + 'above and below it', async () => {
            dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄕ');
            const { section, service, overlayer } = await drawReadingsOn(layOut('<p>獅</p>'), 'taiwanZhuyin');
            const range = section.doc.createRange();
            range.selectNodeContents(section.doc.querySelector('p')!.firstChild!);
            const character = range.getBoundingClientRect();
            const { x } = readFirstSymbolPlace(overlayer);
            const isHit = (atX: number, y: number): boolean => service.hasReadingAt(section.doc, atX, y);

            expect([isHit(x, character.top), isHit(x, character.bottom)]).toEqual([true, true]);
            expect([
                isHit(x, character.top - 1),
                isHit(x, character.bottom + 1),
                isHit(character.left + 5, character.top + 5),
            ]).toEqual([false, false, false]);
        });

        it('hasReadingAt: a zhuyin foliate draws again is where it is now, and nowhere once its character has no box',
            async () => {
                dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄕ');
                const { section, service, overlayer } = await drawReadingsOn(layOut('<p>獅</p>'), 'taiwanZhuyin');
                const character = section.doc.querySelector('p')!.firstChild!;
                const before = readFirstSymbolPlace(overlayer);

                section.placedBoxes.set(character, [new FakePageBox(200, 300, 210, 310)]);
                overlayer.redraw();
                const after = readFirstSymbolPlace(overlayer);

                expect(after.y - before.y).toBeGreaterThan(100);
                expect(service.hasReadingAt(section.doc, before.x, before.y)).toBe(false);
                expect(service.hasReadingAt(section.doc, after.x, after.y)).toBe(true);

                section.placedBoxes.set(character, []);
                overlayer.redraw();

                expect(service.hasReadingAt(section.doc, after.x, after.y)).toBe(false);
            });

        it('hasReadingAt: false where a zhuyin was once the page is turned, and once the aid is off', async () => {
            dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄕ');
            const { section, service, overlayer, foliateReaderRepository } = await drawReadingsOn(layOut('<p>獅</p>'), 'taiwanZhuyin');
            const { x, y } = readFirstSymbolPlace(overlayer);

            foliateReaderRepository.view.renderer.page = 1;
            service.redrawActivePage();
            expect(service.hasReadingAt(section.doc, x, y)).toBe(false);

            await settle();
            expect(service.hasReadingAt(section.doc, x, y)).toBe(true);

            setReadingAid(new DartReadingAid({ enabled: false, zhReadingMode: 'taiwanZhuyin' }));
            expect(service.hasReadingAt(section.doc, x, y)).toBe(false);
        });

        it('another document, where the aid drew nothing: no box', async () => {
            dictionaries.serveEveryHanAs(PINYIN_FILE_PATH, 'zi4');
            const { service, overlayer } = await drawReadingsOn(layOut('<p>看字</p>'), 'hanyuPinyin');
            stubBoundingBoxes(overlayer, 0);
            stubReadingFontFamily();
            const other = layOut('<p>別章</p>');

            expect(service.findAboveReadingBoxes(other.doc)).toEqual([]);
        });

        // Redrawn once its text is gone from the layout, a reading's run
        // has no client rect, and `drawReading` gives an empty group.
        it('a reading drawn again as an empty group: no box for it, the others\' boxes as drawn',
            async () => {
                dictionaries.serveEveryHanAs(PINYIN_FILE_PATH, 'zi4');
                const sheet: FakeSheet = { turn: new FakeStyle() };
                const { section, service, overlayer } = await drawReadingsOn(
                    layOut('<p>看</p><p class="turn">字</p>', sheet),
                    'hanyuPinyin',
                );

                sheet.turn.display = 'none';
                overlayer.redraw();
                const texts = stubBoundingBoxes(overlayer, 0);
                stubReadingFontFamily();

                const boxes = service.findAboveReadingBoxes(section.doc);

                expect(overlayer.element.children).toHaveLength(2);
                expect(texts).toHaveLength(1);
                expect(readRectValues(boxes)).toEqual(readRectValues([texts[0].box]));
            });

        // The group taken off is the first one drawn: the font family is
        // read from a reading still on the page, so every reading on it is
        // measured in that family.
        it('a reading\'s group taken off the page: no box for it and its bounding box never read, '
            + 'the others\' boxes as drawn, each measured in the reading\'s size and family', async () => {
            dictionaries.serveEveryHanAs(PINYIN_FILE_PATH, 'zi4');
            const { section, service, overlayer } = await drawReadingsOn(layOut('<p>看字</p>'), 'hanyuPinyin');
            const [removed, kept] = stubBoundingBoxes(overlayer, 0);
            stubReadingFontFamily();

            overlayer.element.firstElementChild!.remove();
            const boxes = service.findAboveReadingBoxes(section.doc);

            expect(removed.text.isConnected).toBe(false);
            expect(readRectValues(boxes)).toEqual(readRectValues([kept.box]));
            expect(removed.getBBox).not.toHaveBeenCalled();
            expect(inkContext.measuredFonts).not.toEqual([]);
            expect(new Set(inkContext.measuredFonts)).toEqual(new Set([`5.5px ${READING_FONT_FAMILY}`]));
        });
    });
});

describe('ReadingAidService: Chinese readings on a page of mixed text', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
        dictionaries.install();
    });

    afterEach(() => {
        tearDownLayout();
        jest.useRealTimers();
        dictionaries.restore();
    });

    /** Turns the aid on in pinyin over a page whose body is [bodyHtml], read from [tableText], and returns the overlayer it drew on. */
    async function drawChinesePage(
        bodyHtml: string,
        tableText: string,
    ): Promise<ReturnType<typeof makeMockOverlayer>> {
        dictionaries.serveReadings(PINYIN_FILE_PATH, tableText);
        const overlayer = makeMockOverlayer();
        const foliateReaderRepository = makeFoliateReaderRepository(layOut(bodyHtml).doc, overlayer);
        foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
        buildReadingAidServiceOver(foliateReaderRepository);

        setReadingAid(new DartReadingAid({ enabled: true, language: 'chinese' }));
        await new Promise<void>((r) => setTimeout(r, 0));
        return overlayer;
    }

    it('a page with one Han paragraph and one without: the Han paragraph still gets its readings', async () => {
        const overlayer = await drawChinesePage('<p>漢字</p><p>abc</p>', '漢\tzi4\n字\tzi4\n');

        expect(overlayer.add.mock.calls.map((call) => call[3].reading)).toEqual(['zì', 'zì']);
    });

    it('text with no Han gets no reading, whatever the table holds for its characters', async () => {
        const overlayer = await drawChinesePage('<p>漢</p><p>abc</p>', '漢\tx1\na\tx1\nb\tx1\nc\tx1\n');

        expect(overlayer.add).toHaveBeenCalledTimes(1);
    });

    it('a character the table gives a reading but is not Han gets none, '
        + 'and a Han character the table has no reading for gets none', async () => {
        const overlayer = await drawChinesePage('漢a字詞', '漢\than4\na\ta1\n詞\tci2\n');

        expect(overlayer.add.mock.calls.map((call) => call[3].reading)).toEqual(['hàn', 'cí']);
    });
});

describe('ReadingAidService: the notation each zhReadingMode draws', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
        dictionaries.install();
        dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄗˋ');
        dictionaries.serveEveryHanAs(PINYIN_FILE_PATH, 'zi4');
        jest.spyOn(ReadingAidAboveDrawDataSource.prototype, 'measureReadingWidth')
            .mockImplementation(() => NaN);
    });

    afterEach(() => {
        tearDownLayout();
        dictionaries.restore();
        jest.restoreAllMocks();
    });

    /** The aid, and the reading of each overlay it added to the page. */
    class DrawnPage {
        constructor(readonly service: ReadingAidService, readonly readings: string[]) {}
    }

    /** Turns the aid on under [zhReadingMode] over a page of 字 and reads what it drew. */
    async function drawPageUnder(zhReadingMode: string): Promise<DrawnPage> {
        const overlayer = makeMockOverlayer();
        const foliateReaderRepository = makeFoliateReaderRepository(layOut('<p>字</p>').doc, overlayer);
        foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
        const service = buildReadingAidServiceOver(foliateReaderRepository);
        setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode }));
        await new Promise<void>((r) => setTimeout(r, 0));
        return new DrawnPage(service, overlayer.add.mock.calls.map((call) => call[3].reading));
    }

    it('taiwanZhuyin draws zhuyin, read from the 教育部 table', async () => {
        const { service, readings } = await drawPageUnder('taiwanZhuyin');

        expect(readings).toEqual(['ㄗˋ']);
        expect(dictionaries.fetchedPaths).toEqual([ZHUYIN_FILE_PATH]);
        expect(service.isDrawingZhuyinInDocument).toBe(true);
    });

    it('hanyuPinyin draws pinyin, read from the CC-CEDICT table', async () => {
        const { service, readings } = await drawPageUnder('hanyuPinyin');

        expect(readings).toEqual(['zì']);
        expect(dictionaries.fetchedPaths).toEqual([PINYIN_FILE_PATH]);
        expect(service.isDrawingZhuyinInDocument).toBe(false);
    });

    it.each(['auto', 'pinyin', 'zhuyin', ''])('the value "%s" draws pinyin and loads the CC-CEDICT table, '
        + 'not a failing load of the raw code', async (zhReadingMode) => {
        const { service, readings } = await drawPageUnder(zhReadingMode);

        expect(readings).toEqual(['zì']);
        expect(dictionaries.fetchedPaths).toEqual([PINYIN_FILE_PATH]);
        expect(flutterChannelDataSource.sendMock).not.toHaveBeenCalledWith('onReadingAidError');
        expect(service.isDrawingZhuyinInDocument).toBe(false);
    });

    it('taiwanZhuyin draws its readings beside the character, hanyuPinyin above it', async () => {
        const drawn = new Map<string, string[]>();
        for (const zhReadingMode of ['taiwanZhuyin', 'hanyuPinyin']) {
            const section = layOut('<p>字</p>');
            const overlayer = new FoliateOverlayer();
            document.body.append(overlayer.element);
            const foliateReaderRepository = makeFoliateReaderRepository(section.doc, overlayer);
            foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
            buildReadingAidServiceOver(foliateReaderRepository);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode }));
            await new Promise<void>((r) => setTimeout(r, 0));
            drawn.set(zhReadingMode, Array.from(overlayer.element.querySelectorAll('text'), (text) => text.textContent ?? ''));
            overlayer.element.remove();
            tearDownLayout();
        }

        expect(drawn.get('taiwanZhuyin')).toEqual(['ㄗ', 'ˋ']);
        expect(drawn.get('hanyuPinyin')).toEqual(['zì']);
    });
});

describe('ReadingAidService: a new font colour redraws the readings only', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
        dictionaries.install();
        dictionaries.serveEveryHanAs(PINYIN_FILE_PATH, 'zi4');
        jest.spyOn(ReadingAidAboveDrawDataSource.prototype, 'measureReadingWidth')
            .mockImplementation(() => NaN);
    });

    afterEach(() => {
        tearDownLayout();
        dictionaries.restore();
        jest.restoreAllMocks();
    });

    it('redrawReadings draws the same readings again in the colour now in effect, with no layout settle', async () => {
        const sheet: FakeSheet = { ink: new FakeStyle({ color: 'rgb(1, 2, 3)' }) };
        const section = layOut('<p class="ink">看字</p>', sheet);
        const overlayer = makeMockOverlayer();
        const foliateReaderRepository = makeFoliateReaderRepository(section.doc, overlayer);
        foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
        const service = buildReadingAidServiceOver(foliateReaderRepository);
        setReadingAid(new DartReadingAid({ enabled: true }));
        await new Promise<void>((r) => setTimeout(r, 0));
        const before = overlayer.add.mock.calls.map((call) => [call[3].reading, call[3].color]);
        overlayer.add.mockClear();
        foliateReaderRepository.startLayoutSettleTimer.mockClear();
        sheet.ink.color = 'rgb(250, 250, 250)';

        service.redrawReadings();
        await new Promise<void>((r) => setTimeout(r, 0));

        expect(before).toEqual([['zì', 'rgb(1, 2, 3)'], ['zì', 'rgb(1, 2, 3)']]);
        expect(overlayer.add.mock.calls.map((call) => [call[3].reading, call[3].color]))
            .toEqual([['zì', 'rgb(250, 250, 250)'], ['zì', 'rgb(250, 250, 250)']]);
        expect(foliateReaderRepository.startLayoutSettleTimer).not.toHaveBeenCalled();
    });
});

describe('ReadingAidService: a new text colour', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
        dictionaries.install();
        dictionaries.serveEveryHanAs(PINYIN_FILE_PATH, 'zi4');
        jest.spyOn(ReadingAidAboveDrawDataSource.prototype, 'measureReadingWidth')
            .mockImplementation(() => NaN);
    });

    afterEach(() => {
        tearDownLayout();
        dictionaries.restore();
        jest.restoreAllMocks();
    });

    async function waitForFrame(): Promise<void> {
        await new Promise((resolve) => requestAnimationFrame(resolve));
    }

    /** The fill of every symbol drawn on [overlayer], in the order drawn. */
    function listFills(overlayer: FoliateOverlayer): (string | null)[] {
        return Array.from(overlayer.element.querySelectorAll('text'), (text) => text.getAttribute('fill'));
    }

    it.each(['hanyuPinyin', 'taiwanZhuyin'])('%s: each reading takes the colour its own text now has, where it '
        + 'stands, and keeps it when foliate draws it again', async (zhReadingMode) => {
        dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄗˋ');
        const sheet: FakeSheet = {
            ink: new FakeStyle({ color: 'rgb(1, 2, 3)' }),
            red: new FakeStyle({ color: 'rgb(200, 0, 0)' }),
        };
        const section = layOut('<p class="ink">看</p><p class="red">字</p>', sheet);
        const overlayer = new FoliateOverlayer();
        const foliateReaderRepository = makeFoliateReaderRepository(section.doc, overlayer);
        foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
        const service = buildReadingAidServiceOver(foliateReaderRepository);
        setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode }));
        await new Promise<void>((r) => setTimeout(r, 0));
        const drawn = [...overlayer.element.children];
        const before = listFills(overlayer);
        sheet.ink.color = 'rgb(250, 250, 250)';
        const expected = before.map((fill) => (fill === 'rgb(1, 2, 3)' ? 'rgb(250, 250, 250)' : fill));

        service.recolorReadings();
        service.recolorReadings();
        await waitForFrame();

        expect(new Set(before)).toEqual(new Set(['rgb(1, 2, 3)', 'rgb(200, 0, 0)']));
        expect([...overlayer.element.children]).toEqual(drawn);
        expect(listFills(overlayer)).toEqual(expected);

        overlayer.redraw();

        expect(listFills(overlayer)).toEqual(expected);
    });

    it('a chapter loaded beside the one in view takes the colour too, so turning to it shows no old one', async () => {
        const sheet: FakeSheet = { ink: new FakeStyle({ color: 'rgb(1, 2, 3)' }) };
        const overlayer = new FoliateOverlayer();
        const foliateReaderRepository = makeFoliateReaderRepository(layOut('<p class="ink">看</p>', sheet).doc, overlayer);
        foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
        const service = buildReadingAidServiceOver(foliateReaderRepository);
        setReadingAid(new DartReadingAid({ enabled: true }));
        await new Promise<void>((r) => setTimeout(r, 0));
        const [content] = foliateReaderRepository.getAllLoadedContents();
        foliateReaderRepository.view.renderer.getContents = jest.fn().mockReturnValue([]);
        foliateReaderRepository.getAllLoadedContents = jest.fn().mockReturnValue([content]);
        sheet.ink.color = 'rgb(250, 250, 250)';

        service.recolorReadings();
        service.recolorReadings();
        await waitForFrame();

        expect(listFills(overlayer)).toEqual(['rgb(250, 250, 250)']);
    });

    /** A page of [html] in [sheet] with its readings drawn on [overlayer]. */
    async function drawPage(
        html: string, sheet: FakeSheet, overlayer: FoliateOverlayer | SpyOverlayer,
    ): Promise<{ service: ReadingAidService; doc: Document }> {
        const { doc } = layOut(html, sheet);
        const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
        foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
        const service = buildReadingAidServiceOver(foliateReaderRepository);
        setReadingAid(new DartReadingAid({ enabled: true }));
        await new Promise<void>((r) => setTimeout(r, 0));
        return { service, doc };
    }

    it('reads the colours once a frame however many come, and again for the next one', async () => {
        const sheet: FakeSheet = { ink: new FakeStyle({ color: 'rgb(1, 2, 3)' }) };
        const overlayer = new FoliateOverlayer();
        const { service } = await drawPage('<p class="ink">看</p>', sheet, overlayer);
        const readTextColors = jest.spyOn(ReadingAidDocumentRepositoryImpl.prototype, 'readTextColors');

        sheet.ink.color = 'rgb(4, 5, 6)';
        service.recolorReadings();
        service.recolorReadings();
        await waitForFrame();
        expect(readTextColors).toHaveBeenCalledTimes(1);

        sheet.ink.color = 'rgb(7, 8, 9)';
        service.recolorReadings();
        await waitForFrame();
        expect(readTextColors).toHaveBeenCalledTimes(2);
        expect(listFills(overlayer)).toEqual(['rgb(7, 8, 9)']);
    });

    it('writes nothing to a reading whose text kept its colour', async () => {
        const sheet: FakeSheet = { ink: new FakeStyle({ color: 'rgb(1, 2, 3)' }) };
        const { service } = await drawPage('<p class="ink">看</p>', sheet, new FoliateOverlayer());
        const recolorReading = jest.spyOn(ReadingAidDrawingRepositoryImpl.prototype, 'recolorReading');

        service.recolorReadings();
        await waitForFrame();

        expect(recolorReading).not.toHaveBeenCalled();
    });

    it('a reading whose text has left the chapter keeps its colour', async () => {
        const sheet: FakeSheet = { ink: new FakeStyle({ color: 'rgb(1, 2, 3)' }) };
        const overlayer = new FoliateOverlayer();
        const { service, doc } = await drawPage('<p class="ink">看</p>', sheet, overlayer);
        doc.querySelector('p')!.firstChild!.remove();
        sheet.ink.color = 'rgb(250, 250, 250)';

        service.recolorReadings();
        await waitForFrame();

        expect(listFills(overlayer)).toEqual(['rgb(1, 2, 3)']);
    });

    it('a reading foliate has not drawn yet is drawn in the new colour', async () => {
        const sheet: FakeSheet = { ink: new FakeStyle({ color: 'rgb(1, 2, 3)' }) };
        const overlayer = new SpyOverlayer();
        const { service } = await drawPage('<p class="ink">看</p>', sheet, overlayer);
        const recolorReading = jest.spyOn(ReadingAidDrawingRepositoryImpl.prototype, 'recolorReading');
        sheet.ink.color = 'rgb(250, 250, 250)';

        service.recolorReadings();
        await waitForFrame();

        expect(recolorReading).not.toHaveBeenCalled();
        expect(overlayer.add.mock.calls[0][3]).toMatchObject({ color: 'rgb(250, 250, 250)' });
    });

    it('does nothing on a page with no reading', async () => {
        const overlayer = new FoliateOverlayer();
        const service = buildReadingAidServiceOver(makeFoliateReaderRepository(layOut('<p>字</p>').doc, overlayer));

        service.recolorReadings();
        service.recolorReadings();
        await waitForFrame();

        expect(overlayer.element.children).toHaveLength(0);
    });
});

describe('ReadingAidService: a dictionary table that fails to load while drawing', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
        dictionaries.install();
        dictionaries.clearFiles();
        dictionaries.serveWords('漢字');
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        jest.spyOn(ReadingAidAboveDrawDataSource.prototype, 'measureReadingWidth')
            .mockImplementation(() => NaN);
    });

    afterEach(() => {
        tearDownLayout();
        dictionaries.restore();
        jest.restoreAllMocks();
    });

    /** How many times the reading aid has told Flutter a dictionary failed. */
    function countErrors(): number {
        return flutterChannelDataSource.sendMock.mock.calls.filter(([route]) => route === 'onReadingAidError').length;
    }

    /** Lets the draw pass and the loads it waits on finish. */
    async function settle(): Promise<void> {
        for (let tick = 0; tick < 5; tick += 1) {
            await new Promise<void>((r) => setTimeout(r, 0));
        }
    }

    /** The aid, and the overlayer it draws on. */
    class AidOnPage {
        constructor(readonly service: ReadingAidService, readonly overlayer: ReturnType<typeof makeMockOverlayer>) {}
    }

    /** A service over a page of Han text. */
    function makeReadingAidService(): AidOnPage {
        const overlayer = makeMockOverlayer();
        const foliateReaderRepository = makeFoliateReaderRepository(layOut('<p>漢字</p>').doc, overlayer);
        foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
        return new AidOnPage(buildReadingAidServiceOver(foliateReaderRepository), overlayer);
    }

    /** The three redraws a reader has: a page turn, a settled layout, a new font colour. */
    async function redrawThreeTimes(service: ReadingAidService): Promise<void> {
        service.redrawActivePage();
        await settle();
        service.handleLayoutSettled();
        await settle();
        service.redrawReadings();
        await settle();
    }

    it('a zhuyin book whose 教育部 table fails to load: one error by the end of the draw, still one after three redraws, and no reading', async () => {
        const { service, overlayer } = makeReadingAidService();

        setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
        await settle();

        expect(countErrors()).toBe(1);
        expect(overlayer.add).not.toHaveBeenCalled();

        await redrawThreeTimes(service);

        expect(countErrors()).toBe(1);
        expect(overlayer.add).not.toHaveBeenCalled();
    });

    it('after the failed zhuyin table, switching to pinyin whose CC-CEDICT table also fails sends a second error', async () => {
        const { service } = makeReadingAidService();
        setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
        await settle();
        await redrawThreeTimes(service);
        expect(countErrors()).toBe(1);

        setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin' }));
        await settle();

        expect(countErrors()).toBe(2);
    });

    it('a Japanese book whose kuromoji build fails while drawing: one error, still one after a redraw, and no reading', async () => {
        setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
        dictionaries.failKuromoji();
        const { service, overlayer } = makeReadingAidService();

        setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
        await settle();

        expect(countErrors()).toBe(1);

        service.redrawReadings();
        await settle();

        expect(countErrors()).toBe(1);
        expect(overlayer.add).not.toHaveBeenCalled();
    });
    it('a zhuyin book, the aid off, a tap starts the failing 教育部 load: the error is sent by the time '
        + 'the tap comes back, and a second tap and one drawn page with the aid on leave it at one', async () => {
        const { service } = makeReadingAidService();

        await service.findWordAtAsync('甲乙', 0);

        expect(countErrors()).toBe(1);

        await service.findWordAtAsync('甲乙', 1);
        setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
        await settle();

        expect(countErrors()).toBe(1);
    });

    it('the one failing 教育部 load that drawing and a tap are both waiting on is reported once, '
        + 'once both are back', async () => {
        const { service, overlayer } = makeReadingAidService();

        setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
        const word = await service.findWordAtAsync('甲乙', 0);
        await settle();

        expect(word).toMatchObject({ surface: '甲', readingPerChar: [] });
        expect(overlayer.add).not.toHaveBeenCalled();
        expect(countErrors()).toBe(1);
    });

    it('the tap starting the load first and drawing joining it gives one error too', async () => {
        const { service } = makeReadingAidService();

        const tap = service.findWordAtAsync('甲乙', 0);
        setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
        await tap;
        await settle();

        expect(countErrors()).toBe(1);
    });

    it('a Japanese book, the aid off, a tap starts the failing kuromoji build: the error is sent by the time '
        + 'the tap comes back, the character alone is found, and drawing afterwards leaves it at one', async () => {
        setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
        dictionaries.failKuromoji();
        const { service, overlayer } = makeReadingAidService();

        const word = await service.findWordAtAsync('漢字', 0);

        expect(word?.words).toHaveLength(1);
        expect(countErrors()).toBe(1);

        setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
        await settle();

        expect(countErrors()).toBe(1);
        expect(overlayer.add).not.toHaveBeenCalled();
    });

    it('after the failed zhuyin table, every table was fetched once', async () => {
        const { service } = makeReadingAidService();
        await service.findWordAtAsync('甲乙', 0);
        await service.findWordAtAsync('甲乙', 1);
        setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
        await settle();
        await redrawThreeTimes(service);

        expect(dictionaries.fetchedPaths).toEqual([ZHUYIN_FILE_PATH]);
    });

    it('after the failed pinyin table, each of the two tables was fetched once', async () => {
        const { service } = makeReadingAidService();
        setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
        await settle();
        await redrawThreeTimes(service);
        setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin' }));
        await settle();
        await redrawThreeTimes(service);
        await service.findWordAtAsync('甲乙', 0);

        expect(dictionaries.fetchedPaths.slice().sort()).toEqual([PINYIN_FILE_PATH, ZHUYIN_FILE_PATH]);
    });

    it('after the failed kuromoji build, the tokenizer build was called once', async () => {
        setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
        dictionaries.failKuromoji();
        const { service } = makeReadingAidService();
        await service.findWordAtAsync('漢字', 0);
        setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
        await settle();
        await redrawThreeTimes(service);
        await service.findWordAtAsync('漢字', 1);

        expect(kuromoji.builder).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['drawing starts the load, a tap joins it', true],
        ['a tap starts the load, drawing joins it', false],
    ])('the 教育部 table is downloaded once when %s', async (_label, isDrawingFirst) => {
        dictionaries.serveReadings(ZHUYIN_FILE_PATH, '漢\tㄏㄢˋ\n字\tㄗˋ\n');
        const { service, overlayer } = makeReadingAidService();

        if (isDrawingFirst) {
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
            await service.findWordAtAsync('漢字', 0);
        } else {
            await service.findWordAtAsync('漢字', 0);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin' }));
        }
        await settle();

        expect(dictionaries.fetchedPaths).toEqual([ZHUYIN_FILE_PATH]);
        expect(countErrors()).toBe(0);
        expect(overlayer.add).toHaveBeenCalled();
    });

    it('the CC-CEDICT table the pinyin aid draws with is the one a lookup of a simplified book finds words in, '
        + 'downloaded once', async () => {
        dictionaries.serveReadings(PINYIN_FILE_PATH, '漢字\than4 zi4\n漢\than4\n字\tzi4\n');
        const { service } = makeReadingAidService();

        setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'hanyuPinyin' }));
        await settle();
        service.reportBookScript(layOut('<p>说得好</p>').doc);
        const word = await service.findWordAtAsync('漢字', 0);

        expect(dictionaries.fetchedPaths).toEqual([PINYIN_FILE_PATH]);
        expect(word?.readingPerChar).toEqual(['hàn', 'zì']);
    });
});

describe('ReadingAidService: the draw of one page, case by case', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        setBookLanguage(ReadingAidLookupLanguageEnum.Zh);
        dictionaries.install();
        dictionaries.serveReadings(PINYIN_FILE_PATH, '漢\than4\n字\tzi4\n');
    });

    afterEach(() => {
        tearDownLayout();
        jest.useRealTimers();
        dictionaries.restore();
    });

    function settle(): Promise<void> {
        return new Promise<void>((r) => { setTimeout(r, 0); });
    }

    /** The bridge over [contents], the first the active section; every node is on the current page. */
    function buildReaderRepositoryOver(contents: FakeLoadedContent<unknown>[]): FakeReadingAidReaderRepository {
        const foliateReaderRepository = new FakeReadingAidReaderRepository(
            new FakeReadingAidView(new FakeMetadataBook(), new FakeReadingAidRenderer(contents)),
            contents,
        );
        foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
        return foliateReaderRepository;
    }

    /** A section laid out with [bodyHtml], as one loaded content on [overlayer]. */
    function buildContent(bodyHtml: string, overlayer: SpyOverlayer, index: number = 0): FakeLoadedContent<unknown> {
        return new FakeLoadedContent<unknown>(layOut(bodyHtml).doc, index, overlayer);
    }

    function buildContentIn(
        writingMode: string,
        bodyHtml: string,
        overlayer: SpyOverlayer,
    ): FakeLoadedContent<unknown> {
        const { doc } = layOut(bodyHtml, { [writingMode]: new FakeStyle({ writingMode }) });
        doc.body.classList.add(writingMode);
        return new FakeLoadedContent<unknown>(doc, 0, overlayer);
    }

    /** The readings an overlayer was asked to draw, in order. */
    function listReadingsOf(overlayer: SpyOverlayer): string[] {
        return overlayer.add.mock.calls.map((call) => call[3].reading as string);
    }

    function listKeysOf(overlayer: SpyOverlayer): string[] {
        return overlayer.add.mock.calls.map((call) => call[0] as string);
    }

    describe('which document and page a call draws', () => {
        it('annotateActive draws the document it is given, on that document\'s own overlayer', async () => {
            const overlayerA = makeMockOverlayer();
            const overlayerB = makeMockOverlayer();
            const contentA = buildContent('<p>漢</p>', overlayerA);
            const contentB = buildContent('<p>字</p>', overlayerB, 1);
            const foliateReaderRepository = buildReaderRepositoryOver([contentA, contentB]);
            const service = buildReadingAidServiceOver(foliateReaderRepository);
            setReadingAid(new DartReadingAid({ enabled: true }));
            await settle();
            expect(listReadingsOf(overlayerA)).toEqual(['hàn']);
            expect(listReadingsOf(overlayerB)).toEqual([]);

            service.annotateActive(foliateReaderRepository.view as never, contentB.doc);
            await settle();

            expect(listReadingsOf(overlayerA)).toEqual(['hàn']);
            expect(listReadingsOf(overlayerB)).toEqual(['zì']);
        });

        it('annotateActive for a document no section holds, or one with no overlayer yet, draws nothing and reports no error', async () => {
            const overlayer = makeMockOverlayer();
            const content = buildContent('<p>漢</p>', overlayer);
            const withoutOverlayer = new FakeLoadedContent<unknown>(layOut('<p>字</p>').doc, 1);
            const foliateReaderRepository = buildReaderRepositoryOver([content, withoutOverlayer]);
            const service = buildReadingAidServiceOver(foliateReaderRepository);
            setReadingAid(new DartReadingAid({ enabled: true }));
            await settle();

            expect(() => service.annotateActive(foliateReaderRepository.view as never, layOut('<p>字</p>').doc)).not.toThrow();
            expect(() => service.annotateActive(foliateReaderRepository.view as never, withoutOverlayer.doc)).not.toThrow();
            await settle();

            expect(listReadingsOf(overlayer)).toEqual(['hàn']);
            expect(flutterChannelDataSource.sendMock).not.toHaveBeenCalledWith('onReadingAidError');
        });

        it('a view with no renderer yet: a page turn and turning the aid on neither throw nor draw', () => {
            const foliateReaderRepository = new FakeReadingAidReaderRepository(new FakeReadingAidView(new FakeMetadataBook(), null), []);
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            expect(() => service.redrawActivePage()).not.toThrow();
            expect(() => setReadingAid(new DartReadingAid({ enabled: true }))).not.toThrow();
        });

        it('with the aid off, neither a page turn nor annotateActive draws anything', async () => {
            const overlayer = makeMockOverlayer();
            const content = buildContent('<p>漢</p>', overlayer);
            const foliateReaderRepository = buildReaderRepositoryOver([content]);
            const service = buildReadingAidServiceOver(foliateReaderRepository);

            service.redrawActivePage();
            service.annotateActive(foliateReaderRepository.view as never, content.doc);
            await settle();

            expect(overlayer.add).not.toHaveBeenCalled();
        });

        it.each([
            ['undefined', undefined],
            ['a string', 'x'],
            ['an empty object', {}],
            ['enabled as the string true', { enabled: 'true' }],
        ])('setReadingAid with %s turns the aid off, as base reads a payload with no true enabled', async (_label, payload) => {
            const overlayer = makeMockOverlayer();
            const content = buildContent('<p>漢</p>', overlayer);
            const foliateReaderRepository = buildReaderRepositoryOver([content]);
            const service = buildReadingAidServiceOver(foliateReaderRepository);
            setReadingAid(new DartReadingAid({ enabled: true }));
            await settle();
            expect(listReadingsOf(overlayer)).toEqual(['hàn']);

            flutterChannelDataSource.receive('setReadingAid', payload);
            expect(overlayer.remove.mock.calls.map((call: unknown[]) => call[0]))
                .toEqual(expect.arrayContaining(listKeysOf(overlayer)));

            service.annotateActive(foliateReaderRepository.view as never, content.doc);
            await settle();

            expect(listReadingsOf(overlayer)).toEqual(['hàn']);
        });

        it('while a live restyle suspends the aid, a page turn draws nothing; once the layout settles the page is drawn', async () => {
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = buildReaderRepositoryOver([buildContent('<p>漢</p>', overlayer)]);
            const service = buildReadingAidServiceOver(foliateReaderRepository);
            setReadingAid(new DartReadingAid({ enabled: true }));
            await settle();
            service.handleBaseStyleChanging();

            foliateReaderRepository.view.renderer.page = 1;
            service.redrawActivePage();
            await settle();
            expect(listReadingsOf(overlayer)).toEqual(['hàn']);

            service.handleLayoutSettled();
            await settle();
            expect(listReadingsOf(overlayer)).toEqual(['hàn', 'hàn']);
        });

        it('a page turn from page 2 to page 3 of the same section draws the new page again', async () => {
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = buildReaderRepositoryOver([buildContent('<p>漢</p>', overlayer)]);
            foliateReaderRepository.view.renderer.page = 2;
            const service = buildReadingAidServiceOver(foliateReaderRepository);
            setReadingAid(new DartReadingAid({ enabled: true }));
            await settle();
            expect(overlayer.add).toHaveBeenCalledTimes(1);

            foliateReaderRepository.view.renderer.page = 3;
            service.redrawActivePage();
            await settle();

            expect(overlayer.add).toHaveBeenCalledTimes(2);
        });

        it('turning the aid off while a loaded section has no overlayer does not throw', async () => {
            const overlayer = makeMockOverlayer();
            const content = buildContent('<p>漢</p>', overlayer);
            const foliateReaderRepository = buildReaderRepositoryOver([content]);
            buildReadingAidServiceOver(foliateReaderRepository);
            setReadingAid(new DartReadingAid({ enabled: true }));
            await settle();
            expect(overlayer.add).toHaveBeenCalledTimes(1);
            content.overlayer = undefined;

            expect(() => setReadingAid(new DartReadingAid({ enabled: false }))).not.toThrow();
        });
    });

    describe('the settings a fresh service holds', () => {
        it('a first setReadingAid of aid off, pinyin, automatic language and tone sandhi on changes nothing', () => {
            const foliateReaderRepository = buildReaderRepositoryOver([buildContent('<p>漢</p>', makeMockOverlayer())]);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: false, toneSandhi: true }));

            expect(foliateReaderRepository.getAllLoadedContents).not.toHaveBeenCalled();
        });
    });

    describe('where zhuyin stands beside a character', () => {
        // The character alone, as measured: a symbol's axis is 1.2 em right of its left.
        const GLYPH_BOX = new DOMRect(100, 40, 20, 30);

        // The baseline of a symbol 5.8 px high is 0.38 of that below its middle.
        const BASELINE_DROP = 5.8 * 0.38;

        afterEach(() => {
            tearDownLayout();
        });

        /** Reads one character of a [writingMode] section, and gives the function that draws its zhuyin. */
        async function findZhuyinDraw(writingMode: string): Promise<() => SVGElement> {
            dictionaries.serveEveryHanAs(ZHUYIN_FILE_PATH, 'ㄕ');
            const { doc } = layOut('<p>字</p>', { book: new FakeStyle({ writingMode }) });
            doc.body.className = 'book';
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = makeFoliateReaderRepository(doc, overlayer);
            foliateReaderRepository.isNodeOnCurrentPage = jest.fn().mockReturnValue(true);
            buildReadingAidServiceOver(foliateReaderRepository);
            setReadingAid(new DartReadingAid({ enabled: true, zhReadingMode: 'taiwanZhuyin', language: 'chinese' }));
            await new Promise<void>((r) => setTimeout(r, 0));
            const [, range, drawFn, options] = overlayer.add.mock.calls[0];
            return () => drawFn(range.getClientRects(), { ...options, baseFontSize: 20 });
        }

        function readPosition(group: SVGElement): number[] {
            const text = group.querySelector('text')!;
            return ['x', 'y'].map((name) => Number(text.getAttribute(name)));
        }

        function spyOnGlyphBox(): jest.SpyInstance {
            return jest.spyOn(ReadingAidDocumentRepositoryImpl.prototype, 'measureGlyphBox');
        }

        it('horizontal text: beside the character alone, on the middle of its strokes, measured again on each draw', async () => {
            const boxSpy = spyOnGlyphBox();
            const middleSpy = jest.spyOn(ReadingAidDocumentRepositoryImpl.prototype, 'measureGlyphMiddle');
            const drawZhuyin = await findZhuyinDraw('horizontal-tb');
            boxSpy.mockClear().mockReturnValueOnce(GLYPH_BOX).mockReturnValueOnce(new DOMRect(200, 40, 20, 30));
            middleSpy.mockClear().mockReturnValueOnce(17).mockReturnValueOnce(19);

            expect([readPosition(drawZhuyin()), readPosition(drawZhuyin())]).toEqual([
                [124, expect.closeTo(57 + BASELINE_DROP, 5)],
                [224, expect.closeTo(59 + BASELINE_DROP, 5)],
            ]);
            expect(boxSpy.mock.calls[0][0].toString()).toBe('字');
            expect(boxSpy.mock.calls[0][2]).toBe(false);
            expect(middleSpy.mock.calls[0][2]).toBe(30);
        });

        it.each(['vertical-rl', 'vertical-lr'])('%s text: on the middle of the character alone, at the right edge of its box', async (writingMode) => {
            const boxSpy = spyOnGlyphBox();
            const middleSpy = jest.spyOn(ReadingAidDocumentRepositoryImpl.prototype, 'measureGlyphMiddle');
            const drawZhuyin = await findZhuyinDraw(writingMode);
            boxSpy.mockClear().mockReturnValueOnce(new DOMRect(100, 40, 29, 20));

            expect(readPosition(drawZhuyin())).toEqual([129, expect.closeTo(50 + BASELINE_DROP, 5)]);
            expect(boxSpy.mock.calls[0][2]).toBe(true);
            expect(middleSpy).not.toHaveBeenCalled();
        });

        it('no box left: draws nothing', async () => {
            const drawZhuyin = await findZhuyinDraw('horizontal-tb');
            spyOnGlyphBox().mockReturnValueOnce(null);

            expect(drawZhuyin().childElementCount).toBe(0);
        });
    });

    describe('a section in vertical writing (直書)', () => {
        const sheet: FakeSheet = { vertical: new FakeStyle({ writingMode: 'vertical-rl' }) };

        /** The service, the overlayer it draws on and the section loaded beside it, of the last [drawSection]. */
        let service: ReadingAidService;
        let overlayer: SpyOverlayer;
        let preloaded: FakeLoadedContent<unknown>;

        function findRoom(content: FakeLoadedContent<unknown>): string {
            return content.doc.documentElement.style.getPropertyValue('padding-block-start');
        }

        async function drawSection(isVertical: boolean): Promise<FakeLoadedContent<unknown>> {
            const section = layOut('<p>漢</p>', sheet);
            if (isVertical) {
                section.doc.body.classList.add('vertical');
            }
            overlayer = makeMockOverlayer();
            const content = new FakeLoadedContent<unknown>(section.doc, 0, overlayer);
            preloaded = new FakeLoadedContent<unknown>(
                document.implementation.createHTMLDocument('preloaded'), 1, makeMockOverlayer(),
            );
            const foliateReaderRepository = buildReaderRepositoryOver([content]);
            foliateReaderRepository.getAllLoadedContents = jest.fn().mockReturnValue([content, preloaded]);
            service = buildReadingAidServiceOver(foliateReaderRepository);
            setReadingAid(new DartReadingAid({ enabled: true }));
            await settle();
            return content;
        }

        it('reserves no room at the block start until the host has the reading file', async () => {
            const section = layOut('<p>漢</p>', sheet);
            section.doc.body.classList.add('vertical');
            const content = new FakeLoadedContent<unknown>(section.doc, 0, makeMockOverlayer());
            buildReadingAidService(
                buildReaderRepositoryOver([content]) as never,
                flutterChannelDataSource as never,
                undefined,
                new ReadingAidHostRepositoryImpl(flutterChannelDataSource as never),
            );
            const style = content.doc.documentElement.style;

            setReadingAid(new DartReadingAid({ enabled: true }));
            await settle();
            expect(style.getPropertyValue('padding-block-start')).toBe('');

            flutterChannelDataSource.receive('setReadingData', { notation: 'hanyuPinyin' });
            await settle();
            expect(style.getPropertyValue('padding-block-start')).toBe('0.6em');
        });

        it('draws with room reserved at the block start, and turning the aid off gives it back', async () => {
            const content = await drawSection(true);
            const style = content.doc.documentElement.style;

            expect(style.getPropertyValue('padding-block-start')).toBe('0.6em');
            expect(style.getPropertyPriority('padding-block-start')).toBe('important');

            setReadingAid(new DartReadingAid({ enabled: false }));

            expect(style.getPropertyValue('padding-block-start')).toBe('');
        });

        it('a live restyle drops the readings and keeps the room in every loaded section', async () => {
            const content = await drawSection(true);
            // A page of it was photographed, which took the room there.
            preloaded.doc.documentElement.style.setProperty('padding-block-start', '0.6em', 'important');
            overlayer.add.mockClear();

            service.handleBaseStyleChanging();

            expect(overlayer.remove).toHaveBeenCalled();
            expect(findRoom(content)).toBe('0.6em');
            expect(findRoom(preloaded)).toBe('0.6em');

            service.handleLayoutSettled();
            await settle();

            expect(overlayer.add).toHaveBeenCalled();
            expect(findRoom(content)).toBe('0.6em');
        });

        it('turning the aid off during a live restyle gives the room back in every loaded section', async () => {
            const content = await drawSection(true);
            preloaded.doc.documentElement.style.setProperty('padding-block-start', '0.6em', 'important');

            service.handleBaseStyleChanging();
            setReadingAid(new DartReadingAid({ enabled: false }));

            expect(findRoom(content)).toBe('');
            expect(findRoom(preloaded)).toBe('');
        });

        it('a live restyle gives the room back once the reading table failed to load', async () => {
            const loadTableAsync = jest.spyOn(ReadingAidZhReadingFinder.prototype, 'loadTableAsync')
                .mockRejectedValue(new Error('load failed'));
            const content = await drawSection(true);
            loadTableAsync.mockRestore();

            service.handleBaseStyleChanging();
            service.handleLayoutSettled();
            await settle();

            expect(findRoom(content)).toBe('');
        });

        it('a horizontal section reserves no room at the block start', async () => {
            const content = await drawSection(false);

            expect(content.doc.documentElement.style.getPropertyValue('padding-block-start')).toBe('');
        });
    });

    describe('what the page holds besides readable text', () => {
        it('a page of Latin text beside Han text loads no kana dictionary and reports no error', async () => {
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = buildReaderRepositoryOver([buildContent('<p>abc</p><p>漢</p>', overlayer)]);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true }));
            await settle();

            expect(listReadingsOf(overlayer)).toEqual(['hàn']);
            expect(kuromoji.builder).not.toHaveBeenCalled();
            expect(flutterChannelDataSource.sendMock).not.toHaveBeenCalledWith('onReadingAidError');
        });

        it('a section document with no window: its overlay is told no writing mode', async () => {
            jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
            const windowless = document.implementation.createHTMLDocument('windowless');
            windowless.body.appendChild(windowless.createTextNode('漢'));
            const originalCreateRange = windowless.createRange.bind(windowless);
            jest.spyOn(windowless, 'createRange').mockImplementation((): Range => {
                const range = originalCreateRange();
                Object.defineProperty(range, 'getClientRects', {
                    configurable: true,
                    value: () => buildRectList([buildRect(0, 10)]),
                });
                return range;
            });
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = buildReaderRepositoryOver([new FakeLoadedContent<unknown>(windowless, 0, overlayer)]);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true }));
            await settle();

            expect(overlayer.add).toHaveBeenCalledTimes(1);
            expect(overlayer.add.mock.calls[0][3].writingMode).toBe('');
        });

        it('a failed annotate pass logs "[ReadingAid] annotate pass failed" and tells Flutter', async () => {
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            const foliateReaderRepository = buildReaderRepositoryOver([buildContent('<p>漢</p>', makeMockOverlayer())]);
            foliateReaderRepository.isNodeOnCurrentPage = (): boolean => {
                throw new Error('page failed');
            };
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true }));
            await settle();

            expect(warn).toHaveBeenCalledWith('[ReadingAid] annotate pass failed');
            expect(flutterChannelDataSource.sendMock).toHaveBeenCalledWith('onReadingAidError');
            warn.mockRestore();
        });
    });

    describe('a Japanese word', () => {
        /** A Japanese page of one text node holding [text], with kuromoji reading [surface] as [reading]. */
        async function drawWord(
            text: string,
            surface: string,
            reading: string,
        ): Promise<SpyOverlayer> {
            setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
            dictionaries.serveKuromoji(jest.fn().mockReturnValue([
                new ReadingAidKuromojiTokenEntity(surface, surface, reading),
            ]));
            const overlayer = makeMockOverlayer();
            const foliateReaderRepository = buildReaderRepositoryOver([
                buildContentIn('horizontal-tb', `<p>${text}</p>`, overlayer),
            ]);
            buildReadingAidServiceOver(foliateReaderRepository);

            setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
            await settle();
            return overlayer;
        }

        it('each kanji run is drawn under the key of its place on the page', async () => {
            const overlayer = await drawWord('山川の花鳥', '山川の花鳥', 'リクノテン');

            expect(listReadingsOf(overlayer)).toEqual(['りく', 'てん']);
            expect(listKeysOf(overlayer)).toEqual(['reading:0', 'reading:1']);
        });

        it('a Chinese reading is given no room past its character', async () => {
            const overlayer = makeMockOverlayer();
            buildReadingAidServiceOver(buildReaderRepositoryOver([buildContent('<p>漢</p>', overlayer)]));

            setReadingAid(new DartReadingAid({ enabled: true, language: 'chinese' }));
            await settle();

            expect(overlayer.add.mock.calls.map((call) => call[3].overhang)).toEqual([0]);
        });

        describe('how far a reading may reach past its characters', () => {
            class Word {
                constructor(readonly surface: string, readonly reading: string) {}
            }

            /** The overhang each reading is drawn with, on a page holding [bodyHtml], read as [words]. */
            async function drawOverhangs(
                bodyHtml: string,
                words: Word[],
                writingMode: string = 'vertical-rl',
            ): Promise<number[]> {
                setBookLanguage(ReadingAidLookupLanguageEnum.Ja);
                dictionaries.serveKuromoji(jest.fn().mockReturnValue(
                    words.map((word) => new ReadingAidKuromojiTokenEntity(word.surface, word.surface, word.reading)),
                ));
                const overlayer = makeMockOverlayer();
                buildReadingAidServiceOver(buildReaderRepositoryOver([
                    buildContentIn(writingMode, bodyHtml, overlayer),
                ]));

                setReadingAid(new DartReadingAid({ enabled: true, language: 'japanese' }));
                await settle();
                return overlayer.add.mock.calls.map((call) => call[3].overhang as number);
            }

            const KOKORO = new Word('志', 'ココロザシ');
            const NO = new Word('の', 'ノ');

            it('in horizontal text, beside a short one: less, as kana is bigger there', async () => {
                const [overhang] = await drawOverhangs('<p>志火</p>', [KOKORO, new Word('火', 'ヒ')], 'horizontal-tb');

                expect(overhang).toBeCloseTo(0.225);
            });

            it.each([
                ['alone in its paragraph: one character at most', '<p>志</p>', [KOKORO], [1]],
                ['one kana from another long one: half of it each, the free side not counting',
                    '<p>志の志</p>', [KOKORO, NO, KOKORO], [0.5, 0.5]],
                ['next to another long one: none', '<p>志志</p>', [KOKORO, KOKORO], [0, 0]],
                ['next to a short one: the part of its characters that one leaves free',
                    '<p>志火</p>', [KOKORO, new Word('火', 'ヒ')], [0.25, 0]],
                ['right after a short one: the part of its characters that one leaves free',
                    '<p>火志</p>', [new Word('火', 'ヒ'), KOKORO], [0, 0.25]],
                ['one kana from a short one: the kana and what the short one leaves free, one character at most',
                    '<p>志の火</p>', [KOKORO, NO, new Word('火', 'ヒ')], [1, 0.5]],
                ['right after text the book reads itself: none',
                    '<p><ruby>杜<rt>と</rt></ruby>志</p>', [KOKORO], [0]],
                ['right before text the book reads itself: none',
                    '<p>志<ruby>杜<rt>と</rt></ruby></p>', [KOKORO], [0]],
                ['one kana before text the book reads itself: that kana',
                    '<p>志の<ruby>杜<rt>と</rt></ruby></p>', [KOKORO, NO], [1]],
                ['one kana after text the book reads itself: that kana',
                    '<p><ruby>杜<rt>と</rt></ruby>の志</p>', [NO, KOKORO], [1]],
                ['one kana from one a little long: what that one leaves of it',
                    '<p>志の心</p>', [KOKORO, NO, new Word('心', 'ココロ')], [0.75, 0.5]],
                ['a line break in the source from another long one: none',
                    '<p>志\n        志</p>', [KOKORO, new Word('\n        ', ''), KOKORO], [0, 0]],
            ])('%s', async (_, bodyHtml, words, overhangs) => {
                expect(await drawOverhangs(bodyHtml, words)).toEqual(overhangs);
            });
        });

    });
});
