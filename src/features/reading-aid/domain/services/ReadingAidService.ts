import type { Overlayer, OverlayerDrawFn } from '@foliate/overlayer.js';
import type { View } from '@foliate/view.js';
import type { ReadingAidDocumentRepository } from '../repositories/ReadingAidDocumentRepository';

import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { ReadingAidLanguageResolver } from './reading-aid/ReadingAidLanguageResolver';
import { ReadingAidLookupLanguageEnum } from '../entities/ReadingAidLookupLanguageEnum';
import { ReadingAidLanguageEnum } from '../entities/ReadingAidLanguageEnum';
import { ReadingAidNotationEnum } from '../entities/ReadingAidNotationEnum';
import { ReadingAidBookScriptEnum } from '../entities/ReadingAidBookScriptEnum';
import { ReadingAidWordEntity } from '../entities/ReadingAidWordEntity';
import type { ReadingAidWordFinder } from './reading-aid/ReadingAidWordFinder';
import type { ReadingAidJaSpokenReadingFinder } from './reading-aid/ReadingAidJaSpokenReadingFinder';
import type { ReadingAidZhSpokenReadingFinder } from './reading-aid/ReadingAidZhSpokenReadingFinder';
import { READING_AID_HAN_PATTERN, READING_AID_KANA_PATTERN } from '../entities/ReadingAidScriptPattern';
import { ReadingAidDrawContextEntity } from '../entities/ReadingAidDrawContextEntity';
import { ReadingAidDrawnReadingEntity } from '../entities/ReadingAidDrawnReadingEntity';
import { ReadingAidPageDrawRecordEntity } from '../entities/ReadingAidPageDrawRecordEntity';
import type { ReadingAidFuriganaFinder } from './reading-aid/ReadingAidFuriganaFinder';
import type { ReadingAidZhReadingFinder } from './reading-aid/ReadingAidZhReadingFinder';
import { ReadingAidReadingEntity } from '../entities/ReadingAidReadingEntity';
import type { ReadingAidReadingGroupEntity } from '../entities/ReadingAidReadingGroupEntity';
import type { ReadingAidSettingsEntity } from '../entities/ReadingAidSettingsEntity';
import type { BookTextDocumentRepository } from '../../../../core/book-text/domain/repositories/BookTextDocumentRepository';
import type { ReadingAidDictionaryRepository } from '../repositories/ReadingAidDictionaryRepository';
import type { ReadingAidDrawingRepository } from '../repositories/ReadingAidDrawingRepository';
import type { ReadingAidHostRepository } from '../repositories/ReadingAidHostRepository';
import type { ReadingAidTextStyleEntity } from '../entities/ReadingAidTextStyleEntity';
import { ReadingAidSpacingModeEnum } from '../entities/ReadingAidSpacingModeEnum';

/**
 * THREAT MODEL.
 *
 * This service is the only renderer code that walks **untrusted EPUB
 * text** to draw phonetic readings. It never mutates the section
 * content DOM (which would shift foliate's node-index CFIs and silently
 * break highlights / search / TTS — the load-bearing
 * constraint): readings are drawn purely into foliate's SVG overlay
 * sibling layer (the same layer highlights use). Every reading glyph is
 * created with `document.createElementNS` + `textContent` — never
 * `innerHTML`, never `<foreignObject>` (which would re-introduce an HTML
 * parse context). No EPUB-derived string is ever forwarded to the
 * Flutter bridge: the only messages this service sends are the content-free
 * `onReadingAidError` and `pageMarksRepainted`, and `setBookScript`, which carries only the
 * classification `'hant' | 'hans' | 'unknown'`, never book text. The tokenizer dict is fetched
 * same-origin from the local reader server (`connect-src 'self'`).
 */

// Safety bound on reading overlays drawn for ONE visible page. Windowing
// (`_drawVisible` → the `isNodeOnCurrentPage` filter) already keeps each pass to
// the current page's nodes — a few hundred overlays, redrawn on page turn — so
// this only caps a pathological single dense page, keeping the per-turn draw
// bounded (overlay draw measured ~0.3 ms/entry on-device). A page past the bound
// leaves its tail un-annotated (rare; the text stays readable). Drawing the whole
// section instead made a dense chapter paint ~5000 overlays (~1.9 s) and lag every
// highlight op — the overlay is shared with highlights.
const MAX_READINGS_PER_PAGE = 2000;

// Kana's scale relative to the base glyph, in horizontal and in vertical text — mirrors
// ReadingAidAboveDrawDataSource's draw scale so the room counted below is for what the
// draw will actually paint.
const READING_SCALE = 0.55;
const VERTICAL_READING_SCALE = 0.5;

// How far a kana reading may reach past its characters at each end, in em.
const MAX_OVERHANG = 1;

// Per-document overlay key prefix so reading entries never collide with
// highlight / search keys in the shared overlayer `#map`.
const READING_KEY_PREFIX = 'reading:';

// The root classes that reserve the room: `book-content.sass` matches them.
const ABOVE_ROOT_CLASS = 'reader-reading-aid';
const RIGHT_ROOT_CLASS = 'reader-reading-aid-zhuyin';

// Vertical-rl only: a block-start (right) padding on the column host (html) that
// insets the first column so its right-side reading clears foliate's page clip —
// the column otherwise sits flush to the clip edge and the reading is cut off.
// With half the space the 2.0 line height leaves, 0.5em, it covers the reading
// (0.55em) and the room before it (`SHARED_VERTICAL_LINE_ROOM`).
const VERTICAL_EDGE_RESERVE = '0.6em';

/**
 * Draws furigana (Japanese) / pinyin / zhuyin (Chinese) phonetic
 * readings above CJK base text, as a non-DOM-mutating overlay on
 * foliate's SVG overlayer layer.
 *
 * Windowed to the active section's CURRENT page (`_drawVisible` →
 * `isNodeOnCurrentPage`), keyed per (doc, page) so a repeat is a no-op:
 * `ReaderActiveSectionLoadedService` draws the first page, `ReaderPageChangedService`
 * redraws on each page turn, and an off-screen view is drawn only for a
 * photograph of its page (`annotatePreloadedPageAsync`).
 * This bounds the overlay — shared with highlights — to ~one page, so toggling the aid and editing
 * highlights stay fast even in a dense CJK chapter. Each notation's table
 * is loaded the first time it is needed, same-origin from the reader server.
 * The host downloads them all: until it says one is there
 * (`setReadingData`), that notation draws nothing and a tap finds one character.
 * A failed table load surfaces a content-free `onReadingAidError` and leaves reading uninterrupted.
 *
 * Per-reading drawing is delegated to the draw module of the notation: the
 * above drawer (pinyin / furigana) or the zhuyin drawer, both `drawReading`.
 */
export class ReadingAidService {
    // The book script last reported to Dart via `setBookScript`. `null` until the
    // first report; once a conclusive `'hant'`/`'hans'` is sent it sticks, so a
    // later Han-less section can't downgrade it to `'unknown'`. Re-reported only
    // when the value would actually change (idempotent across sections). It also
    // chooses the Chinese table a lookup segments with.
    private _reportedBookScript: ReadingAidBookScriptEnum | null = null;

    // The one "load and report" of each Finder's table, made the first time the
    // table is needed and kept whatever its outcome. A failed load is reported
    // once and never tried again.
    private readonly _tableLoadByNotation = new Map<ReadingAidNotationEnum, Promise<void>>();

    // The notations whose reading file the host has.
    private readonly _servedNotations = new Set<ReadingAidNotationEnum>();

    // The notations whose table is still loading.
    private readonly _loadingNotations = new Set<ReadingAidNotationEnum>();

    // The same for the Chinese word lists: those the host has, and the one load of each.
    private readonly _servedWordLists = new Set<ReadingAidBookScriptEnum>();
    private readonly _wordListLoadByScript = new Map<ReadingAidBookScriptEnum, Promise<void>>();

    private _isEnabled: boolean = false;
    // The Chinese notation in effect: `Pinyin` (大陸 pinyin, drawn above) or `Zhuyin`
    // (台灣 注音, drawn right). Set from `setReadingAid`; defaults to 大陸 pinyin until
    // Dart sends a value. Held only here; the resolver gets it as an argument.
    private _zhReadingMode: ReadingAidNotationEnum = ReadingAidNotationEnum.Pinyin;
    private _language: ReadingAidLanguageEnum = ReadingAidLanguageEnum.Auto;
    // Whether 一/不 tone sandhi is applied to Chinese readings; flipped live via
    // `setReadingAid`. Defaults on (the linguistically-correct reading).
    private _isToneSandhiEnabled = true;

    // Page signature (`sectionIndex:page`) each doc's readings were last drawn
    // for. Windowing draws only the active section's visible page; a repeat call
    // for the same page is a no-op, and a page turn redraws. Absence = not drawn.
    private _pageKeyByDoc: WeakMap<Document, string> = new WeakMap();

    // The last draw started in each document, which a preloaded page is not shown
    // before the end of. Weak, as above.
    private readonly _annotationByDoc = new WeakMap<Document, Promise<void>>();

    // The readings of each document's page, set as their draw starts and
    // filled by it: a draw whose record is no longer here isn't wanted any
    // more. Eviction targets only this section's readings (and the previous
    // page's, on a page turn), the read-aloud mark can be told where they are
    // (`findAboveReadingBoxes`), and a tap on one is told apart
    // (`hasReadingAt`). Weak: a document left behind by a chapter change is
    // never cleared here.
    private _drawRecordByDoc: WeakMap<Document, ReadingAidPageDrawRecordEntity> = new WeakMap();

    /** Whether the readings take a new text colour before the next paint. */
    private _isRecolorPending: boolean = false;

    // The text of the page each document's readings were last drawn for. Weak, as above.
    private readonly _pageTextNodesByDoc = new WeakMap<Document, readonly Text[]>();

    // A live restyle (font size, line height, justification): while suspended the
    // readings are dropped so each per-tick reflow stays cheap; they are drawn
    // again when the layout settles (`handleLayoutSettled`).
    private _isSuspended: boolean = false;

    // The reserve each document was last given; a document with no entry has
    // none (`Off`). Weak, so a slot's document goes with the slot.
    private readonly _spacingModeByDoc = new WeakMap<Document, ReadingAidSpacingModeEnum>();

    private readonly _readingsAddedListeners: Array<(doc: Document) => void> = [];

    /**
     * One Finder per notation, each loading its own table: 教育部 for Zhuyin
     * ([_readingAidZhuyinReadingFinder]), CC-CEDICT for Pinyin
     * ([_readingAidPinyinReadingFinder]), kuromoji for Furigana; and the word
     * a tap falls in, from the tables the Finders hold ([_readingAidWordFinder]);
     * and what a voice is told of them, one finder for each language.
     */
    constructor(
        private readonly _readingAidDocumentRepository: ReadingAidDocumentRepository,
        private readonly _readingAidHostRepository: ReadingAidHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _readingAidDrawingRepository: ReadingAidDrawingRepository,
        private readonly _bookTextDocumentRepository: BookTextDocumentRepository,
        private readonly _readingAidLanguageResolver: ReadingAidLanguageResolver,
        private readonly _readingAidDictionaryRepository: ReadingAidDictionaryRepository,
        private readonly _readingAidWordFinder: ReadingAidWordFinder,
        private readonly _readingAidZhuyinReadingFinder: ReadingAidZhReadingFinder,
        private readonly _readingAidPinyinReadingFinder: ReadingAidZhReadingFinder,
        private readonly _readingAidFuriganaFinder: ReadingAidFuriganaFinder,
        private readonly _readingAidZhSpokenReadingFinder: ReadingAidZhSpokenReadingFinder,
        private readonly _readingAidJaSpokenReadingFinder: ReadingAidJaSpokenReadingFinder,
    ) {
        _readingAidHostRepository.listenReadingAid(this._setReadingAid.bind(this));
        _readingAidHostRepository.listenReadingData(this._setReadingData.bind(this));
        _readingAidHostRepository.listenWordList(this._setWordList.bind(this));
    }

    /**
     * Where the readings sit for a doc of the given orientation, so the aid
     * reserves the matching room per doc. 台灣 注音 (`taiwanZhuyin`) renders to the
     * RIGHT; 大陸 pinyin (`hanyuPinyin`) + Japanese furigana render ABOVE. Depends on
     * the reading mode AND the resolved book language — the right-side reserve is
     * taken ONLY by 注音 over CHINESE text. A Japanese book renders furigana above
     * even under the zhuyin mode (kana, and a zhuyin-mode Japanese book's Han, both route
     * to the above furigana module), so it must take the line-height (`Above`)
     * reserve, never the zhuyin letter-spacing — otherwise the 0.65em reserve stays
     * stuck when switching from zhuyin to Japanese furigana in a horizontal section.
     *
     * Vertical writing is the exception: the letter-spacing reserve buys
     * horizontal room BETWEEN glyphs, which only helps the right-side zhuyin
     * column when text flows horizontally. In vertical text the right-side room
     * comes from the inter-column gap (line-height), so letter-spacing is both
     * useless (it widens the inline/vertical advance) AND harmful (it holds
     * line-height at 1.8 — too narrow for the reading column to clear the next
     * column). Vertical always takes the line-height (`Above`) reserve. Decided
     * per doc (not the global active-view flag) so a horizontal→vertical page
     * turn in a mixed book drops the letter-spacing on the vertical section.
     * No room is reserved while the host has no file of the book's notation: the text
     * would stand apart with no reading to fill the gaps.
     * A disabled aid returns before the doc style is read: the read forces a layout.
     */
    findSpacingModeForDoc(doc: Document): ReadingAidSpacingModeEnum {
        if (!this._isEnabled || !this._isBookNotationServed) {
            return ReadingAidSpacingModeEnum.Off;
        }
        // The same expression is in `FoliateReaderRepository` and `TextMarkNegativeDrawDataSource`.
        if (this._readingAidDocumentRepository.readWritingMode(doc) === 'vertical-rl') {
            return ReadingAidSpacingModeEnum.Above;
        }
        return this._isZhuyinOverChinese
            ? ReadingAidSpacingModeEnum.Right
            : ReadingAidSpacingModeEnum.Above;
    }

    /**
     * Whether the aid draws zhuyin beside the Chinese characters of a section
     * document now, horizontal or vertical, so the read-aloud mark reaches
     * over it. The answer is the same for every document of
     * the book, as the mode and the book's language are; it changes when the
     * aid is turned on or off or the mode changes, so it is asked on each
     * draw, not kept.
     */
    get isDrawingZhuyinInDocument(): boolean {
        return this._isEnabled
            && !this._foliateReaderRepository.isFixedLayout
            && this._isZhuyinOverChinese;
    }

    /**
     * The box on the page now of each reading the aid draws above the text
     * (right of it in vertical text: pinyin and kana, never zhuyin) in [doc],
     * one per reading drawn, none for a reading foliate drew as an empty
     * group or took off; none when it draws none there. The read-aloud mark
     * cuts them out of the text it inverts. Read from the
     * drawings foliate holds, so a box is where its reading was last drawn.
     */
    findAboveReadingBoxes(doc: Document): DOMRect[] {
        // A document the aid has drawn no page of has no record.
        const record = this._drawRecordByDoc.get(doc);
        return record === undefined
            ? []
            : this._readingAidDrawingRepository.findAboveReadingBoxesOf(
                [...record.aboveReadingMap.values()],
            );
    }

    /**
     * Whether a reading the aid drew in [doc], of any kind, is at ([x], [y]) on
     * the page: a tap there is on the reading, not on the text beside it.
     * Zhuyin counts as its whole column, as high as its character, however few
     * symbols it has.
     */
    hasReadingAt(doc: Document, x: number, y: number): boolean {
        const record = this._drawRecordByDoc.get(doc);
        return record !== undefined
            && [...this.findAboveReadingBoxes(doc), ...record.zhuyinColumnBoxMap.values()].some(
                (box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom,
            );
    }

    /**
     * Tells [listener] each time a page's readings have all been added to a
     * document's overlayer, with that document. foliate stacks its drawings
     * in the order added, and the readings come after whatever was drawn
     * before the page turned or the layout changed; a drawing that has to
     * sit over them is added again then.
     */
    addReadingsAddedListener(onReadingsAdded: (doc: Document) => void): void {
        this._readingsAddedListeners.push(onReadingsAdded);
    }

    /** Whether the host has the reading file of the notation the book's own text takes. */
    private get _isBookNotationServed(): boolean {
        const isJapanese = this._readingAidLanguageResolver.resolveLanguage()
            === ReadingAidLookupLanguageEnum.Ja;
        return this._servedNotations.has(
            isJapanese ? ReadingAidNotationEnum.Furigana : this._zhReadingMode,
        );
    }

    /**
     * Whether the mode draws 注音 over this book's Han: a Japanese book
     * takes furigana above even under the 注音 mode.
     */
    private get _isZhuyinOverChinese(): boolean {
        return this._zhReadingMode === ReadingAidNotationEnum.Zhuyin
            && this._readingAidLanguageResolver.resolveLanguage()
                === ReadingAidLookupLanguageEnum.Zh;
    }

    /**
     * Detect the book's Han script from this section and report it to Dart
     * (`setBookScript`). Runs on every active-section load REGARDLESS of the aid
     * toggle — Dart needs the signal to resolve the 'auto' reading mode even
     * before the aid is turned on. The renderer owns the script signal;
     * Dart decides whether to use the reported script.
     */
    reportBookScript(doc: Document): void {
        // debt: textContent includes <script>/<style> text — a 繁體 EPUB whose
        // stylesheet/script carried simplified-only Han could mis-classify as
        // hans. Near-zero in practice (CSS/JS identifiers are ASCII); switch to
        // a text-node walk excluding script/style if it ever surfaces.
        // A fixed-layout page of one picture is an SVG document with no body.
        const script = this._readingAidLanguageResolver
            .detectBookScript(this._readingAidDocumentRepository.readBodyText(doc));
        if (script === ReadingAidBookScriptEnum.Unknown && this._reportedBookScript !== null) {
            return;
        }
        if (script === this._reportedBookScript) {
            return;
        }
        this._reportedBookScript = script;
        this._readingAidHostRepository.sendBookScript(script);
    }

    /**
     * Whether [char] can start a lookup: a Han ideograph or a kana.
     */
    isLookupCharacter(char: string): boolean {
        return READING_AID_HAN_PATTERN.test(char) || READING_AID_KANA_PATTERN.test(char);
    }

    /**
     * The word the character at [offset] of [text] falls in, in the language
     * it is looked up in; null when there is none (Japanese: no token covers
     * the offset). Without its table, the character alone; in Chinese also
     * without the word list of the book's script. Awaits the load of what the
     * lookup needs, the table by the same load drawing awaits, so the
     * lookup works with the aid off and a failed load is reported once.
     */
    async findWordAtAsync(text: string, offset: number): Promise<ReadingAidWordEntity | null> {
        if (this._chooseLookupLanguage(text[offset]) === ReadingAidLookupLanguageEnum.Ja) {
            await this._findTableLoad(ReadingAidNotationEnum.Furigana);
            return this._readingAidWordFinder
                .findJapaneseWord(this._readingAidFuriganaFinder, text, offset);
        }
        // The table and the word list of the book's script (繁→教育部, 簡→CC-CEDICT),
        // whatever notation the aid draws in: traditional and simplified never
        // cross data sources.
        const [notation, script] = this._reportedBookScript === ReadingAidBookScriptEnum.Hans
            ? [ReadingAidNotationEnum.Pinyin, ReadingAidBookScriptEnum.Hans]
            : [ReadingAidNotationEnum.Zhuyin, ReadingAidBookScriptEnum.Hant];
        await Promise.all([this._findTableLoad(notation), this._findWordListLoad(script)]);
        return this._readingAidWordFinder
            .findChineseWord(this._findZhFinder(notation), script, text, offset);
    }

    /**
     * The readings a voice must be told to read [text] as the book does: 繁體
     * characters read otherwise than they are by themselves, in numbered
     * pinyin; Japanese ruby that kuromoji reads otherwise, in kana. [rubies]
     * are the book's own over [text]. None for any other book, or while the
     * host has no file of the book's notation. Awaits the load drawing awaits,
     * as {@link findWordAtAsync} does.
     */
    async findSpokenReadingsAsync(
        text: string,
        rubies: readonly ReadingAidReadingEntity[],
    ): Promise<ReadingAidReadingEntity[]> {
        const notation = this._readingAidLanguageResolver.resolveSpokenNotation();
        const isJapanese = notation === ReadingAidNotationEnum.Furigana;
        // Only its ruby is looked at in Japanese text, so the dictionary waits for some.
        if (notation === null || (isJapanese && rubies.length === 0)) {
            return [];
        }
        await this._findTableLoad(notation);
        return isJapanese
            ? this._readingAidJaSpokenReadingFinder.findSpokenReadings(text, rubies)
            : this._readingAidZhSpokenReadingFinder.findSpokenReadings(text, rubies);
    }

    /**
     * Lookup language follows the TOKENIZATION path, not the book: kana under
     * the finger is definitively Japanese even inside a Chinese book, so it is
     * looked up in JMdict (lang 'ja'). Tagging the payload with the book's 'zh'
     * would route Flutter to CC-CEDICT with a Japanese surface form and silently
     * miss.
     */
    private _chooseLookupLanguage(tappedChar: string): ReadingAidLookupLanguageEnum {
        const language = this._readingAidLanguageResolver.resolveLanguage();
        return (language === ReadingAidLookupLanguageEnum.Ja
            || READING_AID_KANA_PATTERN.test(tappedChar))
            ? ReadingAidLookupLanguageEnum.Ja
            : ReadingAidLookupLanguageEnum.Zh;
    }

    /**
     * The box of the zhuyin column beside a character whose box is [glyphBox]:
     * where `ReadingAidZhuyinDrawDataSource` draws it, for the read-aloud mark to reach
     * over.
     */
    findZhuyinColumnBox(
        glyphBox: DOMRect,
        baseFontSize: number,
        letterSpacing: number,
    ): DOMRect {
        return this._readingAidDrawingRepository.findZhuyinColumnBox(
            glyphBox,
            baseFontSize,
            letterSpacing,
        );
    }

    /**
     * Draw readings for the page [view] stands on, in its section [doc]. No-op when the
     * aid is off or this document was already annotated for the current
     * toggle generation.
     */
    annotateActive(view: View, doc: Document): void {
        const content = view.renderer?.getContents()
            .find((c) => c.doc === doc);
        if (content?.overlayer) {
            this._drawVisible(doc, content.overlayer, content.index, view.renderer.page);
        }
    }

    /**
     * Draws the readings of the page [view] stands on, one near the page in
     * viewport about to be photographed, and settles once they are drawn. When
     * the reader turns to that page they are there already.
     */
    async annotatePreloadedPageAsync(view: View): Promise<void> {
        const [{ doc }] = view.renderer.getContents();
        this.annotateActive(view, doc);
        await this._annotationByDoc.get(doc);
    }

    /**
     * Draws the readings of the page in view and evicts those of the page
     * before it: after a page turn, and after a toggle, a style change or a
     * settled drag. No-op when the aid is off or suspended, or when the page's
     * readings are already drawn; a caller that changed how they look on the
     * same page clears them first (`_clearReadings`). Only the active view:
     * preloaded siblings are off-screen, and are drawn when they become active.
     */
    redrawActivePage(): void {
        const { renderer } = this._foliateReaderRepository.view;
        const content = renderer?.getContents()[0];
        if (content?.doc && content.overlayer) {
            this._drawVisible(content.doc, content.overlayer, content.index, renderer.page);
        }
    }

    /**
     * Draw readings for the page a view stands on only — windowed so the
     * overlay stays ~one page regardless of chapter length. An off-screen view
     * is drawn only for a photograph of its page. Idempotent per (doc, page):
     * a repeat call for the same page short-circuits. A page turn / toggle draws
     * the new page after `_clearDoc` evicts the old one.
     */
    private _drawVisible(
        doc: Document,
        overlayer: Overlayer,
        activeIndex: number,
        page: number,
    ): void {
        // A fixed-layout page is shown as the book drew it: no reading is drawn
        // over it, whatever its pages are (gotcha #43).
        if (
            !this._isEnabled
            || this._isSuspended
            || this._foliateReaderRepository.isFixedLayoutDocument(doc)
        ) {
            return;
        }
        const pageKey = `${activeIndex}:${page}`;
        if (this._pageKeyByDoc.get(doc) === pageKey) {
            // foliate may have laid the section out again since, as it does when
            // a view is swapped into viewport. That drops the reserve and moves the
            // drawings; giving it back moves the text, so they are moved again.
            const writingMode = this._readingAidDocumentRepository.readWritingMode(doc);
            this._reserveVerticalEdge(doc, writingMode);
            if (writingMode === 'vertical-rl') {
                overlayer.redraw();
            }
            return;
        }
        this._clearDoc(doc, overlayer);
        this._pageKeyByDoc.set(doc, pageKey);
        const record = new ReadingAidPageDrawRecordEntity([], new Map());
        this._drawRecordByDoc.set(doc, record);
        const annotation = this._annotateDocAsync(doc, overlayer, record)
            .catch(() => this._reportAnnotateError());
        this._annotationByDoc.set(doc, annotation);
    }

    /** Remove just this doc's reading overlays (leaves highlights untouched). */
    private _clearDoc(doc: Document, overlayer: Overlayer): void {
        // A document the aid has drawn no page of has no record.
        const record = this._drawRecordByDoc.get(doc);
        if (record !== undefined) {
            for (const key of record.keys) {
                overlayer.remove(key);
            }
        }
    }

    /**
     * Called when the base font size or line height is changing live (a slider
     * drag), or justification is turned on or off. Drops the readings so each
     * per-tick reflow stays cheap (no large per-section redraw) until
     * {@link handleLayoutSettled}. Vertical text keeps the room at the page's
     * edge meanwhile: without it one more line can fit a page, and every page
     * break would move and then move back. Where the notation has no reading
     * file any more, as after a failed load, no reading needs the room, so it
     * goes too. No-op while the aid is off.
     */
    handleBaseStyleChanging(): void {
        if (!this._isEnabled || this._isSuspended) {
            return;
        }
        this._isSuspended = true;
        if (this._isBookNotationServed) {
            this._clearReadings();
        } else {
            this._clearAll();
        }
    }

    /**
     * The layout settled: readings dropped for a live restyle are drawn again,
     * and so are those of a page that holds other text than when they were
     * drawn. A table too wide for the page is one case: the aid's own reserve
     * widens it, and it is brought back to the page only after the readings
     * were drawn. A preloaded page is drawn again when it's next photographed
     * or turned to, as it may hold other text too.
     */
    handleLayoutSettled(): void {
        this._forgetPreloadedPages();
        if (this._isSuspended) {
            this._isSuspended = false;
            this.redrawActivePage();
        } else if (this._isEnabled && this._isPageTextChanged) {
            this.redrawReadings();
        }
    }

    /** Has every page but the one in view drawn afresh the next time it's asked for. */
    private _forgetPreloadedPages(): void {
        for (const { doc } of this._foliateReaderRepository.getAllLoadedContents()) {
            if (!this._isInView(doc)) {
                this._pageKeyByDoc.delete(doc);
            }
        }
    }

    /** Whether the page in view holds other text than its readings were drawn for. */
    private get _isPageTextChanged(): boolean {
        const doc = this._foliateReaderRepository.view.renderer?.getContents()[0]?.doc;
        const drawnNodes = doc && this._pageTextNodesByDoc.get(doc);
        if (!drawnNodes) {
            return false;
        }
        const nodes = this._collectVisibleTextNodes(doc);
        return nodes.length !== drawnNodes.length
            || nodes.some((node, index) => node !== drawnNodes[index]);
    }

    /**
     * Drops every slot's readings and draws the active page's again; a slot's
     * page is drawn again when it becomes active. Draws nothing while the aid is
     * off or a live restyle has it suspended.
     */
    redrawReadings(): void {
        this._clearAll();
        this.redrawActivePage();
    }

    /**
     * Gives the readings on every loaded page the text colour now in effect,
     * each where it stands. A theme change fades, so a new colour comes on every
     * frame, and drawing a page of readings again takes far longer than one.
     * Done once just before the next paint, however many colours come until then:
     * reading a colour recalculates the styles of a whole chapter, and the page
     * colour that comes right after the text's would have it done twice.
     */
    recolorReadings(): void {
        if (this._isRecolorPending) {
            return;
        }
        this._isRecolorPending = true;
        this._readingAidDrawingRepository.drawBeforeNextPaint(() => {
            this._isRecolorPending = false;
            this._recolorDrawnReadings();
        });
    }

    /** Reads every colour before it writes the first, so the styles are calculated once. */
    private _recolorDrawnReadings(): void {
        const drawnReadings = this._foliateReaderRepository.getAllLoadedContents()
            .flatMap(({ doc }) => this._drawRecordByDoc.get(doc)?.drawnReadings ?? []);
        const colors = this._readingAidDocumentRepository
            .readTextColors(drawnReadings.map(({ node }) => node));
        drawnReadings.forEach(({ options, drawing }, index) => {
            const color = colors[index];
            if (color !== undefined && color !== options.color) {
                // foliate draws with these options again when the layout moves the reading.
                options.color = color;
                if (drawing !== null) {
                    this._readingAidDrawingRepository.recolorReading(drawing, color);
                }
            }
        });
    }

    private _setReadingAid(data: ReadingAidSettingsEntity): void {
        // Redraw only when something the overlay depends on actually flips
        // (enabled / mode / language / sandhi).
        const isChanged = data.isEnabled !== this._isEnabled
            || data.zhReadingMode !== this._zhReadingMode
            || data.language !== this._language
            || data.isToneSandhiOn !== this._isToneSandhiEnabled;
        if (!isChanged) {
            return;
        }

        // A toggle / mode / language change starts a new generation:
        // clear every section's drawn readings, drop the cached resolved
        // language, and reset idempotence so the next `annotateActive`
        // redraws (or leaves them cleared when off).
        this._isEnabled = data.isEnabled;
        this._zhReadingMode = data.zhReadingMode;
        this._language = data.language;
        this._isToneSandhiEnabled = data.isToneSandhiOn;
        this._readingAidLanguageResolver.setLanguage(data.language);

        // Reserve (or release) room for the overlay readings BEFORE (re)drawing,
        // so each token lays out against the reserved space — above readings
        // need line-height, right-side zhuyin needs letter-spacing. The reserve
        // also reflects the new mode (hanyuPinyin↔taiwanZhuyin switches above↔right).
        const isLaidOutAgain = this._applySpacingToLoadedDocuments();

        // A toggle / mode change supersedes any in-flight live-restyle
        // suspension, so the redraw below isn't blocked.
        this._isSuspended = false;
        this.redrawReadings();
        // A page laid out again is photographed again without being asked.
        if (!isLaidOutAgain) {
            this._tellReadingsRedrawnAsync().catch((error: unknown) => console.error(error));
        }
    }

    /**
     * The host has the reading file of [notation] now: the first download
     * landed, or the book opened with it. The readings the page lacked get their
     * room and are drawn at once. Sent again, it changes nothing unless the file failed to
     * load: then the page tries the new one.
     */
    private _setReadingData(notation: ReadingAidNotationEnum): void {
        if (this._servedNotations.has(notation)) {
            return;
        }
        this._servedNotations.add(notation);
        if (this._isEnabled && this._isDrawnNotation(notation)) {
            this._applySpacingToLoadedDocuments();
            this.redrawReadings();
        }
    }

    /**
     * The host has the Chinese word list of [script] now. Nothing on the page
     * changes: only the taps from now on use it. Sent again, it changes nothing
     * unless the list failed to load: then the next tap tries the new one.
     */
    private _setWordList(script: ReadingAidBookScriptEnum): void {
        this._servedWordLists.add(script);
    }

    /** Whether a page can have readings in [notation]: kana is drawn over Japanese in any mode. */
    private _isDrawnNotation(notation: ReadingAidNotationEnum): boolean {
        return notation === this._zhReadingMode || notation === ReadingAidNotationEnum.Furigana;
    }

    /**
     * Tells Flutter that the page in view has other readings, once they are
     * drawn: it keeps pictures of the pages for the page-turn animation.
     */
    private async _tellReadingsRedrawnAsync(): Promise<void> {
        const content = this._foliateReaderRepository.view.renderer?.getContents()[0];
        if (content?.doc) {
            await this._annotationByDoc.get(content.doc);
            this._readingAidHostRepository.sendPageMarksRepainted();
        }
    }

    /**
     * Gives a document the room its readings need as it loads, before its
     * first layout, so no layout settle starts. A later document is chosen
     * by its own writing mode, in a mixed-orientation book. A fixed-layout
     * page gives no room for readings (gotcha #43).
     */
    applySpacingOnLoad(doc: Document): void {
        if (this._foliateReaderRepository.isFixedLayoutDocument(doc)) {
            return;
        }
        // Even while the aid is off: the read-aloud mark puts back the `style`
        // attribute it found, so an indent widened later could be undone.
        this._readingAidDocumentRepository.widenFirstLineIndents(doc);
        this._applySpacingToDocument(doc);
    }

    /**
     * Reserves room for the overlays across all loaded documents: they
     * reserve no layout space themselves, so without it a reading overlaps
     * its neighbour. `Above` (pinyin / furigana) needs extra line-height,
     * `Right` (zhuyin) a right-side column via letter-spacing; the rules in
     * `book-content.sass` match only while the class is on the root. Each
     * document by its own writing mode, so a vertical section never takes
     * the letter-spacing reserve. Returns whether a reserve changed, which lays
     * the page out again.
     */
    private _applySpacingToLoadedDocuments(): boolean {
        let isAnyChanged = false;
        for (const { doc } of this._foliateReaderRepository.getAllLoadedContents()) {
            // A fixed-layout page is not text to draw readings over, and gives
            // no room for them: it is shown as the book drew it (gotcha #43).
            if (
                !this._foliateReaderRepository.isFixedLayoutDocument(doc)
                && this._applySpacingToDocument(doc)
            ) {
                isAnyChanged = true;
            }
        }
        if (isAnyChanged) {
            this._foliateReaderRepository.startLayoutSettleTimer();
        }
        return isAnyChanged;
    }

    /**
     * Sets the reserve's root classes on one document, chosen by THAT
     * document's own writing mode, not the active view's. Returns whether
     * the document's reserve changed.
     */
    private _applySpacingToDocument(doc: Document): boolean {
        // Preload race guard: a mid-navigation slot can expose a body-less doc
        // (Gotcha #16); its own load applies once the body is present.
        if (!this._readingAidDocumentRepository.hasBody(doc)) {
            return false;
        }

        const mode = this.findSpacingModeForDoc(doc);
        const isChanged = (this._spacingModeByDoc.get(doc) ?? ReadingAidSpacingModeEnum.Off)
            !== mode;
        this._spacingModeByDoc.set(doc, mode);
        this._foliateReaderRepository.applyRootClass(
            doc, ABOVE_ROOT_CLASS, mode === ReadingAidSpacingModeEnum.Above,
        );
        this._foliateReaderRepository.applyRootClass(
            doc, RIGHT_ROOT_CLASS, mode === ReadingAidSpacingModeEnum.Right,
        );
        return isChanged;
    }

    /**
     * Drops every reading ({@link _clearReadings}) and gives back the room vertical
     * text keeps for them at the page's edge. The draw pass takes the room again
     * when the aid is on.
     */
    private _clearAll(): void {
        this._clearReadings();
        for (const { doc } of this._foliateReaderRepository.getAllLoadedContents()) {
            // Harmless where it was never set.
            this._readingAidDocumentRepository.releaseVerticalEdge(doc);
        }
    }

    /**
     * Remove every reading overlay this service has drawn and forget which
     * pages were drawn, so each is drawn afresh.
     */
    private _clearReadings(): void {
        // Clear across ALL slots (active + preloaded prev/next), not just the
        // active section: a preloaded sibling chapter keeps its overlay
        // otherwise and shows stale readings when navigated back to after a
        // toggle-off.
        for (const { overlayer, doc } of this._foliateReaderRepository.getAllLoadedContents()) {
            if (overlayer) {
                this._clearDoc(doc, overlayer);
            }
        }
        this._pageKeyByDoc = new WeakMap();
        this._drawRecordByDoc = new WeakMap();
    }

    /**
     * Draws the readings of the page in view in [doc] and notes them in
     * [record]. Draws nothing when [record] is no longer the document's once
     * the tables are loaded: meanwhile the aid was turned off, the page was
     * turned or its text was laid out again, and readings drawn now would
     * belong to a page that is gone, with nothing left to take them off.
     */
    private async _annotateDocAsync(
        doc: Document,
        overlayer: Overlayer,
        record: ReadingAidPageDrawRecordEntity,
    ): Promise<void> {
        // The overlayer (the same layer highlights draw on) is passed in by the
        // caller so this works for any loaded slot, not only the active view.
        const writingMode = this._readingAidDocumentRepository.readWritingMode(doc);
        this._reserveVerticalEdge(doc, writingMode);

        // Collect text nodes up front so the (lazy) tables can be awaited once
        // before the synchronous draw pass — no await inside the per-node loop.
        const nodes = this._collectVisibleTextNodes(doc);
        this._pageTextNodesByDoc.set(doc, nodes);
        const isDrawnLate = await this._loadTablesAsync(nodes);
        if (this._drawRecordByDoc.get(doc) !== record) {
            return;
        }

        this._annotateTextNodes(nodes, new ReadingAidDrawContextEntity(
            overlayer,
            writingMode,
            record,
        ));

        for (const onReadingsAdded of this._readingsAddedListeners) {
            onReadingsAdded(doc);
        }
        if (isDrawnLate && this._isInView(doc)) {
            this._readingAidHostRepository.sendPageMarksRepainted();
        }
    }

    private _isInView(doc: Document): boolean {
        return this._foliateReaderRepository.view.renderer?.getContents()
            .some((content) => content.doc === doc) ?? false;
    }

    /**
     * Vertical edge reserve: inset the column host so the first column's
     * reading clears foliate's page clip. Set in the draw pass, BEFORE we read
     * rects — foliate re-asserts html padding (inline !important) on every
     * render, so a stylesheet rule never wins; re-applying it per draw keeps
     * the reading positioned against the inset layout. Removed in `_clearAll`
     * when the aid goes off.
     */
    private _reserveVerticalEdge(doc: Document, writingMode: string): void {
        if (writingMode === 'vertical-rl' && this._isBookNotationServed) {
            this._readingAidDocumentRepository.reserveVerticalEdge(doc, VERTICAL_EDGE_RESERVE);
        }
    }

    /**
     * Windowed: only nodes on the page [doc]'s view stands on — bounds the
     * overlay to ~one page (fast toggle / redraw / highlight ops), redrawn
     * on page turn by `redrawActivePage`. Only text the reader can see on
     * that page is annotated, judged on the layout of this pass: a
     * reading beside hidden, transparent or clipped text floats alone. Text
     * the book gives a reading of its own keeps that one alone: the author's
     * reading wins, and a second one would be drawn on top of it.
     */
    private _collectVisibleTextNodes(doc: Document): Text[] {
        return this._readingAidDocumentRepository.listTextNodes(doc)
            .filter((node) => this._foliateReaderRepository.isNodeOnCurrentPage(node)
                && !this._bookTextDocumentRepository.isInRubyWithReading(node)
                && this._bookTextDocumentRepository.isVisibleOnPage(node));
    }

    /**
     * Await the table of every notation the nodes need, in parallel, before
     * the synchronous draw pass — a mixed section can need the kuromoji
     * dictionary AND a Chinese table (e.g. stray kana in a Chinese-resolved
     * book). A notation whose load failed draws nothing. Returns whether a table
     * was still to load, so that the page stood without its readings meanwhile.
     */
    private async _loadTablesAsync(nodes: Text[]): Promise<boolean> {
        const needed = new Set<ReadingAidNotationEnum>();
        for (const node of nodes) {
            const notation = this._resolveNotationOf(node.data);
            if (notation !== null) {
                needed.add(notation);
            }
        }
        const loads = [...needed].map((notation) => this._findTableLoad(notation));
        const isLoading = [...needed].some((notation) => this._loadingNotations.has(notation));
        await Promise.all(loads);
        return isLoading;
    }

    private _resolveNotationOf(text: string): ReadingAidNotationEnum | null {
        return this._readingAidLanguageResolver.resolveNotation(text, this._zhReadingMode);
    }

    /**
     * The "load and report" of [notation]'s table, made the first time it is
     * asked for and kept. Nothing to load while the host has no file of it, or
     * when the one it had failed.
     */
    private _findTableLoad(notation: ReadingAidNotationEnum): Promise<void> {
        if (!this._servedNotations.has(notation)) {
            return Promise.resolve();
        }
        let load = this._tableLoadByNotation.get(notation);
        if (load === undefined) {
            this._loadingNotations.add(notation);
            load = this._loadAndReportAsync(notation)
                .finally(() => this._loadingNotations.delete(notation));
            this._tableLoadByNotation.set(notation, load);
        }
        return load;
    }

    /**
     * Has the Finder of [notation] load its table and keep it. A failed load
     * sends the content-free `onReadingAidError` and leaves the reader without
     * that notation's readings, until the host sends its file again; the reader
     * keeps working.
     */
    private async _loadAndReportAsync(notation: ReadingAidNotationEnum): Promise<void> {
        try {
            await this._findFinder(notation).loadTableAsync();
        } catch {
            this._servedNotations.delete(notation);
            this._tableLoadByNotation.delete(notation);
            this._applySpacingToLoadedDocuments();
            this._reportError();
        }
    }

    private _findFinder(
        notation: ReadingAidNotationEnum,
    ): ReadingAidZhReadingFinder | ReadingAidFuriganaFinder {
        return notation === ReadingAidNotationEnum.Furigana
            ? this._readingAidFuriganaFinder
            : this._findZhFinder(notation);
    }

    /** The one load of the word list of [script], as `_findTableLoad` is a table's. */
    private _findWordListLoad(script: ReadingAidBookScriptEnum): Promise<void> {
        if (!this._servedWordLists.has(script)) {
            return Promise.resolve();
        }
        const load = this._wordListLoadByScript.get(script)
            ?? this._loadWordListAndReportAsync(script);
        this._wordListLoadByScript.set(script, load);
        return load;
    }

    /** A failed load is reported once, and tried again only when the host sends the list again. */
    private async _loadWordListAndReportAsync(script: ReadingAidBookScriptEnum): Promise<void> {
        try {
            await this._readingAidDictionaryRepository.loadChineseWordListAsync(script);
        } catch {
            this._servedWordLists.delete(script);
            this._wordListLoadByScript.delete(script);
            this._reportError();
        }
    }

    private _findZhFinder(notation: ReadingAidNotationEnum): ReadingAidZhReadingFinder {
        return notation === ReadingAidNotationEnum.Pinyin
            ? this._readingAidPinyinReadingFinder
            : this._readingAidZhuyinReadingFinder;
    }

    /** The groups of [text] in [notation], from that notation's Finder. */
    private _findReadingGroups(
        notation: ReadingAidNotationEnum,
        text: string,
    ): ReadingAidReadingGroupEntity[] {
        return notation === ReadingAidNotationEnum.Furigana
            ? this._readingAidFuriganaFinder.findReadingGroups(text)
            : this._findZhFinder(notation).findReadingGroups(text, this._isToneSandhiEnabled);
    }

    private _annotateTextNodes(
        nodes: Text[],
        ctx: ReadingAidDrawContextEntity,
    ): void {
        let drawn = 0;
        for (const node of nodes) {
            if (drawn >= MAX_READINGS_PER_PAGE) {
                break;
            }
            drawn = this._annotateTextNode(node, drawn, ctx);
        }
    }

    /**
     * Draw readings for the groups of one text node. The resolver picks the
     * node's notation (kana, or Han in a Japanese book, is furigana; other Han
     * is Chinese in the Chinese notation in effect), that notation's Finder
     * gives the groups, and each group is drawn whole or not at all. Each
     * reading is anchored by a `Range` over its character span (the overlay
     * reads `getClientRects()` — the content DOM is never touched). Returns
     * the running drawn-count.
     */
    private _annotateTextNode(
        node: Text,
        drawnSoFar: number,
        ctx: ReadingAidDrawContextEntity,
    ): number {
        const notation = this._resolveNotationOf(node.data);
        if (notation === null) {
            return drawnSoFar;
        }
        const groups = this._findReadingGroups(notation, node.data);
        const nodeReadings = groups.flatMap((group) => group.readings);
        let drawn = drawnSoFar;
        for (const { readings } of groups) {
            drawn += this._drawGroup(node, readings, nodeReadings, notation, drawn, ctx);
        }
        return drawn;
    }

    /**
     * Draw one group's [readings]; [nodeReadings] are all of [node]'s. The
     * page-cap BUDGET is per group, atomic: when its readings don't all fit
     * under the cap the group draws nothing — a word annotated on its
     * leading kanji only would read as a (wrong) furigana split. (A mid-group
     * rect-less draw failure could theoretically still split a word, but a
     * page-visible non-empty Han sub-span always yields a rect under foliate's
     * laid-out columns — no realistic trigger.)
     * Returns how many readings were drawn.
     */
    private _drawGroup(
        node: Text,
        readings: ReadingAidReadingEntity[],
        nodeReadings: ReadingAidReadingEntity[],
        notation: ReadingAidNotationEnum,
        drawnSoFar: number,
        ctx: ReadingAidDrawContextEntity,
    ): number {
        if (drawnSoFar + readings.length > MAX_READINGS_PER_PAGE) {
            return 0;
        }
        let drawn = 0;
        for (const reading of readings) {
            const overhang = notation === ReadingAidNotationEnum.Furigana
                ? this._calculateOverhang(node, reading, nodeReadings, ctx)
                : 0;
            if (this._drawToken(node, reading, notation, overhang, drawnSoFar + drawn, ctx)) {
                drawn += 1;
            }
        }
        return drawn;
    }

    /**
     * How far [reading] may reach past its characters at each end, in em,
     * without running into the reading beside it (`_calculateRoomToward`). The
     * shorter end counts for both, as the reading stays centred on its characters.
     */
    private _calculateOverhang(
        node: Text,
        reading: ReadingAidReadingEntity,
        nodeReadings: ReadingAidReadingEntity[],
        ctx: ReadingAidDrawContextEntity,
    ): number {
        const scale = this._readKanaScale(ctx);
        const index = nodeReadings.indexOf(reading);
        const end = reading.start + reading.length;
        const roomBefore = index === 0
            ? this._readingAidDocumentRepository.findRoomBeside(node, reading.start, false)
            : this._calculateRoomToward(node, nodeReadings[index - 1], reading.start, scale);
        const roomAfter = index === nodeReadings.length - 1
            ? this._readingAidDocumentRepository.findRoomBeside(node, end, true)
            : this._calculateRoomToward(node, nodeReadings[index + 1], end, scale);
        return Math.min(roomBefore, roomAfter, MAX_OVERHANG);
    }

    /**
     * The room in em from [edge], where a reading's characters end, to
     * [neighbour]: the characters between that carry no reading, and what
     * [neighbour] leaves free of its own characters. Where it reaches past them
     * itself, what it needs is left to it, up to half of the characters between.
     */
    private _calculateRoomToward(
        node: Text,
        neighbour: ReadingAidReadingEntity,
        edge: number,
        scale: number,
    ): number {
        const end = neighbour.start + neighbour.length;
        // One of the two is past the other, whichever side [neighbour] is on.
        const gap = this._countWideCharacters(
            node.data.slice(Math.min(end, edge), Math.max(neighbour.start, edge)),
        );
        const baseLength = this._countWideCharacters(node.data.slice(neighbour.start, end));
        const free = (baseLength - neighbour.reading.length * scale) / 2;
        return Math.max(gap / 2, gap + free);
    }

    private _readKanaScale(ctx: ReadingAidDrawContextEntity): number {
        return ctx.writingMode.startsWith('vertical') ? VERTICAL_READING_SCALE : READING_SCALE;
    }

    /** How many characters of [text] are 1em wide: white space and ASCII are not. */
    private _countWideCharacters(text: string): number {
        return text.match(/[^\s!-~]/gu)?.length ?? 0;
    }

    /**
     * Anchor a reading to a character span and hand it to the overlayer.
     * Returns true when an overlay was added. The `Range` is read-only
     * (it selects characters; it never edits them) so CFIs are untouched.
     * The draw module is chosen by [notation]: zhuyin renders to the right,
     * pinyin and furigana above, furigana up to [overhang] em past the span.
     */
    private _drawToken(
        node: Text,
        reading: ReadingAidReadingEntity,
        notation: ReadingAidNotationEnum,
        overhang: number,
        index: number,
        ctx: ReadingAidDrawContextEntity,
    ): boolean {
        // The range is handed to the overlayer, which keeps it and re-reads
        // `getClientRects()` on every `redraw()` (reflow / spread toggle) to
        // reposition the reading — so it must NOT be detached here. It only
        // ever reads the character span; the content DOM is never mutated.
        const range = this._readingAidDocumentRepository
            .buildReadingRange(node, reading.start, reading.length);
        if (range === null) {
            return false;
        }

        // Capture the base glyph's font-size ONCE here, at annotate time — NOT in
        // the redraw hot path (a per-redraw `getComputedStyle` thrashed
        // pagination). The draw module uses it directly as the reading's scale.
        // Captured per-token from the parent's computed style, so a heading's
        // larger font yields a proportionally larger reading; re-captured on every
        // re-annotate (incl. after a live font-size change), so it stays current.
        // NOT recovered from `rect.height ÷ ratio`: in vertical writing a
        // multi-char token's rect can break per-character or whole, which mis-sized
        // the reading 2× / 0.5×.
        const parentStyle = this._readingAidDocumentRepository.readTextStyle(node);
        const fontSizePx = parentStyle.fontSize;

        const key = `${READING_KEY_PREFIX}${index}`;
        const drawFn = notation === ReadingAidNotationEnum.Zhuyin
            ? this._buildZhuyinDraw(
                range,
                node,
                parentStyle,
                ctx.writingMode,
                ctx.record.zhuyinColumnBoxMap,
                key,
            )
            : this._buildAboveReadingDraw(ctx.record.aboveReadingMap, key);
        const drawnReading = new ReadingAidDrawnReadingEntity(node, {
            reading: reading.reading,
            // Match the base glyph's rendered color so readings track the reader's
            // text color (light in dark mode) and any EPUB-custom color — the SVG
            // overlay otherwise defaults to black, invisible on a dark background.
            color: parentStyle.color,
            writingMode: ctx.writingMode,
            baseFontSize: fontSizePx,
            overhang,
            isEmphasized: parentStyle.isEmphasized,
        });
        ctx.overlayer.add(key, range, (rects, options) => {
            const drawing = drawFn(rects, options);
            drawnReading.drawing = drawing;
            return drawing;
        }, drawnReading.options);
        ctx.record.drawnReadings.push(drawnReading);
        ctx.record.keys.push(key);
        return true;
    }

    private _reportAnnotateError(): void {
        // The overlay pass itself failed (not the tokenizer build). Reading
        // continues; surface a content-free signal and log locally.
        console.warn('[ReadingAid] annotate pass failed');
        this._reportError();
    }

    /**
     * Send the content-free error signal. NEVER include token / reading /
     * EPUB text — only the static route.
     */
    private _reportError(): void {
        this._readingAidHostRepository.sendReadingAidError();
    }

    /**
     * Draws zhuyin beside the character of [node] that [range] holds, centred on its
     * strokes. Where they are is measured on each draw, as a font that loads late or a
     * new line break moves them without a new annotate pass. In vertical text they are
     * in the middle of the character's box. Each draw sets the box of the reading's
     * column in [columnBoxMap] under its overlay [key], and takes it out when the
     * character has no box.
     */
    private _buildZhuyinDraw(
        range: Range,
        node: Text,
        style: ReadingAidTextStyleEntity,
        writingMode: string,
        columnBoxMap: Map<string, DOMRect>,
        key: string,
    ): OverlayerDrawFn {
        const isVertical = writingMode.startsWith('vertical');
        return (_rects, options) => {
            const glyphBox = this._readingAidDocumentRepository
                .measureGlyphBox(range, style, isVertical);
            if (glyphBox === null) {
                columnBoxMap.delete(key);
                return this._readingAidDrawingRepository.drawZhuyinReading([], options);
            }
            columnBoxMap.set(key, this.findZhuyinColumnBox(glyphBox, style.fontSize, 0));
            const glyphMiddle = isVertical
                ? glyphBox.height / 2
                : this._readingAidDocumentRepository
                    .measureGlyphMiddle(node, style, glyphBox.height);
            return this._readingAidDrawingRepository
                .drawZhuyinReading([glyphBox], { ...options, glyphMiddle });
        };
    }

    /**
     * `drawReading`, keeping each group it draws in [aboveReadingMap] under
     * the reading's overlay [key]: the first draw, which foliate's `add` runs at
     * once, and every redraw set it there, so the entry always holds the latest
     * drawing.
     */
    private _buildAboveReadingDraw(
        aboveReadingMap: Map<string, SVGElement>,
        key: string,
    ): OverlayerDrawFn {
        return (rects, options) => {
            const group = this._readingAidDrawingRepository.drawAboveReading(rects, options);
            aboveReadingMap.set(key, group);
            return group;
        };
    }
}
