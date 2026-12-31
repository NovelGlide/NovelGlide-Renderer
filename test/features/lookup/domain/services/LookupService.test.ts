import { LookupWordLanguageEnum } from '@src/features/lookup/domain/entities/LookupWordLanguageEnum';
import { readBridgeCodesOf } from '../../../../support/BridgeCodes';
import { LookupDocumentRepositoryImpl } from '@src/features/lookup/data/repositories/LookupDocumentRepositoryImpl';
import { buildLookupDocumentRepository, pressLookup, releaseLookup } from '../../../../support/LookupTaps';
import { LookupHostRepositoryImpl } from '@src/features/lookup/data/repositories/LookupHostRepositoryImpl';
/**
 * Unit tests for `LookupService` (src/features/lookup/domain/services/LookupService.ts).
 *
 * **What this file pins:**
 * 1. `attachTapListener` idempotence — the same doc is only wired once.
 * 2. Tap-check logic — selection present or pointer moved > TAP_SLOP_PX bails.
 * 3. Surface-selection logic (the highest-risk user-facing correctness):
 *    - Japanese: `basic_form` (辞書形) preferred over `surface_form`;
 *      falls back to `surface_form` when `basic_form === '*'`.
 *    - Chinese: the single tapped Han character.
 *    - Kana tapped on a ZH book is definitively Japanese (kana guard).
 * 4. `onWordTapped` bridge payload shape — surface / cfi / lang / rect.
 * 5. isHan / isKana guards — non-CJK tap silently bails (no bridge call).
 * 6. `_findCaretRangeFromPoint` fallback — `caretPositionFromPoint` (spec API)
 *    used when `caretRangeFromPoint` (WebKit/Blink) is absent; null from
 *    both → bail.
 *
 * **Test design techniques:**
 * - **Decision-table** — (language, tappedChar class, basic_form value)
 *   → surface sent. Two axes: {ja, zh} × {Han, kana} × {basic_form, '*'}.
 * - **State-transition** — attachTapListener idempotence.
 * - **Equivalence partitioning** — isHan / isKana guard inputs.
 * - **Error guessing** — caretRangeFromPoint returns null, zero-size rect,
 *   no matching content section.
 * - **Mutation sensitivity** — the `basic_form !== '*'` guard: if removed,
 *   the matching test goes red (falls back to '*' literal as the surface).
 *
 * It also pins the onWordTapped payload sent to the host, the async race of an
 * unavailable tokenizer, and the kana vs Han classification.
 *
 * **Note on PointerEvent / caretRangeFromPoint:** jsdom does not implement
 * either. Tests hand the service the taps its repository reads (`pressLookup` and
 * `releaseLookup`, test/support/LookupTaps.ts), and stub
 * `caretRangeFromPoint` on the document when the full lookup path needs
 * to run. This approach follows the pattern used by existing service tests.
 *
 * **Note on visibility:** these documents are not laid out, so every tapped
 * text node is taken as one the reader can see
 * (`BookTextBlockDataSource.isVisibleOnPage` stubbed to true). Taps on hidden
 * text are pinned on a laid-out section in
 * `LookupService.hiddenText.test.ts`.
 */

jest.mock('@sglkc/kuromoji', () => ({
    builder: jest.fn(),
}));

import { LookupEnglishWordFinder } from '@src/features/lookup/domain/services/lookup/LookupEnglishWordFinder';
import { LookupSentenceFinder } from '@src/features/lookup/domain/services/lookup/LookupSentenceFinder';
import { LookupService } from '@src/features/lookup/domain/services/LookupService';
import { FakeLookupReaderRepository } from '../../../../support/FakeLookupReaderRepository';
import { ReadingAidLookupLanguageEnum } from '@src/features/reading-aid/domain/entities/ReadingAidLookupLanguageEnum';
import { FakeFlutterChannelDataSource } from '../../../../support/FakeFlutterChannelDataSource';
import { BookTextBlockDataSource } from '@src/core/book-text/data/data_sources/BookTextBlockDataSource';
import { ReadingAidBookWordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidBookWordEntity';
import { ReadingAidInnerWordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidInnerWordEntity';
import { ReadingAidWordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidWordEntity';
import { ReadingAidFuriganaRunEntity } from '@src/features/reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import { LookupReadingAid } from '../../../../support/LookupReadingAid';
import { buildLoneZhWord } from '../../../../support/ReadingAidWords';
import { FakeLoadedContent } from '../../../../support/FakeLoadedContent';
import { SpyOverlayer } from '../../../../support/SpyOverlayer';
import { firePointer } from '../../../../support/FirePointer';
import { TextMarkColorRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkColorRepositoryImpl';
import { buildTextMarkColorRepository } from '../../../../support/TextMarkParts';

const flutterChannelDataSource = new FakeFlutterChannelDataSource();
const mockSend = flutterChannelDataSource.sendMock;

/**
 * The reading aid the service asks which character can be looked up and which
 * word a tap falls in; each test sets the word it finds.
 */
const readingAid = new LookupReadingAid(flutterChannelDataSource);
const findWord = readingAid.findWord;

/** A `LookupService` over [foliateReaderRepository], the fake channel and the reading aid. */
function buildLookupService(foliateReaderRepository: FakeLookupReaderRepository): LookupService {
    return new LookupService(new LookupHostRepositoryImpl(flutterChannelDataSource), foliateReaderRepository as never, readingAid.service, buildLookupDocumentRepository(), new LookupEnglishWordFinder(), new LookupSentenceFinder(), buildTextMarkColorRepository());
}

/** A Chinese word of [surface] the reading aid finds at [start], with the readings of its characters. */
function buildZhWord(start: number, surface: string, readingPerChar: string[] = []): ReadingAidWordEntity {
    return buildLoneZhWord(start, surface, { readingPerChar });
}

/** A Japanese word of [surface] the reading aid finds at [start]: its whole-word [reading] and display [runs]. */
function buildJaWord(
    start: number,
    length: number,
    surface: string,
    reading: string,
    runs: ReadingAidWordEntity['runs'] = [],
): ReadingAidWordEntity {
    const word = new ReadingAidBookWordEntity(start, surface.slice(0, length), []);
    return new ReadingAidWordEntity(ReadingAidLookupLanguageEnum.Ja, [word], 0, surface, reading, [], runs, [], [], []);
}

// ── Helpers ───────────────────────────────────────────────────────────────

function makeMinimalFoliateReaderRepository(): FakeLookupReaderRepository {
    return new FakeLookupReaderRepository();
}

/**
 * Patch a Range instance so `getBoundingClientRect` returns a non-zero rect.
 * jsdom has no layout engine so all ranges return a zero rect by default;
 * this makes the production null-rect bail guard in `_lookUpWordAsync` pass.
 * `getClientRects`, which jsdom lacks, answers with no boxes, so the
 * hit-test keeps the character after the caret.
 */
function patchRangeRect(range: Range): Range {
    (range as any).getBoundingClientRect = (): DOMRect =>
        new DOMRect(10, 20, 30, 15);
    (range as any).getClientRects = (): DOMRect[] => [];
    return range;
}

/** A glyph box from its left / top edge and size. */
function makeGlyphBox(left: number, top: number, width: number, height: number): DOMRect {
    return new DOMRect(left, top, width, height);
}

/**
 * Lay [text] out as one glyph per UTF-16 unit, glyph i having the boxes
 * [boxes[i]], and put the caret `caretRangeFromPoint` returns at
 * [caretOffset]. A range's `getClientRects` answers with the boxes of the
 * UTF-16 units from its start up to (not including) its end, so a collapsed
 * range has none, as in a browser.
 */
function stubGlyphLayout(
    doc: Document,
    text: string,
    boxes: DOMRect[][],
    caretOffset: number,
): void {
    const textNode = doc.createTextNode(text);
    doc.body.appendChild(textNode);
    const originalCreateRange = doc.createRange.bind(doc);
    jest.spyOn(doc, 'createRange').mockImplementation((): Range => {
        const range = patchRangeRect(originalCreateRange());
        (range as any).getClientRects = (): DOMRect[] =>
            boxes.slice(range.startOffset, range.endOffset).flat();
        return range;
    });
    (doc as any).caretRangeFromPoint = jest.fn((): Range => {
        const range = doc.createRange();
        range.setStart(textNode, caretOffset);
        return range;
    });
}

/**
 * Stub `caretRangeFromPoint` on a document so the tap handler can resolve
 * a caret. Returns a minimal collapsed Range pointing at `offset` in `textNode`.
 * Also patches `doc.createRange` so any Range built inside `_lookUpWordAsync`
 * has a non-zero `getBoundingClientRect` (jsdom has no layout engine).
 */
function stubCaretRangeFromPoint(doc: Document, textNode: Text, offset: number): void {
    const originalCreateRange = doc.createRange.bind(doc);
    jest.spyOn(doc, 'createRange').mockImplementation((): Range => {
        return patchRangeRect(originalCreateRange());
    });

    (doc as any).caretRangeFromPoint = jest.fn((_x: number, _y: number): Range => {
        const range = doc.createRange();
        range.setStart(textNode, offset);
        range.setEnd(textNode, offset);
        return range;
    });
}

/**
 * Fire a synthetic pointer-down then pointer-up on the service's handlers
 * directly (bypassing PointerEvent which jsdom lacks). `moved` controls
 * whether the pointerup position exceeds TAP_SLOP_PX; `target` is the
 * element under the finger (the body, unless a test taps inside markup).
 */
function invokeHandlers(
    service: LookupService,
    doc: Document,
    opts: PointerOptions = new PointerOptions(),
): void {
    const x = opts.x ?? 50;
    const y = opts.y ?? 50;
    const upX = opts.moved ? x + 20 : x;
    const upY = y;
    const target = opts.target ?? doc.body;
    pressLookup(service, new FakePointer(x, y, target));
    releaseLookup(service, doc, new FakePointer(upX, upY, target));
}

// ── Test suite ────────────────────────────────────────────────────────────

/** Where a tap lands, and what it taps: the pointerup is `moved` 20 px along x from the pointerdown. */
class PointerOptions {
    constructor(
        readonly moved: boolean = false,
        readonly x?: number,
        readonly y?: number,
        readonly target?: Element,
    ) {}

    /** A tap whose pointerup is 20 px along x from its pointerdown. */
    static buildMovedTap(): PointerOptions {
        return new PointerOptions(true);
    }

    /** A tap on [target]. */
    static buildTapOn(target: Element): PointerOptions {
        return new PointerOptions(false, undefined, undefined, target);
    }

    /** A tap at ([x], [y]). */
    static buildTapAt(x: number, y: number): PointerOptions {
        return new PointerOptions(false, x, y);
    }
}

/** A pointer event of a finger at ([clientX], [clientY]) over [target]. */
class FakePointer {
    constructor(readonly clientX: number, readonly clientY: number, readonly target: Element) {}
}

/** The document a tap landed in, and the text node it tapped. */
class TappedText {
    constructor(readonly doc: Document, readonly textNode: Text) {}
}

/** A section document whose overlayer is a spy, as the view lists it. */
class OverlayedContent {
    readonly overlayer = new SpyOverlayer();

    readonly content: FakeLoadedContent;

    constructor(doc: Document) {
        this.content = new FakeLoadedContent(doc, 0, this.overlayer);
    }

    get add(): jest.Mock {
        return this.overlayer.add;
    }

    get remove(): jest.Mock {
        return this.overlayer.remove;
    }
}

/** A document a tap finds a word in, and the spies of its overlayer. */
class LookupReadyDoc {
    constructor(readonly doc: Document, readonly add: jest.Mock, readonly remove: jest.Mock) {}
}

describe('LookupService', () => {

    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
        // Default: every tap finds the one character under the finger.
        readingAid.findLoneCharacter();
    });

    // ── attachTapListener: idempotence (state-transition) ────────────────

    describe('attachTapListener — idempotence (state-transition)', () => {

        it('attaching the same document twice only wires listeners '
            + 'once (WeakSet dedup) — mutation pin: removing the WeakSet '
            + 'guard would call addEventListener twice', () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const service = buildLookupService(foliateReaderRepository);
            const doc = document.implementation.createHTMLDocument('test');
            const addSpy = jest.spyOn(doc, 'addEventListener');

            service.attachTapListener(doc);
            service.attachTapListener(doc);

            // pointerdown + pointerup = 2 listeners, wired once = 2 calls total.
            expect(addSpy).toHaveBeenCalledTimes(2);
        });

        it('attaching two different documents each wires listeners '
            + 'independently', () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const service = buildLookupService(foliateReaderRepository);
            const docA = document.implementation.createHTMLDocument('a');
            const docB = document.implementation.createHTMLDocument('b');
            const spyA = jest.spyOn(docA, 'addEventListener');
            const spyB = jest.spyOn(docB, 'addEventListener');

            service.attachTapListener(docA);
            service.attachTapListener(docB);

            expect(spyA).toHaveBeenCalledTimes(2);
            expect(spyB).toHaveBeenCalledTimes(2);
        });
    });

    // ── Tap check: selection / pointer movement (decision-table) ──────────

    describe('tap check — no bridge call on drag or selection '
        + '(decision-table, handlers invoked directly)', () => {

        it('a tap with an active non-collapsed text selection bails '
            + 'silently — no onWordTapped sent', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const service = buildLookupService(foliateReaderRepository);
            const doc = document.implementation.createHTMLDocument('test');

            // Plant a non-collapsed selection on the doc.
            const textNode = doc.createTextNode('selected');
            doc.body.appendChild(textNode);
            const range = doc.createRange();
            range.setStart(textNode, 0);
            range.setEnd(textNode, 4);
            const sel = doc.getSelection();
            if (sel) {
                sel.removeAllRanges();
                sel.addRange(range);
            }

            invokeHandlers(service, doc);
            await Promise.resolve();

            expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
        });

        it('pointer movement > TAP_SLOP_PX (8 px) bails — '
            + 'no onWordTapped sent (drag-to-select guard)', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const service = buildLookupService(foliateReaderRepository);
            const doc = document.implementation.createHTMLDocument('test');

            invokeHandlers(service, doc, PointerOptions.buildMovedTap()); // moves 20 px
            await Promise.resolve();

            expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
        });

        it('pointer movement exactly at TAP_SLOP_PX (8 px) is still '
            + 'a tap — boundary value; lookup proceeds past the tap check', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const service = buildLookupService(foliateReaderRepository);
            const doc = document.implementation.createHTMLDocument('test');
            const caretSpy = jest.fn().mockReturnValue(null);
            (doc as any).caretRangeFromPoint = caretSpy;

            pressLookup(service, { clientX: 50, clientY: 50 });
            releaseLookup(service, doc, { clientX: 58, clientY: 50, target: doc.body });
            await Promise.resolve();

            expect(caretSpy).toHaveBeenCalled();
        });

        it('pointer movement 7 px (one below slop) is treated as '
            + 'a tap — boundary value; lookup proceeds past the tap check', async () => {
            // 7 px < 8 px → tap accepted. The bail happens later at the
            // caret stage (no caretRangeFromPoint in this test) — but we
            // confirm the tap check itself passes by seeing no early exit before
            // the caret resolution attempt.
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const service = buildLookupService(foliateReaderRepository);
            const doc = document.implementation.createHTMLDocument('test');

            const caretSpy = jest.fn().mockReturnValue(null);
            (doc as any).caretRangeFromPoint = caretSpy;

            pressLookup(service, { clientX: 50, clientY: 50 });
            releaseLookup(service, doc, { clientX: 57, clientY: 50, target: doc.body });
            await Promise.resolve();

            // The tap check passed → the handler reached caretRangeFromPoint.
            expect(caretSpy).toHaveBeenCalled();
        });
    });

    // ── isHan / isKana guard — non-CJK tap bails (equivalence partitioning)

    describe('CJK character guard — non-CJK tap bails '
        + '(equivalence partitioning)', () => {

        it('tapping a Latin character does not trigger lookup', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const service = buildLookupService(foliateReaderRepository);
            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('hello');
            doc.body.appendChild(textNode);
            stubCaretRangeFromPoint(doc, textNode, 0); // offset 0 → 'h'

            invokeHandlers(service, doc);
            await Promise.resolve();

            expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
        });

        it('tapping a digit does not trigger lookup', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const service = buildLookupService(foliateReaderRepository);
            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('123');
            doc.body.appendChild(textNode);
            stubCaretRangeFromPoint(doc, textNode, 0);

            invokeHandlers(service, doc);
            await Promise.resolve();

            expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
        });
    });

    // ── caretRangeFromPoint fallback (error guessing) ────────────────────

    describe('_findCaretRangeFromPoint fallback (error guessing)', () => {

        it('when both caretRangeFromPoint and caretPositionFromPoint '
            + 'are absent (jsdom default), the handler bails silently after '
            + 'the tap check', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const service = buildLookupService(foliateReaderRepository);
            const doc = document.implementation.createHTMLDocument('test');

            // No caretRangeFromPoint stubbed — both APIs absent.
            invokeHandlers(service, doc);
            await Promise.resolve();

            expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
        });

        it('caretPositionFromPoint fallback is used when only '
            + 'caretPositionFromPoint is present (spec API path)', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const service = buildLookupService(foliateReaderRepository);
            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('中');
            doc.body.appendChild(textNode);

            // Stub spec API caretPositionFromPoint (NOT caretRangeFromPoint).
            const caretPosSpy = jest.fn(
                (_x: number, _y: number) => ({ offsetNode: textNode, offset: 0 }),
            );
            (doc as any).caretPositionFromPoint = caretPosSpy;

            foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);

            invokeHandlers(service, doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            // The fallback path was used.
            expect(caretPosSpy).toHaveBeenCalled();
        });
    });

    // ── What onWordTapped carries is the word the reading aid found ───────
    //
    // Which word a tap falls in (Japanese dictionary form, Chinese longest
    // word, kana in a Chinese book) is `ReadingAidService.findWordAtAsync`'s
    // answer, pinned in `ReadingAidService.findWord.test.ts`; the lookup sends
    // it on and builds the range, the CFI and the highlight around it.

    describe('the word the reading aid finds is the word sent '
        + '(decision-table: language × reading fields)', () => {

        /** Taps the first character of [text] and waits for the lookup. */
        async function tapFirstCharacterOf(text: string): Promise<TappedText> {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode(text);
            doc.body.appendChild(textNode);
            stubCaretRangeFromPoint(doc, textNode, 0);
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);

            const service = buildLookupService(foliateReaderRepository);
            invokeHandlers(service, doc);
            await new Promise<void>((r) => setTimeout(r, 0));
            return new TappedText(doc, textNode);
        }

        it('a word with no box on the page: nothing is sent, not even an error', async () => {
            findWord.mockResolvedValue(buildJaWord(0, 2, '食べる', 'タベ'));
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('食べる');
            doc.body.appendChild(textNode);
            // The caret lands in the text, but the word's range has a
            // zero-size box: it is laid out nowhere.
            const originalCreateRange = doc.createRange.bind(doc);
            jest.spyOn(doc, 'createRange').mockImplementation((): Range => {
                const range = originalCreateRange();
                (range as any).getBoundingClientRect = (): DOMRect => new DOMRect(0, 0, 0, 0);
                return range;
            });
            (doc as any).caretRangeFromPoint = (): Range => {
                const range = doc.createRange();
                range.setStart(textNode, 0);
                return range;
            };
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);

            const service = buildLookupService(foliateReaderRepository);
            invokeHandlers(service, doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(findWord).toHaveBeenCalled();
            expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
            expect(mockSend).not.toHaveBeenCalledWith('onReadingAidError');
        });

        it('a Japanese word: its surface, language and whole-word reading '
            + 'are sent, with no per-character reading', async () => {
            findWord.mockResolvedValue(buildJaWord(0, 2, '食べる', 'タベ'));

            await tapFirstCharacterOf('食べる');

            expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
                surface: '食べる',
                lang: 'ja',
                reading: 'タベ',
                readingPerChar: [],
            }));
        });

        it('a Chinese word of several characters: the whole word is the surface', async () => {
            findWord.mockResolvedValue(buildZhWord(0, '漢字'));

            await tapFirstCharacterOf('漢字');

            expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
                surface: '漢字',
                lang: 'zh',
                compound: '',
                words: [{ text: '漢字', forms: [] }],
                tappedIndex: 0,
            }));
        });

        it('a Chinese word with variant characters: the book\'s spelling, and the forms the reading aid gives', async () => {
            findWord.mockResolvedValue(buildLoneZhWord(0, '什麽', { standardForms: ['什麼'], interchangeForms: ['甚麼'] }));

            await tapFirstCharacterOf('什麽');

            expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
                surface: '什麽',
                standardForms: ['什麼'],
                interchangeForms: ['甚麼'],
            }));
        });

        it('sends the sentence the word is in, as the book writes it', async () => {
            findWord.mockResolvedValue(buildJaWord(0, 2, '食べる', 'タベ'));

            await tapFirstCharacterOf('食べました。寝ました。');

            expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
                sentence: { text: '食べました。', wordStart: 0, wordLength: 2 },
            }));
        });

        it('the one character found when no word covers the tap '
            + 'is the surface sent', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('中文');
            doc.body.appendChild(textNode);
            stubCaretRangeFromPoint(doc, textNode, 1);
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);

            invokeHandlers(buildLookupService(foliateReaderRepository), doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
                surface: '文',
                lang: 'zh',
            }));
        });

        it('a Chinese word: the per-character readings are sent, '
            + 'with no whole-word reading', async () => {
            findWord.mockResolvedValue(buildZhWord(0, '漢字', ['ㄏㄢˋ', 'ㄗˋ']));

            await tapFirstCharacterOf('漢字');

            expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
                surface: '漢字',
                reading: '',
                readingPerChar: ['ㄏㄢˋ', 'ㄗˋ'],
                runs: [],
            }));
        });

        it('a word the reading aid finds in Japanese while the tap is '
            + 'kana in a Chinese book is sent with lang "ja"', async () => {
            findWord.mockResolvedValue(buildJaWord(0, 1, 'ある', 'ア'));

            await tapFirstCharacterOf('あ');

            expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
                surface: 'ある',
                lang: 'ja',
            }));
        });

        it('the reading aid is asked for the text of the block and '
            + 'the offset of the tapped character', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('漢字テスト');
            doc.body.appendChild(textNode);
            stubCaretRangeFromPoint(doc, textNode, 4);
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);

            invokeHandlers(buildLookupService(foliateReaderRepository), doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(findWord).toHaveBeenCalledWith('漢字テスト', 4);
        });

        it('no word found (null: no dictionary, no covering token) '
            + 'sends no onWordTapped and no error', async () => {
            findWord.mockResolvedValue(null);

            await tapFirstCharacterOf('漢字');

            expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
            expect(mockSend).not.toHaveBeenCalledWith('onReadingAidError');
        });

        it('the lookup pass fails (finding the word rejects) → '
            + 'onReadingAidError is sent, with no text of the book', async () => {
            findWord.mockRejectedValueOnce(new Error('lookup failed'));
            jest.spyOn(console, 'warn').mockImplementation(() => undefined);

            await tapFirstCharacterOf('漢字');

            expect(mockSend).toHaveBeenCalledWith('onReadingAidError');
            expect(mockSend.mock.calls.filter(([route]) => route === 'onReadingAidError')).toHaveLength(1);
            expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
        });

        it('tapping CJK punctuation (not Han) asks the reading aid for nothing '
            + 'and sends nothing', async () => {
            await tapFirstCharacterOf('，');

            expect(findWord).not.toHaveBeenCalled();
            expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
        });
    });

    // ── onWordTapped bridge payload: guard paths (error guessing) ─────────

    describe('onWordTapped not sent when CFI resolution fails '
        + '(error guessing)', () => {

        it('no matching content section for the document → '
            + 'no onWordTapped (getContents does not include tapDoc)', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();

            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('漢');
            doc.body.appendChild(textNode);
            stubCaretRangeFromPoint(doc, textNode, 0);

            // A different doc — no match for `tapDoc`.
            const otherDoc = document.implementation.createHTMLDocument('other');
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(otherDoc, 0)]);

            const service = buildLookupService(foliateReaderRepository);
            invokeHandlers(service, doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
        });

        it('getCFI returns null → no onWordTapped (null-CFI guard)', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            foliateReaderRepository.view.getCFI.mockReturnValue(null);

            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('字');
            doc.body.appendChild(textNode);
            stubCaretRangeFromPoint(doc, textNode, 0);
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);

            const service = buildLookupService(foliateReaderRepository);
            invokeHandlers(service, doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
        });
    });


    // ── native-selection clear after the CJK-char guard (error guessing) ──

    describe('native-selection clear — removeAllRanges() fires after '
        + 'the CJK-char guard passes (error guessing: iOS magnifier / '
        + 'selection-handle conflict)', () => {

        it('after a Han char tap passes the tap check, '
            + 'doc.getSelection()?.removeAllRanges() is called before the '
            + 'async lookup result arrives '
            + '(mutation pin: removing the removeAllRanges() call leaves iOS '
            + 'selection handles fighting the lookup popover)', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            // segmenter null → lone-char fallback; we just need the lookup path to run.

            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('漢');
            doc.body.appendChild(textNode);
            stubCaretRangeFromPoint(doc, textNode, 0); // taps Han '漢'

            // Spy: record removeAllRanges calls; tap check sees isCollapsed:true
            // so hasSelection = false → tap check passes.
            const removeAllRangesSpy = jest.fn();
            (doc as any).getSelection = jest.fn().mockReturnValue({
                isCollapsed: true,
                rangeCount: 0,
                removeAllRanges: removeAllRangesSpy,
            });

            const service = buildLookupService(foliateReaderRepository);
            invokeHandlers(service, doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            // removeAllRanges must have fired (the native-selection clear).
            expect(removeAllRangesSpy).toHaveBeenCalled();
        });
    });

    // ── Selection highlight + WebView-viewport rect (the tap-to-lookup UX) ─

    describe('selection highlight + anchor rect', () => {

        function readOverlayerContent(doc: Document): OverlayedContent {
            return new OverlayedContent(doc);
        }

        it('a successful lookup draws the transient selection highlight '
            + 'over the tapped range through the section overlayer (fixed key '
            + '+ a color) — mutation pin: dropping the overlayer.add leaves the '
            + 'tapped word with no selection feedback', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();

            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('漢');
            doc.body.appendChild(textNode);
            stubCaretRangeFromPoint(doc, textNode, 0);

            const { content, add } = readOverlayerContent(doc);
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([content]);

            const service = buildLookupService(foliateReaderRepository);
            invokeHandlers(service, doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(add).toHaveBeenCalledWith(
                'lookup-highlight',
                expect.anything(),
                expect.any(Function),
            );
        });

        it('the onWordTapped rect is mapped to the WebView viewport by '
            + 'adding the section iframe offset (frameElement rect) to the local '
            + 'rect — mutation pin: omitting the offset column-shifts the anchor '
            + 'so the popover covers the tapped word', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();

            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('漢');
            doc.body.appendChild(textNode);
            // Local range rect (stub): left 10, top 20, w 30, h 15.
            stubCaretRangeFromPoint(doc, textNode, 0);

            // createHTMLDocument has a null defaultView; inject a frame at (100, 200).
            Object.defineProperty(doc, 'defaultView', {
                configurable: true,
                value: {
                    frameElement: {
                        clientWidth: 300,
                        getBoundingClientRect: (): DOMRect =>
                            new DOMRect(100, 200, 300, 400),
                    },
                },
            });

            const { content } = readOverlayerContent(doc);
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([content]);

            const service = buildLookupService(foliateReaderRepository);
            invokeHandlers(service, doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
                rect: { x: 110, y: 220, width: 30, height: 15 },
            }));
        });

        it('_clearHighlight removes the transient highlight from every '
            + 'loaded section overlayer (the clearLookupHighlight dismiss route)', () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const docA = document.implementation.createHTMLDocument('a');
            const docB = document.implementation.createHTMLDocument('b');
            const a = readOverlayerContent(docA);
            const b = readOverlayerContent(docB);
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([a.content, b.content]);

            const service = buildLookupService(foliateReaderRepository);
            (service as any)._clearHighlight();

            expect(a.remove).toHaveBeenCalledWith('lookup-highlight');
            expect(b.remove).toHaveBeenCalledWith('lookup-highlight');
        });

        it('[S7] a lookup the user moved on from while its word was still '
            + 'being found draws no highlight and sends no onWordTapped (stale-tap '
            + 'guard) — mutation pin: dropping the check repaints a stale word / '
            + 'reopens the popover after the user has moved on', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();

            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('漢字');
            doc.body.appendChild(textNode);
            // Non-zero range rect so resolution reaches the stale check
            // rather than bailing early on the zero-rect check.
            const originalCreateRange = doc.createRange.bind(doc);
            jest.spyOn(doc, 'createRange').mockImplementation((): Range =>
                patchRangeRect(originalCreateRange()));
            // The first tap lands on the first character, the second on the next.
            const tappedOffsets = [0, 1];
            (doc as any).caretRangeFromPoint = jest.fn((): Range => {
                const range = doc.createRange();
                range.setStart(textNode, tappedOffsets.shift()!);
                return range;
            });

            const { content, add } = readOverlayerContent(doc);
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([content]);

            // The first tap's word waits on a slow lookup; the second finds its own at once.
            let finishFirstLookup: (word: ReadingAidWordEntity) => void = () => undefined;
            const firstWord = new Promise<ReadingAidWordEntity>((resolve) => {
                finishFirstLookup = resolve;
            });
            findWord.mockImplementation(async (text: string, offset: number) =>
                offset === 0 ? firstWord : buildZhWord(offset, text[offset]));

            const service = buildLookupService(foliateReaderRepository);
            invokeHandlers(service, doc);
            invokeHandlers(service, doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            // The second tap is shown; now the first tap's lookup finishes late.
            expect(add).toHaveBeenCalledTimes(1);
            expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({ surface: '字' }));
            finishFirstLookup(buildZhWord(0, '漢'));
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(add).toHaveBeenCalledTimes(1);
            expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.objectContaining({ surface: '漢' }));
        });

        // ── A tap while the popover is open closes it ─────────────────────
        //
        // On iOS the WebView receives the tap Flutter's tap-outside catcher
        // also handles, so a lookup here would reopen the popover on the
        // tapped word — and Flutter's late `clearLookupHighlight` would wipe
        // the new word's highlight.

        function clearRoute(): () => void {
            const entry = flutterChannelDataSource.registerMock.mock.calls
                .find((call: unknown[]) => call[0] === 'clearLookupHighlight');
            return entry[1] as () => void;
        }

        function buildLookupReadyDoc(foliateReaderRepository: any): LookupReadyDoc {
            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('漢');
            doc.body.appendChild(textNode);
            stubCaretRangeFromPoint(doc, textNode, 0);
            const { content, add, remove } = readOverlayerContent(doc);
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([content]);
            return new LookupReadyDoc(doc, add, remove);
        }

        async function settle(): Promise<void> {
            await new Promise<void>((r) => setTimeout(r, 0));
        }

        function countWordTapped(): number {
            return mockSend.mock.calls.filter((c: unknown[]) => c[0] === 'onWordTapped').length;
        }

        it('a tap after a lookup opened the popover sends '
            + 'onLookupDismissRequested and clears the highlight instead of '
            + 'looking the tapped word up', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const { doc, add, remove } = buildLookupReadyDoc(foliateReaderRepository);
            const service = buildLookupService(foliateReaderRepository);

            invokeHandlers(service, doc);
            await settle();
            expect(countWordTapped()).toBe(1);
            remove.mockClear();

            invokeHandlers(service, doc);
            await settle();

            expect(mockSend).toHaveBeenCalledWith('onLookupDismissRequested');
            expect(remove).toHaveBeenCalledWith('lookup-highlight');
            expect(countWordTapped()).toBe(1);
            expect(add).toHaveBeenCalledTimes(1);
        });

        it('Flutter\'s clearLookupHighlight landing between '
            + 'pointerdown and pointerup (the iOS order) still closes rather '
            + 'than looks up — the open state is sampled at pointerdown', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const { doc } = buildLookupReadyDoc(foliateReaderRepository);
            const service = buildLookupService(foliateReaderRepository);
            invokeHandlers(service, doc);
            await settle();

            pressLookup(service, { clientX: 50, clientY: 50 });
            clearRoute()();
            releaseLookup(service, doc, { clientX: 50, clientY: 50 });
            await settle();

            expect(mockSend).toHaveBeenCalledWith('onLookupDismissRequested');
            expect(countWordTapped()).toBe(1);
        });

        it('once Flutter has dismissed the popover '
            + '(clearLookupHighlight before the tap), the next tap looks up '
            + 'normally', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const { doc, remove } = buildLookupReadyDoc(foliateReaderRepository);
            const service = buildLookupService(foliateReaderRepository);
            invokeHandlers(service, doc);
            await settle();
            remove.mockClear();

            clearRoute()();
            expect(remove).toHaveBeenCalledWith('lookup-highlight');
            invokeHandlers(service, doc);
            await settle();

            expect(countWordTapped()).toBe(2);
            expect(mockSend).not.toHaveBeenCalledWith('onLookupDismissRequested');
        });

        it('the tap that closed the popover leaves it closed, so '
            + 'the tap after it looks up again', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const { doc } = buildLookupReadyDoc(foliateReaderRepository);
            const service = buildLookupService(foliateReaderRepository);
            invokeHandlers(service, doc);
            await settle();
            invokeHandlers(service, doc);
            await settle();

            invokeHandlers(service, doc);
            await settle();

            expect(countWordTapped()).toBe(2);
            expect(mockSend.mock.calls
                .filter((c: unknown[]) => c[0] === 'onLookupDismissRequested')).toHaveLength(1);
        });

        it('a drag while the popover is open is still not a tap — '
            + 'no dismiss request, no lookup', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const { doc } = buildLookupReadyDoc(foliateReaderRepository);
            const service = buildLookupService(foliateReaderRepository);
            invokeHandlers(service, doc);
            await settle();

            invokeHandlers(service, doc, PointerOptions.buildMovedTap());
            await settle();

            expect(mockSend).not.toHaveBeenCalledWith('onLookupDismissRequested');
            expect(countWordTapped()).toBe(1);
        });
    });

    // ── lemma runs: the ja DISPLAY pairing on onWordTapped ────────────
    //
    // `runs` is the lemma-aligned per-kanji ruby pairing (distinct from
    // `reading`, which stays the SENTENCE katakana reading unchanged). How the
    // reading aid builds them is pinned in `ReadingAidService.findWord.test.ts`.

    describe('onWordTapped runs field — the runs of the word found are sent', () => {

        it('a Japanese word: its runs and its whole-word reading are sent as found', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('食べた');
            doc.body.appendChild(textNode);
            stubCaretRangeFromPoint(doc, textNode, 0);
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);
            findWord.mockResolvedValue(buildJaWord(0, 2, '食べる', 'タベ', [new ReadingAidFuriganaRunEntity('食', 'た'), new ReadingAidFuriganaRunEntity('べる', null)]));

            invokeHandlers(buildLookupService(foliateReaderRepository), doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
                surface: '食べる',
                reading: 'タベ',
                runs: [new ReadingAidFuriganaRunEntity('食', 'た'), new ReadingAidFuriganaRunEntity('べる', null)],
            }));
        });

        it('a Chinese word: runs is always [] (decision-table: lang=zh row)', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const doc = document.implementation.createHTMLDocument('test');
            const textNode = doc.createTextNode('漢字');
            doc.body.appendChild(textNode);
            stubCaretRangeFromPoint(doc, textNode, 0);
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);
            findWord.mockResolvedValue(buildZhWord(0, '漢字'));

            invokeHandlers(buildLookupService(foliateReaderRepository), doc);
            await new Promise<void>((r) => setTimeout(r, 0));

            expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
                surface: '漢字',
                lang: 'zh',
                runs: [],
            }));
        });
    });

    // ── A tap on a link is the link's, never a lookup ────────────────────
    //
    // foliate opens a footnote or follows a link on the `click` that ends
    // the same tap, so a lookup here would stack the popover over the
    // footnote sheet — a noteref like `[甲]` is a Han character.

    describe('link taps — no lookup (decision-table)', () => {

        function tapReadyDoc(foliateReaderRepository: any, bodyHtml: string): Document {
            const doc = document.implementation.createHTMLDocument('test');
            doc.body.innerHTML = bodyHtml;
            const textNode = doc.evaluate('//text()[.="甲"]', doc, null,
                XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue as Text;
            stubCaretRangeFromPoint(doc, textNode, 0);
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0, new SpyOverlayer())]);
            return doc;
        }

        async function settle(): Promise<void> {
            await new Promise<void>((r) => setTimeout(r, 0));
        }

        it.each([
            ['a footnote marker', '<a epub:type="noteref" href="#f1">甲</a>', 'a'],
            ['a link to another chapter', '<a href="ch2.xhtml#s1">甲</a>', 'a'],
            ['an external link', '<a href="https://example.com/">甲</a>', 'a'],
            ['a link around a superscript', '<a href="#f1"><sup>甲</sup></a>', 'sup'],
            ['a link inside a superscript', '<sup><a href="#f1">甲</a></sup>', 'a'],
        ])('tapping a Han character in %s sends no onWordTapped',
            async (_label: string, html: string, targetTag: string) => {
                const foliateReaderRepository = makeMinimalFoliateReaderRepository();
                const doc = tapReadyDoc(foliateReaderRepository, `<p>正文${html}</p>`);
                const service = buildLookupService(foliateReaderRepository);

                invokeHandlers(service, doc, PointerOptions.buildTapOn(doc.body.querySelector(targetTag) as Element));
                await settle();

                expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
            });

        it.each([
            ['plain text', '<span>甲</span>', 'span'],
            ['a superscript with no link', '<sup>甲</sup>', 'sup'],
            ['a link target with no href', '<a id="f1">甲</a>', 'a'],
        ])('tapping a Han character in %s still looks it up',
            async (_label: string, html: string, targetTag: string) => {
                const foliateReaderRepository = makeMinimalFoliateReaderRepository();
                const doc = tapReadyDoc(foliateReaderRepository, `<p>正文${html}</p>`);
                const service = buildLookupService(foliateReaderRepository);

                invokeHandlers(service, doc, PointerOptions.buildTapOn(doc.body.querySelector(targetTag) as Element));
                await settle();

                expect(mockSend).toHaveBeenCalledWith('onWordTapped',
                    expect.objectContaining({ surface: '甲' }));
            });

        it('tapping a link while the popover is open still closes it', async () => {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const doc = tapReadyDoc(foliateReaderRepository, '<p>正文<span>甲</span><a href="#f1">乙</a></p>');
            const service = buildLookupService(foliateReaderRepository);
            invokeHandlers(service, doc, PointerOptions.buildTapOn(doc.body.querySelector('span') as Element));
            await settle();

            invokeHandlers(service, doc, PointerOptions.buildTapOn(doc.body.querySelector('a') as Element));
            await settle();

            expect(mockSend).toHaveBeenCalledWith('onLookupDismissRequested');
        });

        // A tap on a control is the control's own action (a summary folds or
        // unfolds its details, a label ticks its box), never a lookup.
        it.each([
            ['the summary of a closed details', '<details><summary>甲</summary><p>乙</p></details>', 'summary'],
            ['the summary of an open details',
                '<details open=""><summary><b>甲</b></summary><p>乙</p></details>', 'b'],
            ['a button', '<button>甲</button>', 'button'],
            ['a label', '<label>甲<input type="checkbox"/></label>', 'label'],
            ['a text field', '<span>甲</span><input type="text"/>', 'input'],
            ['a text area', '<textarea>甲</textarea>', 'textarea'],
            ['a drop-down list', '<span>甲</span><select><option>乙</option></select>', 'option'],
            ['a video with controls', '<video controls="">甲</video>', 'video'],
            ['an audio player with controls', '<audio controls="">甲</audio>', 'audio'],
        ])('tapping a Han character in %s sends no onWordTapped',
            async (_label: string, html: string, targetSelector: string) => {
                const foliateReaderRepository = makeMinimalFoliateReaderRepository();
                const doc = tapReadyDoc(foliateReaderRepository, `<p>正文</p>${html}`);
                const service = buildLookupService(foliateReaderRepository);

                invokeHandlers(service, doc, PointerOptions.buildTapOn(doc.body.querySelector(targetSelector) as Element));
                await settle();

                expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
            });

        it.each([
            ['the open body of a details',
                '<details open=""><summary>乙</summary><p>甲</p></details>', 'details > p'],
            ['a video without controls', '<video>甲</video>', 'video'],
        ])('tapping a Han character in %s still looks it up',
            async (_label: string, html: string, targetSelector: string) => {
                const foliateReaderRepository = makeMinimalFoliateReaderRepository();
                const doc = tapReadyDoc(foliateReaderRepository, `<p>正文</p>${html}`);
                const service = buildLookupService(foliateReaderRepository);

                invokeHandlers(service, doc, PointerOptions.buildTapOn(doc.body.querySelector(targetSelector) as Element));
                await settle();

                expect(mockSend).toHaveBeenCalledWith('onWordTapped',
                    expect.objectContaining({ surface: '甲' }));
            });
    });

    // ── The character looked up is the one under the finger ──────────────
    //
    // `caretRangeFromPoint` returns the nearest caret boundary, so a tap on
    // the right half of a glyph puts the caret after it. The glyph whose box
    // holds the point decides, not the side the caret fell on.

    describe('character under the finger (boundary-value + decision-table)', () => {

        // 這一句到， across one line: glyph i spans x 40i..40i+40, y 0..40.
        const line = '這一句到，';
        const lineBoxes = Array.from(line, (_ch, i) => [makeGlyphBox(40 * i, 0, 40, 40)]);

        async function readTappedSurface(
            text: string,
            boxes: DOMRect[][],
            caretOffset: number,
            x: number,
            y: number,
        ): Promise<string | null> {
            const foliateReaderRepository = makeMinimalFoliateReaderRepository();
            const doc = document.implementation.createHTMLDocument('test');
            stubGlyphLayout(doc, text, boxes, caretOffset);
            foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);
            const service = buildLookupService(foliateReaderRepository);

            invokeHandlers(service, doc, PointerOptions.buildTapAt(x, y));
            await new Promise<void>((r) => setTimeout(r, 0));

            const call = mockSend.mock.calls.find(([route]) => route === 'onWordTapped');
            return call === undefined ? null : call[1].surface;
        }

        it.each([
            ['the right half of 這, before the Han 一', 1, 30, 20, '這'],
            ['the right half of 到, before the punctuation ，', 4, 150, 20, '到'],
            ['the left half of 一, the caret before it', 1, 50, 20, '一'],
            ['the left half of 這, the caret at the node start', 0, 10, 20, '這'],
            ['the gap below the line, in neither glyph', 1, 30, 50, '一'],
            ['a glyph earlier on the line than the one before the caret', 2, 10, 20, '句'],
        ])('a tap on %s looks up the character under the finger',
            async (_label: string, caretOffset: number, x: number, y: number, surface: string) => {
                expect(await readTappedSurface(line, lineBoxes, caretOffset, x, y)).toBe(surface);
            });

        it('the right half of the last character, the caret at the '
            + 'node end, looks that character up', async () => {
            expect(await readTappedSurface('這一', lineBoxes.slice(0, 2), 2, 70, 20)).toBe('一');
        });

        it.each([
            ['on its left edge', 0, 20, '這'],
            ['on its right edge', 40, 20, '這'],
            ['on its top edge', 20, 0, '這'],
            ['on its bottom edge', 20, 40, '這'],
            ['just left of it', -1, 20, '一'],
            ['just right of it', 41, 20, '一'],
            ['just above it', 20, -1, '一'],
            ['just below it', 20, 41, '一'],
        ])('a point %s counts as inside 這 only on or within its box',
            async (_label: string, x: number, y: number, surface: string) => {
                expect(await readTappedSurface(line, lineBoxes, 1, x, y)).toBe(surface);
            });

        it('a character wrapped over two lines is under the finger '
            + 'when either of its boxes holds the point', async () => {
            const boxes = [
                [makeGlyphBox(0, 0, 40, 40), makeGlyphBox(0, 50, 20, 40)],
                [makeGlyphBox(20, 50, 40, 40)],
            ];
            expect(await readTappedSurface('這一', boxes, 1, 10, 70)).toBe('這');
        });

        it('vertical writing — the lower half of 這, glyphs stacked '
            + 'down one column, looks up 這', async () => {
            const column = Array.from('這一', (_ch, i) => [makeGlyphBox(0, 40 * i, 40, 40)]);
            expect(await readTappedSurface('這一', column, 1, 20, 30)).toBe('這');
        });
    });
});

describe('LookupService: a tap that is neither CJK nor a Latin letter leaves the page as it is', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
        readingAid.findLoneCharacter();
    });

    /** Taps the character of [text] at [offset] and returns how often the native selection was cleared. */
    async function tapAndCountClears(text: string, offset = 0): Promise<number> {
        const service = buildLookupService(makeMinimalFoliateReaderRepository());
        const doc = document.implementation.createHTMLDocument('test');
        const textNode = doc.createTextNode(text);
        doc.body.appendChild(textNode);
        stubCaretRangeFromPoint(doc, textNode, offset);
        const removeAllRanges = jest.fn();
        (doc as any).getSelection = jest.fn().mockReturnValue({
            isCollapsed: true,
            rangeCount: 0,
            removeAllRanges,
        });

        invokeHandlers(service, doc);
        await new Promise<void>((r) => setTimeout(r, 0));

        return removeAllRanges.mock.calls.length;
    }

    it('a digit: the native selection is not cleared', async () => {
        expect(await tapAndCountClears('42')).toBe(0);
    });

    it('punctuation: the native selection is not cleared', async () => {
        expect(await tapAndCountClears('“')).toBe(0);
    });

    it('an empty text node: the native selection is not cleared', async () => {
        expect(await tapAndCountClears('')).toBe(0);
    });

    it('a Han character: the native selection is cleared', async () => {
        expect(await tapAndCountClears('漢')).toBe(1);
    });

    it('a Latin letter in a line that has Han is English: the reading aid is not asked', async () => {
        const clears = await tapAndCountClears('abc漢字', 1);

        expect(clears).toBe(1);
        expect(readingAid.findWord).not.toHaveBeenCalled();
    });
});

describe('LookupService: an English word', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
    });

    interface ParagraphTap {
        overlayer: SpyOverlayer;
        repository: FakeLookupReaderRepository;
        tapAgain: () => Promise<void>;
    }

    /** The CFI the fake view gives every word. */
    const TAPPED_CFI = 'epubcfi(/6/4!/4/2/1:0)';

    /** Hands the page a `setLookupHighlightExtent` message over the tapped word and nothing more, changed by [fields]. */
    function sendExtent(fields: Record<string, unknown>): void {
        flutterChannelDataSource.receive('setLookupHighlightExtent', {
            cfi: TAPPED_CFI, wordsBefore: 0, wordsAfter: 0, isCompound: false, ...fields,
        });
    }

    /** The text under the highlight drawn last. */
    function readMarkedText(overlayer: SpyOverlayer): string {
        return (overlayer.add.mock.lastCall![1] as Range).toString();
    }

    interface ParagraphTapOptions {
        finder?: LookupEnglishWordFinder;
        prepare?: (repository: FakeLookupReaderRepository, content: FakeLoadedContent) => void;
        content?: (doc: Document) => FakeLoadedContent;
    }

    /**
     * Taps [offset] of the text node [tapped] of a paragraph built from
     * [html], and returns the overlayer of its section and a way to tap there again.
     */
    async function tapInParagraph(
        html: string,
        findTapped: (p: HTMLElement) => Text,
        offset: number,
        options: ParagraphTapOptions = {},
    ): Promise<ParagraphTap> {
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const doc = document.implementation.createHTMLDocument('test');
        const p = doc.createElement('p');
        p.innerHTML = html;
        doc.body.appendChild(p);
        const textNode = findTapped(p);
        stubCaretRangeFromPoint(doc, textNode, offset);
        const content = options.content?.(doc) ?? new FakeLoadedContent(doc, 0, new SpyOverlayer());
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([content]);
        options.prepare?.(foliateReaderRepository, content);
        const service = new LookupService(
            new LookupHostRepositoryImpl(flutterChannelDataSource),
            foliateReaderRepository as never,
            readingAid.service,
            buildLookupDocumentRepository(),
            options.finder ?? new LookupEnglishWordFinder(),
            new LookupSentenceFinder(),
            buildTextMarkColorRepository(),
        );
        invokeHandlers(service, doc);
        await settleLookupAsync();
        return {
            doc,
            overlayer: content.overlayer as SpyOverlayer,
            repository: foliateReaderRepository,
            tapAgain: async () => {
                invokeHandlers(service, doc);
                await settleLookupAsync();
            },
        };
    }

    /** The text of the range the CFI sent to the host was built from. */
    function readCfiText(repository: FakeLookupReaderRepository): string {
        return (repository.view.getCFI.mock.lastCall![1] as Range).toString();
    }

    /** Has each range of the section measure 10 px for each of its characters, so a rect tells what was measured. */
    function measureByLength(_repository: FakeLookupReaderRepository, content: FakeLoadedContent): void {
        const createRange = content.doc.createRange.bind(content.doc);
        content.doc.createRange = (): Range => {
            const range = createRange();
            range.getBoundingClientRect = (): DOMRect => new DOMRect(10, 20, range.toString().length * 10, 15);
            return range;
        };
    }

    it('[S1] a tap on the enlarged first letter looks up the whole word', async () => {
        const { overlayer, repository } = await tapInParagraph(
            '<big>O</big>nce upon a time.',
            (p) => p.querySelector('big')!.firstChild as Text,
            0,
            { prepare: measureByLength },
        );

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: 'Once',
            sentence: { text: 'Once upon a time.', wordStart: 0, wordLength: 4 },
            rect: { x: 10, y: 20, width: 10, height: 15 },
        }));
        expect(readMarkedText(overlayer)).toBe('Once');
        expect(readCfiText(repository)).toBe('O');
    });

    it('[S2] a tap after the enlarged first letter looks up the whole word', async () => {
        const { overlayer, repository } = await tapInParagraph(
            '<big>O</big>nce upon a time.',
            (p) => p.lastChild as Text,
            1,
            { prepare: measureByLength },
        );

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: 'Once',
            sentence: { text: 'Once upon a time.', wordStart: 0, wordLength: 4 },
            rect: { x: 10, y: 20, width: 30, height: 15 },
        }));
        expect(readMarkedText(overlayer)).toBe('Once');
        expect(readCfiText(repository)).toBe('nce');
    });

    it('[S3] a tap inside a <strike> in the middle of a word looks up the whole word and sentence', async () => {
        await tapInParagraph('a <strike>litt</strike>le girl.', (p) => p.querySelector('strike')!.firstChild as Text, 1);

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: 'little',
            sentence: { text: 'a little girl.', wordStart: 2, wordLength: 6 },
        }));
    });

    // A tap inside a <label> is the label's own, so the word is tapped past it.
    it.each(['strike', 'label'])('[S3] a tap past a <%s> in the middle of a word looks up the whole word and sentence', async (tag) => {
        await tapInParagraph(`a <${tag}>litt</${tag}>le girl.`, (p) => p.lastChild as Text, 1);

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: 'little',
            sentence: { text: 'a little girl.', wordStart: 2, wordLength: 6 },
        }));
    });

    it.each(['strike', 'label'])('[S3] the sentence of another word is not cut at a <%s>', async (tag) => {
        await tapInParagraph(`a <${tag}>litt</${tag}>le girl.`, (p) => p.lastChild as Text, 4);

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: 'girl',
            sentence: { text: 'a little girl.', wordStart: 9, wordLength: 4 },
        }));
    });

    it.each([
        ['un', (p: HTMLElement): Text => p.firstChild as Text],
        ['able', (p: HTMLElement): Text => p.lastChild as Text],
    ])('[S4] a tap on "%s" of a word over three nodes marks the whole word', async (part, findTapped) => {
        const { overlayer, repository } = await tapInParagraph('un<b>believ</b>able', findTapped, 1);

        expect(readMarkedText(overlayer)).toBe('unbelievable');
        expect(readCfiText(repository)).toBe(part);
        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({ surface: 'unbelievable' }));
    });

    it('[S5] a word an inline element splits stays marked whole with no phrase, and grows with one', async () => {
        const { overlayer } = await tapInParagraph('<b>W</b>hat have you', (p) => p.querySelector('b')!.firstChild as Text, 0);

        sendExtent({});
        expect(readMarkedText(overlayer)).toBe('What');

        sendExtent({ wordsAfter: 2 });
        expect(readMarkedText(overlayer)).toBe('What have you');
    });

    /** A finder that finds no word anywhere. */
    class NoWordFinder extends LookupEnglishWordFinder {
        override findWordAt(): null {
            return null;
        }
    }

    it('sends the word with lang en and the words of its sentence across inline elements', async () => {
        await tapInParagraph('Then she <em>finally gave</em> it up for good. Next.', (p) => p.querySelector('em')!.firstChild as Text, 8);

        expect(readingAid.findWord).not.toHaveBeenCalled();
        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: 'gave',
            lang: 'en',
            compound: '',
            words: ['Then', 'she', 'finally', 'gave', 'it', 'up', 'for', 'good'].map((text) => ({ text, forms: [] })),
            tappedIndex: 3,
            reading: '',
            readingPerChar: [],
            runs: [],
            standardForms: [],
            interchangeForms: [],
            innerWords: [],
        }));
    });

    it('sends the sentence across inline elements, with where the word is in it', async () => {
        await tapInParagraph('No. Then she un<b>believ</b>ably gave up.', (p) => p.querySelector('b')!.firstChild as Text, 2);

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            sentence: { text: 'Then she unbelievably gave up.', wordStart: 9, wordLength: 12 },
        }));
    });

    it('marks the tapped word over its own characters', async () => {
        const { overlayer } = await tapInParagraph('a well-known man', (p) => p.firstChild as Text, 8);

        const range = overlayer.add.mock.calls[0][1] as Range;
        expect(range.toString()).toBe('known');
        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: 'known',
            compound: 'well-known',
        }));
    });

    it('[S4] marks the whole word an inline element splits, from a tap inside that element', async () => {
        const { overlayer } = await tapInParagraph('un<b>believ</b>able', (p) => p.querySelector('b')!.firstChild as Text, 2);

        expect((overlayer.add.mock.calls[0][1] as Range).toString()).toBe('unbelievable');
        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({ surface: 'unbelievable' }));
    });

    it('a Latin letter in no word sends nothing', async () => {
        await tapInParagraph('x', (p) => p.firstChild as Text, 1);

        expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
    });

    it('a Han character in a line with Latin letters is looked up by the reading aid', async () => {
        await tapInParagraph('漢 abc', (p) => p.firstChild as Text, 0);

        expect(readingAid.findWord).toHaveBeenCalled();
    });

    it('marks the word in a text node that starts after the start of its block', async () => {
        const { overlayer } = await tapInParagraph('<em>The</em> brown fox', (p) => p.childNodes[1] as Text, 1);

        expect((overlayer.add.mock.calls[0][1] as Range).toString()).toBe('brown');
    });

    it('no word found under the tap marks and sends nothing', async () => {
        const { overlayer } = await tapInParagraph('a cat', (p) => p.firstChild as Text, 2, { finder: new NoWordFinder() });
        await new Promise<void>((r) => setTimeout(r, 0));

        expect(overlayer.add).not.toHaveBeenCalled();
        expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
        expect(mockSend).not.toHaveBeenCalledWith('onReadingAidError');
    });

    it('a word with no place on the page marks and sends nothing', async () => {
        jest.spyOn(LookupDocumentRepositoryImpl.prototype, 'findWordPlace').mockReturnValueOnce(null);

        const { overlayer } = await tapInParagraph('a cat', (p) => p.firstChild as Text, 2);
        await new Promise<void>((r) => setTimeout(r, 0));

        expect(overlayer.add).not.toHaveBeenCalled();
        expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
        expect(mockSend).not.toHaveBeenCalledWith('onReadingAidError');
    });

    it('a document no section of the view holds sends nothing', async () => {
        await tapInParagraph('a cat', (p) => p.firstChild as Text, 2, {
            prepare: (repository) => repository.view.renderer.getContents.mockReturnValue([]),
        });
        await new Promise<void>((r) => setTimeout(r, 0));

        expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
        expect(mockSend).not.toHaveBeenCalledWith('onReadingAidError');
    });

    it('a word with no CFI marks and sends nothing', async () => {
        const { overlayer } = await tapInParagraph('a cat', (p) => p.firstChild as Text, 2, {
            prepare: (repository) => repository.view.getCFI.mockReturnValue(null),
        });

        expect(overlayer.add).not.toHaveBeenCalled();
        expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
    });

    it('[S8] a failure while finding the word sends the content-free error and no word', async () => {
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        await tapInParagraph('a cat', (p) => p.firstChild as Text, 2, {
            prepare: (repository) => repository.view.getCFI.mockImplementation(() => {
                throw new Error('no CFI');
            }),
        });
        await new Promise<void>((r) => setTimeout(r, 0));

        expect(mockSend).toHaveBeenCalledWith('onReadingAidError');
        expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
    });

    it('[S8] a failure while finding the sentence leaves no highlight and sends no word', async () => {
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        jest.spyOn(LookupSentenceFinder.prototype, 'findSentenceAround').mockImplementationOnce(() => {
            throw new Error('no sentence');
        });
        const { overlayer } = await tapInParagraph('a cat', (p) => p.firstChild as Text, 2);
        await new Promise<void>((r) => setTimeout(r, 0));

        expect(overlayer.add).not.toHaveBeenCalled();
        expect(mockSend).toHaveBeenCalledWith('onReadingAidError');
        expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
    });

    it('a section with no overlayer yet still sends the word', async () => {
        await tapInParagraph('a cat', (p) => p.firstChild as Text, 2, {
            content: (doc) => new FakeLoadedContent(doc, 0),
        });

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({ surface: 'cat' }));
        expect(mockSend).not.toHaveBeenCalledWith('onReadingAidError');
    });

    it('covers the whole phrase the host found after the tapped word', async () => {
        const { overlayer } = await tapInParagraph('“What have you at your end?”', (p) => p.firstChild as Text, 2);
        expect(readMarkedText(overlayer)).toBe('What');

        sendExtent({ wordsAfter: 2 });

        expect(readMarkedText(overlayer)).toBe('What have you');
    });

    it('covers a phrase across inline elements, from a tap on its last word', async () => {
        const { overlayer, doc } = await tapInParagraph(
            'She <em>gave</em> <a href="#">it</a> up, then.',
            (p) => p.lastChild as Text,
            1,
        );

        sendExtent({ wordsBefore: 2 });

        expect(readMarkedText(overlayer)).toBe('gave it up');
        // It starts in the word's own element, not at the end of the text before.
        const marked = overlayer.add.mock.lastCall![1] as Range;
        expect(marked.startContainer).toBe(doc.querySelector('em')!.firstChild);
    });

    it('covers the hyphen between the words of a phrase', async () => {
        const { overlayer } = await tapInParagraph('cake-crumbs fell', (p) => p.firstChild as Text, 6);

        sendExtent({ wordsBefore: 1 });

        expect(readMarkedText(overlayer)).toBe('cake-crumbs');
    });

    it('covers the whole hyphenated word the host found, from a tap on any part', async () => {
        const { overlayer } = await tapInParagraph('his mother-<i>in</i>-law came', (p) => p.querySelector('i')!.firstChild as Text, 0);

        sendExtent({ isCompound: true });

        expect(readMarkedText(overlayer)).toBe('mother-in-law');
    });

    it('goes back to the word alone when a later lookup finds the word alone', async () => {
        const { overlayer } = await tapInParagraph('What have you', (p) => p.firstChild as Text, 1);
        sendExtent({ wordsAfter: 2 });

        sendExtent({});

        expect(readMarkedText(overlayer)).toBe('What');
    });

    it('[S5] goes back to the whole word an inline element splits when an extent has no phrase', async () => {
        const { overlayer } = await tapInParagraph('<b>W</b>hat have you', (p) => p.lastChild as Text, 1);
        sendExtent({ wordsAfter: 2 });
        expect(readMarkedText(overlayer)).toBe('What have you');

        sendExtent({});

        expect(readMarkedText(overlayer)).toBe('What');
    });

    it('drops an extent for another word and one that comes after the popover closed', async () => {
        const { overlayer, tapAgain } = await tapInParagraph('What have you', (p) => p.firstChild as Text, 1);

        sendExtent({ cfi: 'epubcfi(/6/8!/4/2/1:0)', wordsAfter: 2 });
        expect(overlayer.add).toHaveBeenCalledTimes(1);

        await tapAgain();
        sendExtent({ wordsAfter: 2 });
        expect(overlayer.add).toHaveBeenCalledTimes(1);
    });

    it.each([
        [{ cfi: undefined, wordsAfter: 2 }],
        [{ wordsAfter: '2' }],
        [{ wordsBefore: null }],
        [{ isCompound: undefined }],
    ])('drops a malformed extent %p with a warning', async (fields) => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const { overlayer } = await tapInParagraph('What have you', (p) => p.firstChild as Text, 1);

        sendExtent(fields);

        expect(overlayer.add).toHaveBeenCalledTimes(1);
        expect(warn).toHaveBeenCalledWith('setLookupHighlightExtent: malformed payload');
    });

    it('draws nothing more once the section is no longer in the view', async () => {
        const contents: FakeLoadedContent[] = [];
        const { overlayer } = await tapInParagraph('What have you', (p) => p.firstChild as Text, 1, {
            prepare: (repository, content) => {
                contents.push(content);
                repository.view.renderer.getContents.mockReturnValue(contents);
            },
        });
        contents.pop();

        sendExtent({ wordsAfter: 2 });

        expect(overlayer.add).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['roses', 'Some roses<br>are red.', 5, ['Some', 'roses', 'are', 'red'], 1],
        ['Hello', 'Hello<sup><a href="#n">1</a></sup> there', 0, ['Hello', '1', 'there'], 0],
    ])('[S7] a tap on "%s" looks up that word alone', async (word, html, start, words, tappedIndex) => {
        const { overlayer } = await tapInParagraph(html, (p) => p.firstChild as Text, start + 1);

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: word,
            words: words.map((text) => ({ text, forms: [] })),
            tappedIndex,
        }));
        expect(readMarkedText(overlayer)).toBe(word);
    });

    it('[S7] a tap on the enlarged first letter of a word before a <br> looks up that word', async () => {
        const { overlayer } = await tapInParagraph(
            '<big>O</big>nce<br>upon a time.',
            (p) => p.querySelector('big')!.firstChild as Text,
            0,
        );

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: 'Once',
            words: ['Once', 'upon', 'a', 'time'].map((text) => ({ text, forms: [] })),
        }));
        expect(readMarkedText(overlayer)).toBe('Once');
    });

    it('[S7] a phrase the host found across a <br> is marked from word to word', async () => {
        const { overlayer } = await tapInParagraph('roses<br>are red', (p) => p.firstChild as Text, 1);

        sendExtent({ wordsAfter: 1 });

        const marked = overlayer.add.mock.lastCall![1] as Range;
        expect([marked.startContainer.textContent, marked.startOffset]).toEqual(['roses', 0]);
        expect([marked.endContainer.textContent, marked.endOffset]).toEqual(['are red', 3]);
    });

    it('[S7] "well-" and "known" on two lines are not the compound "well-known"', async () => {
        const { overlayer } = await tapInParagraph('well-<br>known', (p) => p.firstChild as Text, 1);

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: 'well',
            compound: '',
        }));
        expect(readMarkedText(overlayer)).toBe('well');
    });

    it.each([
        ['before', '漢字テスト<br>次', (p: HTMLElement): Text => p.firstChild as Text],
        ['after', '前<br>漢字テスト', (p: HTMLElement): Text => p.lastChild as Text],
    ])('[S7] a Chinese character tapped on the line %s a <br> is sent and marked alone', async (_side, html, findTapped) => {
        const { overlayer } = await tapInParagraph(html, findTapped, 1);
        await settleLookupAsync();

        expect(findWord).toHaveBeenCalledWith('漢字テスト', 1);
        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({ surface: '字', lang: 'zh' }));
        expect(readMarkedText(overlayer)).toBe('字');
    });

    it('[S7] a Japanese word tapped on the line after a <br> is sent and marked as found', async () => {
        findWord.mockResolvedValueOnce(buildJaWord(0, 2, '食べる', 'タベ'));

        const { overlayer } = await tapInParagraph('また<br>食べた', (p) => p.lastChild as Text, 0);
        await settleLookupAsync();

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({ surface: '食べる', lang: 'ja' }));
        expect(readMarkedText(overlayer)).toBe('食べ');
    });

    it('a tap after an English word opened the popover closes it', async () => {
        const { tapAgain } = await tapInParagraph('a cat', (p) => p.firstChild as Text, 2);

        await tapAgain();

        expect(mockSend).toHaveBeenCalledWith('onLookupDismissRequested');
        expect(mockSend.mock.calls.filter(([route]) => route === 'onWordTapped')).toHaveLength(1);
    });
});

describe('LookupService: what a tap does at the edge of what it can read', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
        readingAid.findLoneCharacter();
    });

    /** A section document of the Han character 漢, whose word the range of a tap measures as [rect]. */
    function buildMeasuredDoc(rect: DOMRect, foliateReaderRepository: FakeLookupReaderRepository): TappedText {
        const doc = document.implementation.createHTMLDocument('test');
        const textNode = doc.createTextNode('漢');
        doc.body.appendChild(textNode);
        const createRange = doc.createRange.bind(doc);
        jest.spyOn(doc, 'createRange').mockImplementation((): Range => {
            const range = createRange();
            Object.assign(range, {
                getBoundingClientRect: (): DOMRect => rect,
                getClientRects: (): DOMRect[] => [],
            });
            return range;
        });
        (doc as any).caretRangeFromPoint = (): Range => {
            const range = doc.createRange();
            range.setStart(textNode, 0);
            return range;
        };
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);
        return new TappedText(doc, textNode);
    }

    /** Taps 漢 where its word measures [rect], and returns whether `onWordTapped` went out. */
    async function tapMeasuredWord(rect: DOMRect): Promise<boolean> {
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const service = buildLookupService(foliateReaderRepository);
        const { doc } = buildMeasuredDoc(rect, foliateReaderRepository);

        invokeHandlers(service, doc);
        await new Promise<void>((r) => setTimeout(r, 0));

        return mockSend.mock.calls.some(([route]) => route === 'onWordTapped');
    }

    it('a word that measures no width and no height has nowhere to anchor a popover: nothing is sent', async () => {
        expect(await tapMeasuredWord(new DOMRect(10, 20, 0, 0))).toBe(false);
    });

    it('a word that measures a height but no width is still looked up', async () => {
        expect(await tapMeasuredWord(new DOMRect(10, 20, 0, 15))).toBe(true);
    });

    it('a word that measures a width but no height is still looked up', async () => {
        expect(await tapMeasuredWord(new DOMRect(10, 20, 30, 0))).toBe(true);
    });

    it('a selection the reader holds (not collapsed) keeps a tap on a Han character from looking it up', async () => {
        const service = buildLookupService(makeMinimalFoliateReaderRepository());
        const doc = document.implementation.createHTMLDocument('test');
        const textNode = doc.createTextNode('漢');
        doc.body.appendChild(textNode);
        stubCaretRangeFromPoint(doc, textNode, 0);
        const removeAllRanges = jest.fn();
        (doc as any).getSelection = jest.fn().mockReturnValue({
            isCollapsed: false,
            removeAllRanges,
        });

        invokeHandlers(service, doc);
        await new Promise<void>((r) => setTimeout(r, 0));

        expect(removeAllRanges).not.toHaveBeenCalled();
        expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
    });

    it('a browser whose caret-from-point answers nothing at the finger: the tap ends without a lookup', async () => {
        const service = buildLookupService(makeMinimalFoliateReaderRepository());
        const doc = document.implementation.createHTMLDocument('test');
        (doc as any).caretPositionFromPoint = jest.fn().mockReturnValue(null);

        expect(() => invokeHandlers(service, doc)).not.toThrow();
        await new Promise<void>((r) => setTimeout(r, 0));

        expect(mockSend).not.toHaveBeenCalledWith('onWordTapped', expect.anything());
    });

    it('the colour Flutter sets for the lookup highlight is the colour the tapped word is drawn in', async () => {
        const buildFillDrawFn = jest.spyOn(TextMarkColorRepositoryImpl.prototype, 'buildFillDrawFn');
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const service = buildLookupService(foliateReaderRepository);
        const doc = document.implementation.createHTMLDocument('test');
        const textNode = doc.createTextNode('漢');
        doc.body.appendChild(textNode);
        stubCaretRangeFromPoint(doc, textNode, 0);
        const { content, add } = new OverlayedContent(doc);
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([content]);

        flutterChannelDataSource.receive('setLookupHighlightColor', 'rgb(1, 2, 3)');
        invokeHandlers(service, doc);
        await new Promise<void>((r) => setTimeout(r, 0));

        const [, range, draw] = add.mock.lastCall!;
        expect(buildFillDrawFn).toHaveBeenLastCalledWith(range, 'rgb(1, 2, 3)', expect.any(Function));
        expect(draw).toBe(buildFillDrawFn.mock.results[0].value);
    });
});

describe('LookupService: the start state, the tap slop, the range and the clean-up of a lookup', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
        readingAid.findLoneCharacter();
    });

    async function settleAsync(): Promise<void> {
        await new Promise<void>((r) => setTimeout(r, 0));
    }

    /** A document of [text] whose caret falls at [offset], listed by the view with a spy overlayer. */
    function buildTappableDoc(text: string, offset: number): TappedText {
        const doc = document.implementation.createHTMLDocument('test');
        const textNode = doc.createTextNode(text);
        doc.body.appendChild(textNode);
        stubCaretRangeFromPoint(doc, textNode, offset);
        return new TappedText(doc, textNode);
    }

    function listWordTapped(): unknown[][] {
        return mockSend.mock.calls.filter(([route]) => route === 'onWordTapped');
    }

    it('a tap before Flutter sets a colour draws the highlight in the neutral grey', async () => {
        const buildFillDrawFn = jest.spyOn(TextMarkColorRepositoryImpl.prototype, 'buildFillDrawFn');
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const { doc } = buildTappableDoc('漢', 0);
        const { content, add } = new OverlayedContent(doc);
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([content]);
        const service = buildLookupService(foliateReaderRepository);

        invokeHandlers(service, doc);
        await settleAsync();

        const [, range, draw] = add.mock.lastCall!;
        expect(buildFillDrawFn).toHaveBeenLastCalledWith(range, 'rgb(127, 127, 127)', expect.any(Function));
        expect(draw).toBe(buildFillDrawFn.mock.results[0].value);
    });

    it('a pointerup that no pointerdown came before is looked up, not read as the closing of a popover', async () => {
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const { doc } = buildTappableDoc('漢', 0);
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);
        const service = buildLookupService(foliateReaderRepository);
        service.attachTapListener(doc);

        doc.body.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
        await settleAsync();

        expect(listWordTapped()).toHaveLength(1);
        expect(mockSend).not.toHaveBeenCalledWith('onLookupDismissRequested');
    });

    it.each([
        ['8 px right', 8, 0, true],
        ['8 px left', -8, 0, true],
        ['9 px right', 9, 0, false],
        ['9 px left', -9, 0, false],
        ['8 px down', 0, 8, true],
        ['8 px up', 0, -8, true],
        ['9 px down', 0, 9, false],
        ['9 px up', 0, -9, false],
    ])('a finger that moved %s between down and up %s', async (
        _label: string,
        dx: number,
        dy: number,
        isLookedUp: boolean,
    ) => {
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const { doc } = buildTappableDoc('漢', 0);
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);
        const service = buildLookupService(foliateReaderRepository);

        pressLookup(service, new FakePointer(50, 50, doc.body));
        releaseLookup(service, doc, new FakePointer(50 + dx, 50 + dy, doc.body));
        await settleAsync();

        expect(listWordTapped()).toHaveLength(isLookedUp ? 1 : 0);
    });

    it('the range of the word runs from where the word starts to where it ends, in the tapped text node', async () => {
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const { doc, textNode } = buildTappableDoc('前漢字後', 1);
        const { content, add } = new OverlayedContent(doc);
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([content]);
        findWord.mockResolvedValueOnce(buildZhWord(1, '漢字'));
        const service = buildLookupService(foliateReaderRepository);

        invokeHandlers(service, doc);
        await settleAsync();

        const range: Range = foliateReaderRepository.view.getCFI.mock.calls[0][1];
        expect([range.startContainer, range.startOffset, range.endContainer, range.endOffset])
            .toEqual([textNode, 1, textNode, 3]);
        const marked = add.mock.calls[0][1] as Range;
        expect([marked.startContainer, marked.startOffset, marked.endContainer, marked.endOffset])
            .toEqual([textNode, 1, textNode, 3]);
    });

    it('a tap in a document no section of the view holds ends quietly: no error is sent and nothing is logged', async () => {
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const { doc } = buildTappableDoc('漢', 0);
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([]);
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const service = buildLookupService(foliateReaderRepository);

        invokeHandlers(service, doc);
        await settleAsync();

        expect(mockSend).not.toHaveBeenCalledWith('onReadingAidError');
        expect(warn).not.toHaveBeenCalled();
    });

    it('drawing the highlight of a tap first takes the earlier one off every section of the view', async () => {
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const { doc } = buildTappableDoc('漢', 0);
        const tapped = new OverlayedContent(doc);
        const other = new OverlayedContent(document.implementation.createHTMLDocument('other'));
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([other.content, tapped.content]);
        const service = buildLookupService(foliateReaderRepository);

        invokeHandlers(service, doc);
        await settleAsync();

        expect(other.remove).toHaveBeenCalledWith('lookup-highlight');
        expect(tapped.remove).toHaveBeenCalledWith('lookup-highlight');
        expect(tapped.remove.mock.invocationCallOrder[0]).toBeLessThan(tapped.add.mock.invocationCallOrder[0]);
    });

    it('a section document that is not in a frame (no frame element) sends the rect as it measured', async () => {
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const { doc } = buildTappableDoc('漢', 0);
        Object.defineProperty(doc, 'defaultView', { configurable: true, value: { frameElement: null } });
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);
        const service = buildLookupService(foliateReaderRepository);

        invokeHandlers(service, doc);
        await settleAsync();

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            rect: { x: 10, y: 20, width: 30, height: 15 },
        }));
    });

    it('a fixed-layout page drawn at half size sends the rect as the screen shows it: '
        + 'the local rect scaled, then moved by the frame\'s own position', async () => {
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const { doc } = buildTappableDoc('漢', 0);
        // A frame whose 600 px layout is drawn 300 px wide, at (100, 200).
        Object.defineProperty(doc, 'defaultView', {
            configurable: true,
            value: {
                frameElement: {
                    clientWidth: 600,
                    getBoundingClientRect: (): DOMRect => new DOMRect(100, 200, 300, 400),
                },
            },
        });
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);
        const service = buildLookupService(foliateReaderRepository);

        invokeHandlers(service, doc);
        await settleAsync();

        // The local rect is (10, 20, 30, 15): halved, then moved by (100, 200).
        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            rect: { x: 105, y: 210, width: 15, height: 7.5 },
        }));
    });

    it('a finger that travels 20 document px is a tap on a page drawn at a third of its size '
        + '(7 screen px) and a drag on a page drawn at its size', async () => {
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const buildFrame = (boxWidth: number): object => ({
            clientWidth: 600,
            getBoundingClientRect: (): DOMRect => new DOMRect(0, 0, boxWidth, 800),
        });

        const shrunk = buildTappableDoc('漢', 0).doc;
        Object.defineProperty(shrunk, 'defaultView', {
            configurable: true, value: { frameElement: buildFrame(200) },
        });
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(shrunk, 0)]);
        const service = buildLookupService(foliateReaderRepository);
        invokeHandlers(service, shrunk, PointerOptions.buildMovedTap());
        await settleAsync();
        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.anything());

        mockSend.mockClear();
        const unscaled = buildTappableDoc('漢', 0).doc;
        Object.defineProperty(unscaled, 'defaultView', {
            configurable: true, value: { frameElement: buildFrame(600) },
        });
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(unscaled, 0)]);
        invokeHandlers(service, unscaled, PointerOptions.buildMovedTap());
        await settleAsync();
        expect(mockSend).not.toHaveBeenCalled();
    });

    it('a finger that travels 20 document px down is a tap on a page drawn at a third of its size '
        + '(7 screen px) and a drag on a page drawn at its size', async () => {
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const buildFrame = (boxWidth: number): object => ({
            clientWidth: 600,
            getBoundingClientRect: (): DOMRect => new DOMRect(0, 0, boxWidth, 800),
        });
        const service = buildLookupService(foliateReaderRepository);
        const tapDownAsync = async (doc: Document): Promise<void> => {
            pressLookup(service, new FakePointer(50, 50, doc.body));
            releaseLookup(service, doc, new FakePointer(50, 70, doc.body));
            await settleAsync();
        };

        const shrunk = buildTappableDoc('漢', 0).doc;
        Object.defineProperty(shrunk, 'defaultView', {
            configurable: true, value: { frameElement: buildFrame(200) },
        });
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(shrunk, 0)]);
        await tapDownAsync(shrunk);
        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.anything());

        mockSend.mockClear();
        const unscaled = buildTappableDoc('漢', 0).doc;
        Object.defineProperty(unscaled, 'defaultView', {
            configurable: true, value: { frameElement: buildFrame(600) },
        });
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(unscaled, 0)]);
        await tapDownAsync(unscaled);
        expect(mockSend).not.toHaveBeenCalled();
    });

    it('a browser that answers the tap with a caret position (not a range) is looked up at that position', async () => {
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const { doc, textNode } = buildTappableDoc('中文', 0);
        delete (doc as any).caretRangeFromPoint;
        (doc as any).caretPositionFromPoint = jest.fn(() => ({ offsetNode: textNode, offset: 1 }));
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);
        const service = buildLookupService(foliateReaderRepository);

        invokeHandlers(service, doc);
        await settleAsync();

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({ surface: '文' }));
    });

    it('a failed lookup pass logs one warning that names the lookup and carries no text of the book', async () => {
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const { doc } = buildTappableDoc('漢', 0);
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        findWord.mockRejectedValueOnce(new Error('lookup failed'));
        const service = buildLookupService(foliateReaderRepository);

        invokeHandlers(service, doc);
        await settleAsync();

        expect(warn.mock.calls).toEqual([['[ReaderLookup] lookup pass failed']]);
    });
});

describe('LookupService: the highlight of a Chinese or Japanese word', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
        readingAid.findLoneCharacter();
    });

    async function settleAsync(): Promise<void> {
        await new Promise<void>((r) => setTimeout(r, 0));
    }

    /** The first and last positions of [range]. */
    function listBoundaries(range: Range): unknown[] {
        return [range.startContainer, range.startOffset, range.endContainer, range.endOffset];
    }

    it.each([
        ['after other elements in its block', '前<b>文</b>漢字後', '漢字'],
        ['after a ruby', '<ruby>字<rt>じ</rt></ruby>漢字', '漢字'],
        ['in Japanese after an element', '<em>よく</em>食べる', '食べる'],
    ])('[S6] a word %s: the highlight covers the characters of its CFI', async (_label, html, word) => {
        findWord.mockImplementation(async (text: string) => (word === '食べる'
            ? buildJaWord(text.lastIndexOf(word), word.length, word, 'タベル')
            : buildZhWord(text.lastIndexOf(word), word)));
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const doc = document.implementation.createHTMLDocument('test');
        const p = doc.createElement('p');
        p.innerHTML = html;
        doc.body.appendChild(p);
        stubCaretRangeFromPoint(doc, p.lastChild as Text, 0);
        const { content, add } = new OverlayedContent(doc);
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([content]);

        invokeHandlers(buildLookupService(foliateReaderRepository), doc);
        await settleAsync();

        const cfiRange = foliateReaderRepository.view.getCFI.mock.lastCall![1] as Range;
        const highlight = add.mock.lastCall![1] as Range;
        expect(highlight.toString()).toBe(word);
        expect(listBoundaries(highlight)).toEqual(listBoundaries(cfiRange));
    });

    it.each([
        [{ innerWordIndex: 0 }, '寒送'],
        [{ innerWordIndex: 1 }, '寒'],
        // A longer word was found, so the whole tapped word is part of it.
        [{ innerWordIndex: 1, wordsAfter: 1 }, '偸寒送暖'],
        [{ innerWordIndex: null }, '偸寒送'],
        [{ innerWordIndex: 9 }, '偸寒送'],
        [{}, '偸寒送'],
    ])('covers the shorter word the host found inside the tapped one: %p covers %s', async (extent, marked) => {
        const add = await tapInsideLongerWordAsync(buildWordWithInnerWords());
        expect((add.mock.lastCall![1] as Range).toString()).toBe('偸寒送');
        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: '偸寒送',
            innerWords: [
                { start: 1, text: '寒送', forms: ['寒宋'], readingPerChar: ['ㄏㄢˊ', 'ㄙㄨㄥˋ'], interchangeForms: [] },
                { start: 1, text: '寒', forms: [], readingPerChar: ['ㄏㄢˊ'], interchangeForms: ['汗'] },
            ],
        }));

        flutterChannelDataSource.receive('setLookupHighlightExtent', {
            cfi: 'epubcfi(/6/4!/4/2/1:0)', isCompound: false, wordsBefore: 0, wordsAfter: 0, ...extent,
        });

        expect((add.mock.lastCall![1] as Range).toString()).toBe(marked);
    });

    /** 偸寒送 of 「偸寒送暖」, with two shorter words around 寒. */
    function buildWordWithInnerWords(): ReadingAidWordEntity {
        return new ReadingAidWordEntity(
            ReadingAidLookupLanguageEnum.Zh,
            [new ReadingAidBookWordEntity(1, '偸寒送', []), new ReadingAidBookWordEntity(4, '暖', [])],
            0,
            '偸寒送',
            '',
            [],
            [],
            [],
            [],
            [
                new ReadingAidInnerWordEntity(1, '寒送', ['寒宋'], ['ㄏㄢˊ', 'ㄙㄨㄥˋ'], []),
                new ReadingAidInnerWordEntity(1, '寒', [], ['ㄏㄢˊ'], ['汗']),
            ],
        );
    }

    // jsdom has no `getClientRects` to give back.
    afterEach(() => {
        Reflect.deleteProperty(Range.prototype, 'getClientRects');
    });

    /** What the overlayer [call] draws, each box as far right as it has characters, whatever foliate's own boxes are. */
    function drawHighlight([, , draw, options]: unknown[]): Element {
        Range.prototype.getClientRects = function read(this: Range): DOMRectList {
            return [new DOMRect(this.toString().length, 0, 5, 5)] as unknown as DOMRectList;
        };
        return (draw as (rects: DOMRect[], options: unknown) => Element)([new DOMRect(99, 0, 5, 5)], options);
    }

    /** How many characters each box the overlayer [call] draws covers. */
    function listDrawnLengths(call: unknown[]): number[] {
        return Array.from(drawHighlight(call).children, (box) => Number(box.getAttribute('x')));
    }

    /**
     * Taps [offset] of the text of <[tag]>, for which the reading aid finds the
     * [word], and returns the call that draws the highlight and the text of its CFI.
     */
    async function tapInsideAsync(html: string, tag: string, offset: number, word: ReadingAidWordEntity) {
        findWord.mockResolvedValueOnce(word);
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const doc = document.implementation.createHTMLDocument('test');
        const p = doc.createElement('p');
        p.innerHTML = html;
        doc.body.appendChild(p);
        stubCaretRangeFromPoint(doc, p.querySelector(tag)!.firstChild as Text, offset);
        const { content, add } = new OverlayedContent(doc);
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([content]);
        invokeHandlers(buildLookupService(foliateReaderRepository), doc);
        await settleAsync();
        return { add, call: add.mock.lastCall!, cfiRange: foliateReaderRepository.view.getCFI.mock.lastCall![1] as Range };
    }

    it('a word that starts in a ruby and goes on after it is found, sent and marked whole', async () => {
        const { add, call, cfiRange } = await tapInsideAsync(
            '少し<ruby>面喰<rt>めんくら</rt></ruby>ったなあ。',
            'ruby',
            1,
            new ReadingAidWordEntity(
                ReadingAidLookupLanguageEnum.Ja,
                [
                    new ReadingAidBookWordEntity(2, '面', []),
                    new ReadingAidBookWordEntity(3, '喰っ', ['喰う']),
                    new ReadingAidBookWordEntity(5, 'た', []),
                ],
                1, '喰う', 'クッ', [], [], [], [], [],
            ),
        );

        expect(findWord).toHaveBeenLastCalledWith('少し面喰ったなあ。', 3);
        expect(cfiRange.toString()).toBe('喰');
        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: '喰う',
            words: [
                { text: '面', forms: [] }, { text: '喰っ', forms: ['喰う'] }, { text: 'た', forms: [] },
            ],
            tappedIndex: 1,
            sentence: { text: '少し面喰ったなあ。', wordStart: 3, wordLength: 2 },
        }));
        const range = call[1] as Range;
        expect([range.startOffset, range.endContainer.textContent, range.endOffset]).toEqual([1, 'ったなあ。', 1]);

        // The host found 面喰う, which starts a word earlier.
        flutterChannelDataSource.receive('setLookupHighlightExtent', {
            cfi: 'epubcfi(/6/4!/4/2/1:0)', isCompound: false, wordsBefore: 1, wordsAfter: 0,
        });

        expect(listDrawnLengths(add.mock.lastCall!)).toEqual(['面喰'.length, 'っ'.length]);
    });

    it('a word that starts before the bold text the tap is in is marked whole', async () => {
        const { call, cfiRange } = await tapInsideAsync('今天<b>氣</b>很好', 'b', 0, buildZhWord(1, '天氣'));

        expect(findWord).toHaveBeenLastCalledWith('今天氣很好', 2);
        expect((call[1] as Range).toString()).toBe('天氣');
        expect(cfiRange.toString()).toBe('氣');
    });

    it('a word on a later line of a block is marked where it is, and only its line is split', async () => {
        const { call } = await tapInsideAsync('春眠<br>不覺<b>曉</b>', 'b', 0, buildZhWord(1, '覺曉'));

        expect(findWord).toHaveBeenLastCalledWith('不覺曉', 2);
        expect((call[1] as Range).toString()).toBe('覺曉');
    });

    it('the highlight is drawn over the characters, not over the reading between them', async () => {
        const { call } = await tapInsideAsync(
            '<ruby>面喰<rt>めんくら</rt></ruby>った', 'ruby', 0, buildZhWord(0, '面喰っ'),
        );

        expect(listDrawnLengths(call)).toEqual([2, 1]);
        // The neutral grey at its usual strength, over the white page.
        expect(drawHighlight(call).getAttribute('fill')).toBe('rgb(216.60, 216.60, 216.60)');
    });

    /** 寒 and the words beside it. */
    function buildWordAmongOthers(): ReadingAidWordEntity {
        return new ReadingAidWordEntity(
            ReadingAidLookupLanguageEnum.Zh,
            [
                new ReadingAidBookWordEntity(1, '偸', ['偷']),
                new ReadingAidBookWordEntity(2, '寒', []),
                new ReadingAidBookWordEntity(3, '送', []),
                new ReadingAidBookWordEntity(4, '暖', []),
            ],
            1,
            '寒',
            '',
            ['ㄏㄢˊ'],
            [],
            [],
            [],
            [],
        );
    }

    /**
     * Taps 寒 of 「<b>他</b>偸寒送暖，」, for which the reading aid finds the
     * [word] in the paragraph, and returns what draws the highlight.
     */
    async function tapInsideLongerWordAsync(
        word: ReadingAidWordEntity = buildWordAmongOthers(),
    ): Promise<jest.Mock> {
        findWord.mockResolvedValueOnce(word);
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const doc = document.implementation.createHTMLDocument('test');
        const p = doc.createElement('p');
        p.innerHTML = '<b>他</b>偸寒送暖，';
        doc.body.appendChild(p);
        stubCaretRangeFromPoint(doc, p.lastChild as Text, 1);
        const { content, add } = new OverlayedContent(doc);
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([content]);
        invokeHandlers(buildLookupService(foliateReaderRepository), doc);
        await settleAsync();
        return add;
    }

    it('sends the words beside it, each with its other forms and nothing of its place', async () => {
        await tapInsideLongerWordAsync();

        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({
            surface: '寒',
            words: [
                { text: '偸', forms: ['偷'] },
                { text: '寒', forms: [] },
                { text: '送', forms: [] },
                { text: '暖', forms: [] },
            ],
            tappedIndex: 1,
        }));
    });

    it.each([
        [{ wordsBefore: 1, wordsAfter: 2 }, '偸寒送暖'],
        [{ wordsBefore: 0, wordsAfter: 1 }, '寒送'],
        [{ wordsBefore: 0, wordsAfter: 0 }, '寒'],
        [{ wordsBefore: 9, wordsAfter: 9 }, '偸寒送暖'],
    ])('grows to the longer word the host found: %p covers %s', async (extent, marked) => {
        const add = await tapInsideLongerWordAsync();
        expect((add.mock.lastCall![1] as Range).toString()).toBe('寒');

        flutterChannelDataSource.receive('setLookupHighlightExtent', {
            cfi: 'epubcfi(/6/4!/4/2/1:0)', isCompound: false, ...extent,
        });

        expect(add).toHaveBeenCalledTimes(2);
        expect((add.mock.lastCall![1] as Range).toString()).toBe(marked);
    });

    it('[S7] a selection made while the word is being found is cleared once it is found', async () => {
        let finishLookup: (word: ReadingAidWordEntity) => void = () => undefined;
        findWord.mockImplementationOnce(() => new Promise<ReadingAidWordEntity>((resolve) => {
            finishLookup = resolve;
        }));
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const doc = document.implementation.createHTMLDocument('test');
        const textNode = doc.createTextNode('漢');
        doc.body.appendChild(textNode);
        stubCaretRangeFromPoint(doc, textNode, 0);
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);
        const selection = {
            isCollapsed: true,
            rangeCount: 0,
            removeAllRanges(): void {
                this.isCollapsed = true;
            },
        };
        (doc as any).getSelection = jest.fn().mockReturnValue(selection);
        invokeHandlers(buildLookupService(foliateReaderRepository), doc);

        selection.isCollapsed = false;
        finishLookup(buildZhWord(0, '漢'));
        await settleAsync();

        expect(selection.isCollapsed).toBe(true);
        expect(mockSend).toHaveBeenCalledWith('onWordTapped', expect.objectContaining({ surface: '漢' }));
    });
});

// The language codes of `onWordTapped` are pinned in the shared corpus the
// Dart suite reads too: the app looks a word up only in a language it knows.
describe('LookupService: the language codes a tapped word is sent with', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
    });

    /** Taps the first character of [text], waits for the lookup and returns the language sent. */
    async function readLanguageSentFor(text: string): Promise<unknown> {
        mockSend.mockClear();
        const foliateReaderRepository = makeMinimalFoliateReaderRepository();
        const doc = document.implementation.createHTMLDocument('test');
        const textNode = doc.createTextNode(text);
        doc.body.appendChild(textNode);
        stubCaretRangeFromPoint(doc, textNode, 0);
        foliateReaderRepository.view.renderer.getContents.mockReturnValue([new FakeLoadedContent(doc, 0)]);
        invokeHandlers(buildLookupService(foliateReaderRepository), doc);
        await new Promise<void>((r) => setTimeout(r, 0));
        const call = mockSend.mock.calls.find(([route]) => route === 'onWordTapped');
        return (call?.[1] as { lang?: unknown } | undefined)?.lang;
    }

    it('sends exactly the codes the shared corpus lists', async () => {
        findWord.mockResolvedValueOnce(buildJaWord(0, 2, '食べる', 'タベ'));
        const japanese = await readLanguageSentFor('食べる');
        findWord.mockResolvedValueOnce(buildZhWord(0, '漢字'));
        const chinese = await readLanguageSentFor('漢字');
        const english = await readLanguageSentFor('word');

        expect([japanese, chinese, english]).toEqual(readBridgeCodesOf('WordLanguage').sent);
        expect(Object.values(LookupWordLanguageEnum)).toEqual(readBridgeCodesOf('WordLanguage').sent);
    });
});

/** A finder that finds no English word anywhere. */
class AbsentEnglishWordFinder extends LookupEnglishWordFinder {
    override findWordAt(): null {
        return null;
    }
}

/** One answer of the reading aid, held until a test finds a word, finds none or fails it. */
class HeldWordSearch {
    readonly promise: Promise<ReadingAidWordEntity | null>;

    private _resolve: (word: ReadingAidWordEntity | null) => void = () => undefined;

    private _reject: (error: Error) => void = () => undefined;

    constructor() {
        this.promise = new Promise<ReadingAidWordEntity | null>((resolve, reject) => {
            this._resolve = resolve;
            this._reject = reject;
        });
    }

    find(surface: string): void {
        this._resolve(buildZhWord(0, surface));
    }

    findNothing(): void {
        this._resolve(null);
    }

    fail(): void {
        this._reject(new Error('lookup failed'));
    }
}

/** A lookup over one section document of [text], tapped on its first character. */
class PressableText {
    readonly doc = document.implementation.createHTMLDocument('test');

    readonly service: LookupService;

    constructor(text: string, finder: LookupEnglishWordFinder = new LookupEnglishWordFinder()) {
        const textNode = this.doc.createTextNode(text);
        this.doc.body.appendChild(textNode);
        stubCaretRangeFromPoint(this.doc, textNode, 0);
        this.service = new LookupService(
            new LookupHostRepositoryImpl(flutterChannelDataSource),
            new FakeLookupReaderRepository([new FakeLoadedContent(this.doc, 0, new SpyOverlayer())]) as never,
            readingAid.service,
            buildLookupDocumentRepository(),
            finder,
            new LookupSentenceFinder(),
            buildTextMarkColorRepository(),
        );
    }

    /** A finger down at [downAt] ms and up at [upAt] ms, without moving. */
    press(downAt: number, upAt: number): void {
        pressLookup(this.service, { clientX: 50, clientY: 50, timeStamp: downAt });
        releaseLookup(this.service, this.doc, { clientX: 50, clientY: 50, target: this.doc.body, timeStamp: upAt });
    }

    tap(): void {
        this.press(0, 0);
    }
}

function listRoutesSentByLookup(): unknown[] {
    return mockSend.mock.calls.map(([route]) => route);
}

async function settleLookupAsync(): Promise<void> {
    await new Promise<void>((r) => setTimeout(r, 0));
}

describe('LookupService: how long a press lasts', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
        readingAid.findLoneCharacter();
    });

    it.each([
        ['an English word', 'word', 0, true],
        ['an English word', 'word', 300, true],
        ['an English word', 'word', 301, false],
        ['an English word', 'word', 1000, false],
        ['a CJK word', '漢', 0, true],
        ['a CJK word', '漢', 300, true],
        ['a CJK word', '漢', 301, false],
        ['a CJK word', '漢', 1000, false],
    ])('a press on %s (%s) held %i ms is looked up: %s', async (
        _label: string,
        text: string,
        duration: number,
        isLookedUp: boolean,
    ) => {
        const page = new PressableText(text);

        // Down at a time far from 0, so only the difference can decide.
        page.press(5000, 5000 + duration);
        await settleLookupAsync();

        expect(listRoutesSentByLookup()).toEqual(isLookedUp ? ['onWordTapped'] : []);
        expect(page.service.isLookingUp).toBe(isLookedUp);
    });

    it.each([
        ['word', 300, ['onWordTapped']],
        ['word', 301, []],
        ['漢', 300, ['onWordTapped']],
        ['漢', 301, []],
    ])('through the document\'s own listeners, %s pressed for %i ms by the events\' timeStamp sends %p', async (
        text: string,
        duration: number,
        routes: string[],
    ) => {
        const page = new PressableText(text);
        page.service.attachTapListener(page.doc);

        firePointer(page.doc.body, 'pointerdown', 50, 50, { timeStamp: 5000 });
        firePointer(page.doc.body, 'pointerup', 50, 50, { timeStamp: 5000 + duration });
        await settleLookupAsync();

        expect(listRoutesSentByLookup()).toEqual(routes);
    });

    it.each([
        ['an English word', 'word', 301],
        ['an English word', 'word', 2000],
        ['a CJK word', '漢', 301],
        ['a CJK word', '漢', 2000],
    ])('a long press on %s (%s), held %i ms while the popover is open, still closes it', async (
        _label: string,
        text: string,
        duration: number,
    ) => {
        const page = new PressableText(text);
        page.tap();
        await settleLookupAsync();
        mockSend.mockClear();

        page.press(5000, 5000 + duration);
        await settleLookupAsync();

        expect(listRoutesSentByLookup()).toEqual(['onLookupDismissRequested']);
        expect(page.service.isLookingUp).toBe(false);
    });
});

describe('LookupService: setEnabled', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
        readingAid.findLoneCharacter();
    });

    it.each(['word', '漢'])('off, a tap on %s looks nothing up; on again, it does', async (text: string) => {
        const page = new PressableText(text);

        page.service.setEnabled(false);
        page.tap();
        await settleLookupAsync();
        expect(listRoutesSentByLookup()).toEqual([]);
        expect(page.service.isLookingUp).toBe(false);

        page.service.setEnabled(true);
        page.tap();
        await settleLookupAsync();
        expect(listRoutesSentByLookup()).toEqual(['onWordTapped']);
    });

    it('turned off while a word is being found, the word is never sent', async () => {
        const search = new HeldWordSearch();
        findWord.mockImplementationOnce(() => search.promise);
        const page = new PressableText('漢');
        page.tap();

        page.service.setEnabled(false);
        expect(page.service.isLookingUp).toBe(false);
        search.find('漢');
        await settleLookupAsync();

        expect(listRoutesSentByLookup()).toEqual([]);
    });

    it('turned on again while a word is being found, the word is still sent', async () => {
        const search = new HeldWordSearch();
        findWord.mockImplementationOnce(() => search.promise);
        const page = new PressableText('漢');
        page.tap();

        page.service.setEnabled(true);
        expect(page.service.isLookingUp).toBe(true);
        search.find('漢');
        await settleLookupAsync();

        expect(listRoutesSentByLookup()).toEqual(['onWordTapped']);
    });
});

describe('LookupService: isLookingUp', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.spyOn(BookTextBlockDataSource.prototype, 'isVisibleOnPage').mockReturnValue(true);
        readingAid.findLoneCharacter();
    });

    function holdNextSearch(): HeldWordSearch {
        const search = new HeldWordSearch();
        findWord.mockImplementationOnce(() => search.promise);
        return search;
    }

    it('is false before any tap', () => {
        expect(new PressableText('漢').service.isLookingUp).toBe(false);
    });

    it('a CJK tap: true from the pointerup, while the word is being found and while its popover is open', async () => {
        const search = holdNextSearch();
        const page = new PressableText('漢');

        page.tap();
        expect(page.service.isLookingUp).toBe(true);
        await settleLookupAsync();
        expect(page.service.isLookingUp).toBe(true);
        expect(listRoutesSentByLookup()).toEqual([]);

        search.find('漢');
        await settleLookupAsync();

        expect(listRoutesSentByLookup()).toEqual(['onWordTapped']);
        expect(page.service.isLookingUp).toBe(true);
    });

    it('an English tap: true from the pointerup and once the word is sent', async () => {
        const page = new PressableText('word');

        page.tap();
        expect(page.service.isLookingUp).toBe(true);
        await settleLookupAsync();

        expect(listRoutesSentByLookup()).toEqual(['onWordTapped']);
        expect(page.service.isLookingUp).toBe(true);
    });

    it.each(['word', '漢'])('%s: false after Flutter\'s clearLookupHighlight', async (text: string) => {
        const page = new PressableText(text);
        page.tap();
        await settleLookupAsync();

        flutterChannelDataSource.receive('clearLookupHighlight', undefined);

        expect(page.service.isLookingUp).toBe(false);
    });

    it.each(['word', '漢'])('%s: Flutter\'s lookUpAgain sends the word again, and nothing once the popover closed', async (text: string) => {
        const page = new PressableText(text);
        page.tap();
        await settleLookupAsync();

        flutterChannelDataSource.receive('lookUpAgain', undefined);
        await settleLookupAsync();
        expect(listRoutesSentByLookup()).toEqual(['onWordTapped', 'onWordTapped']);
        expect(page.service.isLookingUp).toBe(true);

        flutterChannelDataSource.receive('clearLookupHighlight', undefined);
        flutterChannelDataSource.receive('lookUpAgain', undefined);
        await settleLookupAsync();
        expect(listRoutesSentByLookup()).toEqual(['onWordTapped', 'onWordTapped']);
    });

    it.each([
        ['a tap', (page: PressableText) => page.tap()],
        ['Flutter', () => flutterChannelDataSource.receive('clearLookupHighlight', undefined)],
    ])('a word being looked up again is dropped when %s closes the popover', async (_closer, close) => {
        const page = new PressableText('漢');
        page.tap();
        await settleLookupAsync();
        const search = holdNextSearch();
        flutterChannelDataSource.receive('lookUpAgain', undefined);

        close(page);
        search.find('漢');
        await settleLookupAsync();

        expect(listRoutesSentByLookup().filter((route) => route === 'onWordTapped')).toHaveLength(1);
        expect(page.service.isLookingUp).toBe(false);
    });

    it('Flutter\'s late clearLookupHighlight leaves the word of the next tap being found', async () => {
        const page = new PressableText('漢');
        page.tap();
        await settleLookupAsync();
        page.tap();
        const search = holdNextSearch();
        page.tap();

        flutterChannelDataSource.receive('clearLookupHighlight', undefined);
        search.find('漢');
        await settleLookupAsync();

        expect(listRoutesSentByLookup().filter((route) => route === 'onWordTapped')).toHaveLength(2);
        expect(page.service.isLookingUp).toBe(true);
    });

    it.each(['word', '漢'])('%s: false after a tap closes the popover', async (text: string) => {
        const page = new PressableText(text);
        page.tap();
        await settleLookupAsync();

        page.tap();

        expect(mockSend).toHaveBeenCalledWith('onLookupDismissRequested');
        expect(page.service.isLookingUp).toBe(false);
    });

    it('false when no CJK word is found', async () => {
        findWord.mockResolvedValueOnce(null);
        const page = new PressableText('漢');

        page.tap();
        await settleLookupAsync();

        expect(page.service.isLookingUp).toBe(false);
    });

    it('false when no English word is found', async () => {
        const page = new PressableText('word', new AbsentEnglishWordFinder());

        page.tap();
        await settleLookupAsync();

        expect(listRoutesSentByLookup()).toEqual([]);
        expect(page.service.isLookingUp).toBe(false);
    });

    it('false when finding the word fails', async () => {
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        findWord.mockRejectedValueOnce(new Error('lookup failed'));
        const page = new PressableText('漢');

        page.tap();
        await settleLookupAsync();

        expect(page.service.isLookingUp).toBe(false);
    });

    it.each([
        ['finds its word', (search: HeldWordSearch): void => search.find('漢')],
        ['finds nothing', (search: HeldWordSearch): void => search.findNothing()],
        ['fails', (search: HeldWordSearch): void => search.fail()],
    ])('a second CJK tap replaces a slow first one: still true when the first one %s', async (
        _label: string,
        settleFirst: (search: HeldWordSearch) => void,
    ) => {
        jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const first = holdNextSearch();
        const second = holdNextSearch();
        const page = new PressableText('漢');
        page.tap();
        page.tap();

        settleFirst(first);
        await settleLookupAsync();

        expect(page.service.isLookingUp).toBe(true);
        second.find('漢');
        await settleLookupAsync();
        expect(page.service.isLookingUp).toBe(true);
        expect(listRoutesSentByLookup().filter((route) => route === 'onWordTapped')).toHaveLength(1);
    });

    it('the next press ends it while the word is still being found, and the word opens it again', async () => {
        const search = holdNextSearch();
        const page = new PressableText('漢');
        page.tap();

        pressLookup(page.service, { clientX: 100, clientY: 0 });
        expect(page.service.isLookingUp).toBe(false);

        search.find('漢');
        await settleLookupAsync();
        expect(page.service.isLookingUp).toBe(true);
        expect(listRoutesSentByLookup()).toContain('onWordTapped');
    });
});
