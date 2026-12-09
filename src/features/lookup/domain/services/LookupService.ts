import { Overlayer } from '@foliate/overlayer.js';

import { FoliateReaderRepositoryImpl } from '../../../../core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { BookTextBlockReader } from '../../../../core/book-text/domain/services/BookTextBlockReader';
import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { ReadingAidWordEntity } from '../../../reading-aid/domain/entities/ReadingAidWordEntity';
import { SharedFrameScaleReader } from '../../../../core/shared/domain/services/SharedFrameScaleReader';
import { LookupRectDto } from '../../data/data_transfer_objects/LookupRectDto';
import { LookupWordTappedDto } from '../../data/data_transfer_objects/LookupWordTappedDto';
import type { LookupCaretDocument } from '../../types/LookupCaretDocument';

// Overlayer key for the transient tap-to-lookup selection highlight. A single
// fixed key means each tap's `overlayer.add` replaces the previous highlight
// (Overlayer.add removes a duplicate key first).
const LOOKUP_HIGHLIGHT_KEY = 'lookup-highlight';

// Max pointer movement (screen px) between pointerdown and pointerup that
// still counts as a tap rather than a drag / scroll. In screen pixels: a
// fixed-layout page is drawn scaled to fit (gotcha #43), so the document's own
// pixels are a different distance on the screen.
const TAP_SLOP_PX = 8;

/**
 * Elements a tap acts on by itself, so it is never a lookup. A link:
 * foliate's `#handleLinks` (view.js) takes the click on the closest
 * `a[href]`, its own selector, and opens a footnote or follows the link. A
 * details' summary folds or unfolds it, a label works its control, and a
 * button, form field or media player with controls takes the tap as the
 * browser's own (HTML's interactive content). The open body of a details is
 * text like any other.
 */
const TAPPED_CONTROL_SELECTOR = [
    'a[href]',
    'details > summary',
    'button',
    'label',
    'input',
    'select',
    'textarea',
    'audio[controls]',
    'video[controls]',
].join(', ');

/** What the container hands a `LookupService`. */
export interface LookupServiceDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
    readonly foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
    readonly readingAidService: ReadingAidService;
}

/**
 * Tap-to-lookup hit-tester.
 *
 * On a single tap on a CJK word, resolves the tapped token, builds a CFI +
 * bounding rect over its character span, and sends `onWordTapped` to
 * Flutter, which drives the dictionary-lookup popover. Mirrors
 * `HighlightService`'s per-doc attach + `view.getCFI` pattern.
 *
 * THREAT MODEL (inherited from `ReadingAidService`).
 * The only EPUB-derived string sent across the bridge is the looked-up
 * `surface` (which the user must see in the popover anyway). The content
 * DOM is never mutated — the `Range` only selects characters to compute the
 * CFI + rect (CFI-safety). No new network access: tokenization
 * is the reading aid's (kuromoji for Japanese, the reading map of the book's
 * script for Chinese word segmentation; `connect-src 'self'`).
 */
export class LookupService {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;
    private readonly _foliateReaderRepositoryImpl: FoliateReaderRepositoryImpl;
    private readonly _readingAidService: ReadingAidService;

    private readonly _blockReader = new BookTextBlockReader();
    private readonly _frameScaleReader = new SharedFrameScaleReader();

    /** Documents already wired with the tap listener (attach-once). */
    private _attachedDocs: WeakSet<Document> = new WeakSet();

    // Pointer-down position, so a `pointerup` can be distinguished from a
    // drag-to-select or a scroll by the distance travelled.
    private _pointerDownX: number = 0;
    private _pointerDownY: number = 0;

    // Fill color (CSS) for the transient selection highlight, pushed from Flutter
    // (the theme's primary) so it tracks light/dark; the neutral grey is only a
    // pre-push fallback. Rendered at the overlayer's ~0.3 opacity → a pale fill.
    private _highlightColor: string = 'rgb(127, 127, 127)';

    // The newest committed tap's controller. A tap aborts the one before it, and
    // the async resolution bails when its signal is aborted, so a slow cold-load
    // lookup can't paint its highlight / reopen the popover after the user has
    // moved on.
    private _tapController: AbortController | null = null;

    // Whether a lookup popover is open on the Flutter side: set when
    // `onWordTapped` is sent, cleared by `clearLookupHighlight` (every Flutter
    // dismiss sends it) or when this service asks Flutter to dismiss.
    private _isLookupOpen: boolean = false;

    // `_isLookupOpen` as it was at pointerdown, so the matching pointerup closes
    // the popover rather than looking a word up. It's sampled at pointerdown
    // because Flutter's own tap-outside dismiss lands between down and up: on
    // iOS the WebView receives that same touch, and the `clearLookupHighlight`
    // Flutter sends may already have cleared `_isLookupOpen` by pointerup.
    private _isTapStartedWithLookupOpen: boolean = false;

    constructor({
        flutterChannelDataSource,
        foliateReaderRepositoryImpl,
        readingAidService,
    }: LookupServiceDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
        this._foliateReaderRepositoryImpl = foliateReaderRepositoryImpl;
        this._readingAidService = readingAidService;
        this._flutterChannelDataSource.register('clearLookupHighlight', this._onClearLookupHighlight.bind(this));
        this._flutterChannelDataSource.register('setLookupHighlightColor', this._setHighlightColor.bind(this));
    }

    /**
     * Wire the tap listeners for one section document. Idempotent per
     * Document — re-attaching the same doc is a no-op.
     */
    attachTapListener(doc: Document): void {
        if (this._attachedDocs.has(doc)) {
            return;
        }
        this._attachedDocs.add(doc);
        doc.addEventListener('pointerdown', this._onPointerDown.bind(this));
        doc.addEventListener('pointerup', this._onPointerUp.bind(this, doc));
    }

    private _onPointerDown(e: PointerEvent): void {
        this._pointerDownX = e.clientX;
        this._pointerDownY = e.clientY;
        this._isTapStartedWithLookupOpen = this._isLookupOpen;
    }

    private _onPointerUp(doc: Document, e: PointerEvent): void {
        // Tap check: ignore when text is selected (drag-to-select), or when
        // the pointer moved appreciably since pointerdown (scroll / swipe).
        if (this._hasSelection(doc) || this._hasPointerMoved(doc, e)) {
            return;
        }

        // A tap while the popover is open closes it, wherever it lands.
        // Flutter's tap-outside catcher can't guarantee that alone: it loses a
        // tap held past the WebView's long-press recognizer, and on iOS the
        // WebView sees the touch even when the catcher wins
        // (flutter/flutter#179916).
        if (this._isTapStartedWithLookupOpen) {
            this._isLookupOpen = false;
            this._clearHighlight();
            this._flutterChannelDataSource.send('onLookupDismissRequested');
            return;
        }

        // A tap on a control belongs to the control: the `click` that ends
        // this same tap does its own action, and a lookup would open over it.
        if ((e.target as Element).closest(TAPPED_CONTROL_SELECTOR) !== null) {
            return;
        }

        // Resolve the caret under the finger; bail when there's no text node
        // or the tapped character is not CJK Han / kana.
        const caret = this._findVisibleTextCaret(doc, e);
        if (!caret) {
            return;
        }
        this._startLookupAtCaret(doc, caret, e);
    }

    private _startLookupAtCaret(doc: Document, caret: Range, e: PointerEvent): void {
        // _findVisibleTextCaret only hands out a caret inside a Text node.
        const node = caret.startContainer as Text;
        const offset = this._findCharOffsetAtPoint(
            doc,
            node,
            caret.startOffset,
            e.clientX,
            e.clientY,
        );
        // charAt gives '' past the end of the line, which is no lookup character.
        if (!this._readingAidService.isLookupCharacter(node.data.charAt(offset))) {
            return;
        }

        // Committing to a CJK lookup: proactively clear any native selection the
        // tap created (a collapsed caret, or an OS word-select) so the lookup
        // popover isn't fighting selection handles / the iOS magnifier. The
        // CFI/rect Range built downstream is detached and never added to the
        // selection, so this only removes the platform's own tap selection.
        doc.getSelection()?.removeAllRanges();

        // Abort the tap before this one and claim a controller, so the async
        // resolution of the older tap can detect it was superseded before it
        // paints or sends.
        this._tapController?.abort();
        const controller = new AbortController();
        this._tapController = controller;

        this._paintHighlightAndSendWordTappedAsync(doc, node, offset, controller.signal)
            .catch(() => this._onLookupError());
    }

    private _hasSelection(doc: Document): boolean {
        const sel = doc.getSelection();
        return !!sel && !sel.isCollapsed;
    }

    private _hasPointerMoved(doc: Document, e: PointerEvent): boolean {
        const scale = this._frameScaleReader.readScale(doc);
        return Math.abs(e.clientX - this._pointerDownX) * scale > TAP_SLOP_PX
            || Math.abs(e.clientY - this._pointerDownY) * scale > TAP_SLOP_PX;
    }

    /**
     * The caret under the finger when it falls in text the reader can see
     * there; a tap on any other is a tap on empty space. The caret falls in
     * the text nearest the finger on its line, painted or not; text under
     * `inert` shows, but HTML takes it out of every interaction.
     */
    private _findVisibleTextCaret(doc: Document, e: PointerEvent): Range | null {
        const caret = this._findCaretRangeFromPoint(doc, e.clientX, e.clientY);
        if (!caret) {
            return null;
        }
        const node = caret.startContainer;
        if (node.nodeType !== Node.TEXT_NODE
            || !this._blockReader.isVisibleOnPage(node as Text)
            || node.parentElement!.closest('[inert]') !== null) {
            return null;
        }
        return caret;
    }

    /**
     * Resolve the tapped token, build its CFI + rect, and send
     * `onWordTapped`. The lookup surface is language-specific: Japanese
     * sends the kuromoji **dictionary (基本) form** (JMdict is keyed on it);
     * Chinese sends the whole segmented **word** containing the tap (whole-word lookup),
     * falling back to the single Han character.
     */
    private async _paintHighlightAndSendWordTappedAsync(
        doc: Document,
        node: Text,
        offset: number,
        signal: AbortSignal,
    ): Promise<void> {
        // The word under the tap, in the language it is looked up in, with its
        // readings: the host shows them (they come from the reading map /
        // tokenizer). Still only EPUB-derived strings the user already sees.
        const word = await this._readingAidService.findWordAtAsync(node.data, offset);
        if (!word) {
            return;
        }

        // Build a read-only Range over the token's character span — used for
        // BOTH the CFI and the anchor rect. The content DOM is never mutated.
        const range = doc.createRange();
        range.setStart(node, word.start);
        range.setEnd(node, word.start + word.length);
        const domRect = range.getBoundingClientRect();
        if (domRect.width === 0 && domRect.height === 0) {
            return;
        }

        // Resolve this section's index, exactly like HighlightService.
        const content = this._findContentOf(doc);
        if (!content) {
            return;
        }
        const cfi = this._foliateReaderRepositoryImpl.view.getCFI(content.index, range);
        if (!cfi) {
            return;
        }

        // Stale-tap guard: a newer tap superseded this lookup
        // while its word resolution awaited a possibly-cold segmenter/tokenizer.
        // Bail before any side effect so a slow lookup can't paint its
        // transient selected highlight over — or reopen the popover for — a word
        // the user has already moved on from.
        if (signal.aborted) {
            return;
        }

        // Draw the transient "selected" highlight over the tapped word through
        // the section's overlayer — the same overlay layer user highlights use,
        // so it maps iframe→screen coordinates correctly. Cleared on popover
        // dismiss (`clearLookupHighlight`); a re-tap replaces it (same key).
        this._clearHighlight();
        content.overlayer?.add(LOOKUP_HIGHLIGHT_KEY, range, Overlayer.highlight, {
            color: this._highlightColor,
        });

        this._sendWordTapped(doc, domRect, cfi, word);
    }

    private _findContentOf(doc: Document) {
        return this._foliateReaderRepositoryImpl.view.renderer
            .getContents()
            .find((c) => c.doc === doc);
    }

    /**
     * The looked-up surface, its readings (whole-word / per-char), and
     * the display runs are the only EPUB-derived strings sent — all
     * repackagings of the same word the user sees in the popover head.
     */
    private _sendWordTapped(
        doc: Document,
        domRect: DOMRect,
        cfi: string,
        word: ReadingAidWordEntity,
    ): void {
        this._isLookupOpen = true;
        this._flutterChannelDataSource.send('onWordTapped', new LookupWordTappedDto(
            word.surface,
            cfi,
            word.language,
            word.reading,
            word.readingPerChar,
            word.runs,
            this._convertToTopLevelRect(doc, domRect),
        ));
    }

    /**
     * Map the iframe-local range rect to the top-level WebView viewport by
     * adding the section iframe's own position. In paginated column layout
     * the iframe spans ALL columns inside a scrolling container, so the
     * iframe-local rect is column-shifted (often off-screen) relative to
     * what's visible; `frameElement`'s rect (same-origin) reflects that
     * scroll + offset. A fixed-layout frame is drawn scaled to fit (gotcha
     * #43), and the rect is in the document's own pixels, so it is scaled
     * the same way. Flutter then adds the WebView's global origin. Falls
     * back to the raw rect if the frame element is unreachable.
     */
    private _convertToTopLevelRect(doc: Document, domRect: DOMRect): LookupRectDto {
        const frameRect = doc.defaultView?.frameElement?.getBoundingClientRect();
        const originX = frameRect?.left ?? 0;
        const originY = frameRect?.top ?? 0;
        const scale = this._frameScaleReader.readScale(doc);
        return new LookupRectDto(
            originX + domRect.left * scale,
            originY + domRect.top * scale,
            domRect.width * scale,
            domRect.height * scale,
        );
    }

    /**
     * Caret hit-test. `caretRangeFromPoint` is the WebKit / Blink standard
     * (both engine families this app ships on); `caretPositionFromPoint`
     * is the spec name some engines expose instead, used as a fallback.
     */
    private _findCaretRangeFromPoint(doc: Document, x: number, y: number): Range | null {
        const docWithCaret: LookupCaretDocument = doc;
        if (typeof docWithCaret.caretRangeFromPoint === 'function') {
            return docWithCaret.caretRangeFromPoint(x, y);
        }
        if (typeof docWithCaret.caretPositionFromPoint === 'function') {
            const pos = docWithCaret.caretPositionFromPoint(x, y);
            if (!pos) {
                return null;
            }
            const range = doc.createRange();
            // Only the start is read; a start past the new range's end moves the end too.
            range.setStart(pos.offsetNode, pos.offset);
            return range;
        }
        return null;
    }

    /**
     * The offset of the character under (x, y), given the caret the hit-test
     * returned. `caretRangeFromPoint` answers with the nearest caret
     * boundary, so a point on the far half of a glyph (right half across a
     * line, lower half in vertical-rl) puts the caret AFTER that glyph: the
     * character before the caret is the tapped one when one of its boxes
     * holds the point. A point in neither glyph (the gap between lines) keeps
     * the character after the caret. Works in UTF-16 units, like the rest of
     * this file.
     */
    private _findCharOffsetAtPoint(
        doc: Document,
        node: Text,
        caretOffset: number,
        x: number,
        y: number,
    ): number {
        if (caretOffset === 0) {
            return caretOffset;
        }
        const before = doc.createRange();
        before.setStart(node, caretOffset - 1);
        before.setEnd(node, caretOffset);
        const isBeforeTapped = Array.from(before.getClientRects())
            .some((rect) => this._isPointInRect(x, y, rect));
        return isBeforeTapped ? caretOffset - 1 : caretOffset;
    }

    // Edges count as inside, so a point on the line two glyphs share goes to the
    // one before the caret.
    private _isPointInRect(x: number, y: number, rect: DOMRect): boolean {
        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    }

    private _onLookupError(): void {
        // The hit-test / tokenize pass failed. Reading continues; surface a
        // content-free signal (reuses the reading-aid error route) and log
        // locally — never forward any EPUB text.
        console.warn('[ReaderLookup] lookup pass failed');
        this._flutterChannelDataSource.send('onReadingAidError');
    }

    /** The `clearLookupHighlight` route: Flutter dismissed the popover. */
    private _onClearLookupHighlight(): void {
        this._isLookupOpen = false;
        this._clearHighlight();
    }

    /**
     * Remove the transient selection highlight from every loaded section's
     * overlayer. Run on every popover dismiss and before drawing the next tap's
     * highlight, so a stale highlight never lingers in a section the tap didn't
     * land in.
     */
    private _clearHighlight(): void {
        for (const content of this._foliateReaderRepositoryImpl.view.renderer.getContents()) {
            content.overlayer?.remove(LOOKUP_HIGHLIGHT_KEY);
        }
    }

    /** Cache the selection-highlight fill color pushed from Flutter (theme). */
    private _setHighlightColor(color: string): void {
        this._highlightColor = color;
    }
}
