import { Overlayer } from '@foliate/overlayer.js';

import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { FoliateLoadedContent } from '../../../../core/foliate/types/FoliateLoadedContent';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { ReadingAidWordEntity } from '../../../reading-aid/domain/entities/ReadingAidWordEntity';
import type { LookupEnglishWordFinder } from './lookup/LookupEnglishWordFinder';
import type { LookupSentenceFinder } from './lookup/LookupSentenceFinder';
import type { LookupEnglishWordEntity } from '../entities/LookupEnglishWordEntity';
import type { LookupHighlightExtentEntity } from '../entities/LookupHighlightExtentEntity';
import { LookupMarkedEnglishWordEntity } from '../entities/LookupMarkedEnglishWordEntity';
import { LookupTappedWordEntity } from '../entities/LookupTappedWordEntity';
import { LookupWordLanguageEnum } from '../entities/LookupWordLanguageEnum';
import { ReadingAidLookupLanguageEnum } from '../../../reading-aid/domain/entities/ReadingAidLookupLanguageEnum';
import type { LookupPointerEntity } from '../entities/LookupPointerEntity';
import type { LookupRectEntity } from '../entities/LookupRectEntity';
import type { LookupSentenceEntity } from '../entities/LookupSentenceEntity';
import type { LookupTapEntity } from '../entities/LookupTapEntity';
import type { LookupTextPointEntity } from '../entities/LookupTextPointEntity';
import { LookupTextSpanEntity } from '../entities/LookupTextSpanEntity';
import type { LookupDocumentRepository } from '../repositories/LookupDocumentRepository';
import type { LookupTapListener } from '../repositories/LookupTapListener';
import type { LookupHostRepository } from '../repositories/LookupHostRepository';

// Overlayer key for the transient tap-to-lookup selection highlight. A single
// fixed key means each tap's `overlayer.add` replaces the previous highlight
// (Overlayer.add removes a duplicate key first).
const LOOKUP_HIGHLIGHT_KEY = 'lookup-highlight';

// Max pointer movement (screen px) between pointerdown and pointerup that
// still counts as a tap rather than a drag / scroll. In screen pixels: a
// fixed-layout page is drawn scaled to fit (gotcha #43), so the document's own
// pixels are a different distance on the screen.
const TAP_SLOP_PX = 8;

// Longest press (ms) that still looks a word up. The platform decides on its own
// when a press selects text (about 500 ms on iOS, 400 ms on Android by default)
// and makes the selection some time after, so a finger lifted right then shows no
// selection yet. Stopping well short of both keeps that press from being a lookup.
const LOOKUP_MAX_PRESS_MS = 300;

/**
 * Tap-to-lookup hit-tester.
 *
 * On a single tap on a CJK word or an English word (a Latin letter, in any
 * book), resolves the tapped token, builds a CFI +
 * bounding rect over its character span, and sends `onWordTapped` to
 * Flutter, which drives the dictionary-lookup popover. Mirrors
 * `HighlightService`'s per-doc attach + `view.getCFI` pattern.
 *
 * THREAT MODEL (inherited from `ReadingAidService`).
 * The only EPUB-derived strings sent across the bridge are the looked-up
 * word and the sentence it is in, which the host keeps with a word the
 * reader saves. The content
 * DOM is never mutated — the `Range` only selects characters to compute the
 * CFI + rect (CFI-safety). No new network access: tokenization
 * is the reading aid's (kuromoji for Japanese, the reading map of the book's
 * script for Chinese word segmentation; `connect-src 'self'`) and the
 * browser's own for English. An English tap also sends up to four words of
 * its sentence on each side, for the host to find a phrase in.
 */
export class LookupService implements LookupTapListener {
    /** Documents already wired with the tap listener (attach-once). */
    private _attachedDocs: WeakSet<Document> = new WeakSet();

    // Pointer-down position, so a `pointerup` can be distinguished from a
    // drag-to-select or a scroll by the distance travelled.
    private _pointerDownX: number = 0;
    private _pointerDownY: number = 0;

    // When the pointer went down, by the event's own clock, so a busy page
    // doesn't make a press look longer than it was. Infinity until the first
    // pointerdown: a pointerup with none before it is no long press.
    private _pointerDownTime: number = Infinity;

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

    // Whether the newest press started a lookup whose word is still being found.
    // The next press ends it though the lookup goes on: a dictionary load that
    // never settles would otherwise keep every later selection from being made.
    private _isPressAwaitingWord: boolean = false;

    // The English word the highlight is on, so the highlight can grow to the
    // phrase or hyphenated word Flutter found; null when no highlight shows, or
    // for a Chinese or Japanese word, whose highlight never changes.
    private _markedEnglishWord: LookupMarkedEnglishWordEntity | null = null;

    // `_isLookupOpen` as it was at pointerdown, so the matching pointerup closes
    // the popover rather than looking a word up. It's sampled at pointerdown
    // because Flutter's own tap-outside dismiss lands between down and up: on
    // iOS the WebView receives that same touch, and the `clearLookupHighlight`
    // Flutter sends may already have cleared `_isLookupOpen` by pointerup.
    private _isTapStartedWithLookupOpen: boolean = false;

    // Whether a tap looks a word up; not while the reader edits highlights.
    private _isEnabled: boolean = true;

    constructor(
        private readonly _lookupHostRepository: LookupHostRepository,
        private readonly _foliateReaderRepository: FoliateReaderRepository,
        private readonly _readingAidService: ReadingAidService,
        private readonly _lookupDocumentRepository: LookupDocumentRepository,
        private readonly _lookupEnglishWordFinder: LookupEnglishWordFinder,
        private readonly _lookupSentenceFinder: LookupSentenceFinder,
    ) {
        this._lookupHostRepository.listenClearLookupHighlight(this._closeLookup.bind(this));
        this._lookupHostRepository.listenLookupHighlightColor(this._setHighlightColor.bind(this));
        this._lookupHostRepository.listenLookupHighlightExtent(this._setHighlightExtent.bind(this));
    }

    /**
     * Whether a selection made now would come on top of a lookup: the popover is
     * open, or the newest press is the one whose word is being found.
     */
    get isLookingUp(): boolean {
        return this._isLookupOpen || this._isPressAwaitingWord;
    }

    /**
     * Turns tap-to-lookup on or off. Turned off, it also drops the word still
     * being found, so no popover opens over what the taps are for now.
     */
    setEnabled(isEnabled: boolean): void {
        this._isEnabled = isEnabled;
        if (!isEnabled) {
            this._tapController?.abort();
            this._isPressAwaitingWord = false;
        }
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
        this._lookupDocumentRepository.listenTaps(doc, this);
    }

    onTapStart(pointer: LookupPointerEntity): void {
        this._pointerDownX = pointer.x;
        this._pointerDownY = pointer.y;
        this._pointerDownTime = pointer.time;
        this._isTapStartedWithLookupOpen = this._isLookupOpen;
        this._isPressAwaitingWord = false;
    }

    onTapEnd(tap: LookupTapEntity): void {
        // Tap check: ignore when text is selected (drag-to-select), or when
        // the pointer moved appreciably since pointerdown (scroll / swipe).
        if (this._lookupDocumentRepository.hasSelection(tap.doc) || this._hasPointerMoved(tap)) {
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
            this._lookupHostRepository.sendLookupDismissRequested();
            return;
        }

        if (!this._isEnabled) {
            return;
        }

        // A press held this long is on its way to selecting text.
        if (tap.time - this._pointerDownTime > LOOKUP_MAX_PRESS_MS) {
            return;
        }

        // A tap on a control belongs to the control: the `click` that ends
        // this same tap does its own action, and a lookup would open over it.
        if (this._lookupDocumentRepository.isOnControl(tap)) {
            return;
        }

        // Resolve the caret under the finger; bail when there's no text node
        // or the tapped character is not CJK Han / kana.
        const point = this._lookupDocumentRepository.findTappedText(tap);
        if (!point) {
            return;
        }
        this._startLookupAt(tap.doc, point);
    }

    private _startLookupAt(doc: Document, point: LookupTextPointEntity): void {
        // charAt gives '' past the end of the line, which is no lookup character.
        const char = point.text.charAt(point.offset);
        const isEnglish = this._lookupEnglishWordFinder.isWordCharacter(char);
        if (!isEnglish && !this._readingAidService.isLookupCharacter(char)) {
            return;
        }

        // Committing to a CJK lookup: proactively clear any native selection the
        // tap created (a collapsed caret, or an OS word-select) so the lookup
        // popover isn't fighting selection handles / the iOS magnifier. The
        // CFI/rect Range built downstream is detached and never added to the
        // selection, so this only removes the platform's own tap selection.
        this._lookupDocumentRepository.clearSelection(doc);

        // Abort the tap before this one and claim a controller, so the async
        // resolution of the older tap can detect it was superseded before it
        // paints or sends.
        this._tapController?.abort();
        const controller = new AbortController();
        this._tapController = controller;

        if (isEnglish) {
            this._paintHighlightAndSendEnglishWordTapped(doc, point);
            return;
        }
        this._isPressAwaitingWord = true;
        this._paintHighlightAndSendWordTappedAsync(doc, point, controller.signal)
            .catch(() => this._reportLookupError())
            .finally(() => {
                if (!controller.signal.aborted) {
                    this._isPressAwaitingWord = false;
                }
            });
    }

    /**
     * Find the English word under the tap with the words around it in its
     * sentence, which may run across inline elements, then mark it and send
     * `onWordTapped`. Synchronous: the segmenter is the browser's own, so no
     * newer tap can land in between. The mark covers the part of the word in
     * the tapped text node, until Flutter says what it found
     * ({@link _setHighlightExtent}).
     */
    private _paintHighlightAndSendEnglishWordTapped(
        doc: Document,
        point: LookupTextPointEntity,
    ): void {
        try {
            const block = this._lookupDocumentRepository.readBlockText(doc, point);
            const word = this._lookupEnglishWordFinder.findWordAt(block.text, block.offset);
            if (!word) {
                return;
            }
            const start = Math.max(word.start - block.nodeStart, 0);
            const end = Math.min(word.start + word.length - block.nodeStart, point.text.length);
            const place = this._lookupDocumentRepository.findWordPlace(
                doc,
                point,
                start,
                end - start,
                this._foliateReaderRepository.readFrameScale(doc),
            );
            const content = this._findContentOf(doc);
            if (!place || !content) {
                return;
            }
            const cfi = this._foliateReaderRepository.view.getCFI(content.index, place.range);
            if (!cfi) {
                return;
            }
            this._paintHighlight(content, place.range);
            this._markedEnglishWord = new LookupMarkedEnglishWordEntity(
                doc,
                point,
                word,
                cfi,
                place.range,
            );
            const span = new LookupTextSpanEntity(word.start - block.nodeStart, word.length);
            this._sendWordTapped(
                place.rect,
                cfi,
                this._toTappedEnglishWord(word, this._findSentence(doc, point, span)),
            );
        } catch {
            this._reportLookupError();
        }
    }

    /**
     * The sentence of the word at [span] of the tapped text node, where it may
     * start before the node or end after it.
     */
    private _findSentence(
        doc: Document,
        point: LookupTextPointEntity,
        span: LookupTextSpanEntity,
    ): LookupSentenceEntity | null {
        const block = this._lookupDocumentRepository.readBlockTextWithoutReadings(doc, point);
        return block && this._lookupSentenceFinder.findSentenceAround(
            block.text,
            new LookupTextSpanEntity(block.nodeStart + span.start, span.length),
        );
    }

    /** The English [word] as the host is told of it: no readings. */
    private _toTappedEnglishWord(
        word: LookupEnglishWordEntity,
        sentence: LookupSentenceEntity | null,
    ): LookupTappedWordEntity {
        return new LookupTappedWordEntity(
            LookupWordLanguageEnum.En,
            word.surface,
            '',
            [],
            [],
            word.compound,
            word.wordsBefore,
            word.wordsAfter,
            sentence,
            [],
            [],
        );
    }

    /** The Chinese or Japanese [word] as the host is told of it: no context words. */
    private _toTappedReadingAidWord(
        word: ReadingAidWordEntity,
        sentence: LookupSentenceEntity | null,
    ): LookupTappedWordEntity {
        return new LookupTappedWordEntity(
            word.language === ReadingAidLookupLanguageEnum.Ja
                ? LookupWordLanguageEnum.Ja
                : LookupWordLanguageEnum.Zh,
            word.surface,
            word.reading,
            word.readingPerChar,
            word.runs,
            '',
            [],
            [],
            sentence,
            word.standardForms,
            word.interchangeForms,
        );
    }

    private _hasPointerMoved(tap: LookupTapEntity): boolean {
        const scale = this._foliateReaderRepository.readFrameScale(tap.doc);
        return Math.abs(tap.x - this._pointerDownX) * scale > TAP_SLOP_PX
            || Math.abs(tap.y - this._pointerDownY) * scale > TAP_SLOP_PX;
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
        point: LookupTextPointEntity,
        signal: AbortSignal,
    ): Promise<void> {
        // The word under the tap, in the language it is looked up in, with its
        // readings: the host shows them (they come from the reading map /
        // tokenizer). Still only EPUB-derived strings the user already sees.
        const word = await this._readingAidService.findWordAtAsync(point.text, point.offset);
        if (!word) {
            return;
        }

        // A read-only Range over the token's character span, used for BOTH
        // the CFI and the anchor rect. The content DOM is never mutated.
        const place = this._lookupDocumentRepository.findWordPlace(
            doc,
            point,
            word.start,
            word.length,
            this._foliateReaderRepository.readFrameScale(doc),
        );
        if (!place) {
            return;
        }

        // Resolve this section's index, exactly like HighlightService.
        const content = this._findContentOf(doc);
        if (!content) {
            return;
        }
        const cfi = this._foliateReaderRepository.view.getCFI(content.index, place.range);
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

        // A later press may have selected text while the word was being found: the
        // lookup wins, so that selection goes as the popover opens.
        this._lookupDocumentRepository.clearSelection(doc);

        // Draw the transient "selected" highlight over the tapped word through
        // the section's overlayer — the same overlay layer user highlights use,
        // so it maps iframe→screen coordinates correctly. Cleared on popover
        // dismiss (`clearLookupHighlight`); a re-tap replaces it (same key).
        this._paintHighlight(content, place.range);
        const span = new LookupTextSpanEntity(word.start, word.length);
        this._sendWordTapped(
            place.rect,
            cfi,
            this._toTappedReadingAidWord(word, this._findSentence(doc, point, span)),
        );
    }

    /** Replace the transient selected highlight with one over [range] of [content]. */
    private _paintHighlight(content: FoliateLoadedContent, range: Range): void {
        this._clearHighlight();
        content.overlayer?.add(LOOKUP_HIGHLIGHT_KEY, range, Overlayer.highlight, {
            color: this._highlightColor,
        });
    }

    /**
     * The `setLookupHighlightExtent` route: cover the phrase or the hyphenated
     * word Flutter found, or the tapped part alone when it found neither. An
     * extent for a word no longer marked (closed, or another tapped since) is
     * dropped.
     */
    private _setHighlightExtent(extent: LookupHighlightExtentEntity): void {
        const marked = this._markedEnglishWord;
        if (marked?.cfi !== extent.cfi) {
            return;
        }
        const content = this._findContentOf(marked.doc);
        if (!content) {
            return;
        }
        this._paintHighlight(content, this._buildExtentRange(marked, extent));
        this._markedEnglishWord = marked;
    }

    /** The range [extent] covers around the [marked] word, from its first word to its last. */
    private _buildExtentRange(
        marked: LookupMarkedEnglishWordEntity,
        extent: LookupHighlightExtentEntity,
    ): Range {
        const { word } = marked;
        const spans = [
            ...word.spansBefore.slice(Math.max(0, word.spansBefore.length - extent.wordsBefore)),
            ...word.spansAfter.slice(0, extent.wordsAfter),
            ...(extent.isCompound ? [word.compoundSpan] : []),
        ];
        if (spans.length === 0) {
            return marked.range;
        }
        const start = Math.min(word.start, ...spans.map((s) => s.start));
        const end = Math.max(word.start + word.length, ...spans.map((s) => s.start + s.length));
        return this._lookupDocumentRepository.buildBlockRange(
            marked.doc,
            marked.point,
            new LookupTextSpanEntity(start, end - start),
        );
    }

    private _findContentOf(doc: Document) {
        return this._foliateReaderRepository.view.renderer
            .getContents()
            .find((c) => c.doc === doc);
    }

    /**
     * The looked-up word, its readings (whole-word / per-char), its display
     * runs and its sentence are the only EPUB-derived strings sent.
     */
    private _sendWordTapped(
        rect: LookupRectEntity,
        cfi: string,
        word: LookupTappedWordEntity,
    ): void {
        this._isLookupOpen = true;
        this._lookupHostRepository.sendWordTapped(
            word,
            cfi,
            rect,
        );
    }

    private _reportLookupError(): void {
        // The hit-test / tokenize pass failed. Reading continues; surface a
        // content-free signal (reuses the reading-aid error route) and log
        // locally — never forward any EPUB text.
        console.warn('[ReaderLookup] lookup pass failed');
        this._lookupHostRepository.sendReadingAidError();
    }

    /** The `clearLookupHighlight` route: Flutter dismissed the popover. */
    private _closeLookup(): void {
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
        for (const content of this._foliateReaderRepository.view.renderer.getContents()) {
            content.overlayer?.remove(LOOKUP_HIGHLIGHT_KEY);
        }
        this._markedEnglishWord = null;
    }

    /** Cache the selection-highlight fill color pushed from Flutter (theme). */
    private _setHighlightColor(color: string): void {
        this._highlightColor = color;
    }
}
