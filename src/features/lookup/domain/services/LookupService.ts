import type { FoliateReaderRepository } from '../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import type { FoliateLoadedContent } from '../../../../core/foliate/types/FoliateLoadedContent';
import type { TextMarkColorRepository } from '../../../text-mark/domain/repositories/TextMarkColorRepository';
import type { ReadingAidService } from '../../../reading-aid/domain/services/ReadingAidService';
import type { ReadingAidWordEntity } from '../../../reading-aid/domain/entities/ReadingAidWordEntity';
import type { LookupEnglishWordFinder } from './lookup/LookupEnglishWordFinder';
import type { LookupSentenceFinder } from './lookup/LookupSentenceFinder';
import type { LookupBlockTextEntity } from '../entities/LookupBlockTextEntity';
import { LookupBookWordEntity } from '../entities/LookupBookWordEntity';
import { LookupFoundWordEntity } from '../entities/LookupFoundWordEntity';
import type { LookupHighlightExtentEntity } from '../entities/LookupHighlightExtentEntity';
import { LookupInnerWordEntity } from '../entities/LookupInnerWordEntity';
import { LookupMarkedWordEntity } from '../entities/LookupMarkedWordEntity';
import { LookupTappedWordEntity } from '../entities/LookupTappedWordEntity';
import { LookupWordLanguageEnum } from '../entities/LookupWordLanguageEnum';
import type { LookupWordPlaceEntity } from '../entities/LookupWordPlaceEntity';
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
 * word, the words beside it and the sentence it is in, which the host keeps
 * with a word the reader saves. The content
 * DOM is never mutated — the `Range` only selects characters to compute the
 * CFI + rect (CFI-safety). No new network access: tokenization
 * is the reading aid's (kuromoji for Japanese, the same with the word list of
 * the book's script for Chinese; `connect-src 'self'`) and the
 * browser's own for English. A tap also sends the words beside the tapped one
 * (up to four on each side in English, seven in Chinese and Japanese), for the
 * host to find a phrase or a longer word in.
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
    // pre-push fallback. `TextMarkColorRepository` makes a pale fill of it.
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

    // The word the highlight is on, so the highlight can grow to the phrase,
    // longer word or hyphenated word Flutter found; null when no highlight shows.
    private _markedWord: LookupMarkedWordEntity | null = null;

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
        private readonly _textMarkColorRepository: TextMarkColorRepository,
    ) {
        this._lookupHostRepository.listenClearLookupHighlight(this._closeLookup.bind(this));
        this._lookupHostRepository.listenLookupHighlightColor(this._setHighlightColor.bind(this));
        this._lookupHostRepository.listenLookupHighlightExtent(this._setHighlightExtent.bind(this));
        this._lookupHostRepository.listenLookUpAgain(this._lookUpMarkedWordAgain.bind(this));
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
            this._dropAwaitedWord();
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
            this._closeLookup();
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

        // A reading is no text to look up, whoever drew it: the book's own is
        // left out by `findTappedText`.
        if (this._readingAidService.hasReadingAt(tap.doc, tap.x, tap.y)) {
            return;
        }

        // Resolve the caret under the finger; bail when there's no text node
        // or the tapped character is in no word.
        const point = this._lookupDocumentRepository.findTappedText(tap);
        if (!point) {
            return;
        }
        this._startLookupAt(tap.doc, point);
    }

    /**
     * The `lookUpAgain` route: the reading file landed while the popover of the
     * marked word waited for it, so the tapped character is looked up again, now
     * as the word it is in. Nothing once the popover closed.
     */
    private _lookUpMarkedWordAgain(): void {
        if (this._markedWord !== null) {
            this._startLookupAt(this._markedWord.doc, this._markedWord.point);
        }
    }

    private _startLookupAt(doc: Document, point: LookupTextPointEntity): void {
        // charAt gives '' past the end of the line, which is no lookup character.
        const char = point.text.charAt(point.offset);
        if (!this._lookupEnglishWordFinder.isWordCharacter(char)
            && !this._readingAidService.isLookupCharacter(char)) {
            return;
        }

        // Committing to a lookup: proactively clear any native selection the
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

        this._isPressAwaitingWord = true;
        this._lookUpWordAsync(doc, point, controller.signal)
            .catch(() => this._reportLookupError())
            .finally(() => {
                if (!controller.signal.aborted) {
                    this._isPressAwaitingWord = false;
                }
            });
    }

    /**
     * Look up the word under the tap: find it, highlight it and send
     * `onWordTapped`. The highlight covers the whole word, which may run
     * across inline elements; the CFI and the rect are those of its part in the
     * tapped text node.
     */
    private async _lookUpWordAsync(
        doc: Document,
        point: LookupTextPointEntity,
        signal: AbortSignal,
    ): Promise<void> {
        const block = this._lookupDocumentRepository.readBlockText(point);
        const found = await this._findTappedWordAsync(point, block);
        if (!found) {
            return;
        }
        const nodeSpan = new LookupTextSpanEntity(
            found.span.start - block.nodeStart,
            found.span.length,
        );
        const place = this._findTappedPartPlace(doc, point, nodeSpan);
        const content = this._findContentOf(doc);
        if (!place || !content) {
            return;
        }
        const cfi = this._foliateReaderRepository.view.getCFI(content.index, place.range);
        // A newer tap may have come while the word was being found: this one
        // must not mark a word, or open the popover for one, the reader left.
        if (!cfi || signal.aborted) {
            return;
        }
        const word = this._toTappedWord(found, this._findSentence(doc, point, nodeSpan));
        // A later press may have selected text while the word was being found: the
        // lookup wins, so that selection goes as the popover opens.
        this._lookupDocumentRepository.clearSelection(doc);
        this._paintHighlight(
            content,
            this._lookupDocumentRepository.buildBlockRange(doc, point, found.span),
        );
        this._markedWord = new LookupMarkedWordEntity(doc, point, found, cfi);
        this._sendWordTapped(place.rect, cfi, word);
    }

    /**
     * The word under the tap, with the words beside it, read across the inline
     * elements of its [block]. The only step that differs by language is which
     * finder splits the text: the browser's own segmenter in English; in Chinese
     * and Japanese the reading aid, which takes only the part up to the next
     * break on each side, as splitting a whole chapter takes long.
     */
    private async _findTappedWordAsync(
        point: LookupTextPointEntity,
        block: LookupBlockTextEntity,
    ): Promise<LookupFoundWordEntity | null> {
        if (this._lookupEnglishWordFinder.isWordCharacter(point.text.charAt(point.offset))) {
            return this._lookupEnglishWordFinder.findWordAt(block.text, block.offset);
        }
        const part = this._lookupDocumentRepository.readUnbrokenText(point);
        const word = await this._readingAidService.findWordAtAsync(part.text, part.offset);
        return word && this._toFoundWord(word, block.nodeStart - part.nodeStart);
    }

    /**
     * The Chinese or Japanese [word] of a text that starts at [textStart] of its
     * block. The surface is the one its dictionary is keyed on: the
     * dictionary (基本) form in Japanese; in Chinese the whole segmented word,
     * or the single Han character when no word is found.
     */
    private _toFoundWord(word: ReadingAidWordEntity, textStart: number): LookupFoundWordEntity {
        const words = word.words.map(({ start, text, forms }) => new LookupBookWordEntity(
            text,
            forms,
            new LookupTextSpanEntity(textStart + start, text.length),
        ));
        return new LookupFoundWordEntity(
            word.language === ReadingAidLookupLanguageEnum.Ja
                ? LookupWordLanguageEnum.Ja
                : LookupWordLanguageEnum.Zh,
            word.surface,
            word.reading,
            word.readingPerChar,
            word.runs,
            '',
            words[word.tappedIndex].span,
            words,
            word.tappedIndex,
            word.standardForms,
            word.interchangeForms,
            word.innerWords.map((each) => new LookupInnerWordEntity(
                each.start,
                each.text,
                each.forms,
                each.readingPerChar,
                each.interchangeForms,
            )),
        );
    }

    /** Where the part of the word at [span] that lies in the tapped text node is. */
    private _findTappedPartPlace(
        doc: Document,
        point: LookupTextPointEntity,
        span: LookupTextSpanEntity,
    ): LookupWordPlaceEntity | null {
        const start = Math.max(span.start, 0);
        const end = Math.min(span.start + span.length, point.text.length);
        return this._lookupDocumentRepository.findWordPlace(
            doc,
            point,
            start,
            end - start,
            this._foliateReaderRepository.readFrameScale(doc),
        );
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
        const block = this._lookupDocumentRepository.readBlockLines(doc, point);
        return block && this._lookupSentenceFinder.findSentenceAround(
            block.text,
            new LookupTextSpanEntity(block.nodeStart + span.start, span.length),
        );
    }

    /** The [word] as the host is told of it, in any language. */
    private _toTappedWord(
        word: LookupFoundWordEntity,
        sentence: LookupSentenceEntity | null,
    ): LookupTappedWordEntity {
        return new LookupTappedWordEntity(
            word.language,
            word.surface,
            word.reading,
            word.readingPerChar,
            word.runs,
            word.compound,
            word.words,
            word.tappedIndex,
            sentence,
            word.standardForms,
            word.interchangeForms,
            word.innerWords,
        );
    }

    private _hasPointerMoved(tap: LookupTapEntity): boolean {
        const scale = this._foliateReaderRepository.readFrameScale(tap.doc);
        return Math.abs(tap.x - this._pointerDownX) * scale > TAP_SLOP_PX
            || Math.abs(tap.y - this._pointerDownY) * scale > TAP_SLOP_PX;
    }

    /**
     * Replace the transient selected highlight with one over the characters of
     * [range] of [content]. Their boxes are read on each draw, not taken from
     * foliate: a range that runs on past a reading of the book has its box too.
     */
    private _paintHighlight(content: FoliateLoadedContent, range: Range): void {
        this._clearHighlight();
        content.overlayer?.add(LOOKUP_HIGHLIGHT_KEY, range, this._textMarkColorRepository
            .buildFillDrawFn(
                range,
                this._highlightColor,
                (stretch) => this._lookupDocumentRepository.listTextBoxes(stretch),
            ));
    }

    /**
     * The `setLookupHighlightExtent` route: cover the phrase, the longer word or
     * the hyphenated word Flutter found, the shorter word inside it when only that
     * was found, or the word alone.
     * An extent for a word no longer marked (closed, or another tapped since) is
     * dropped.
     */
    private _setHighlightExtent(extent: LookupHighlightExtentEntity): void {
        const marked = this._markedWord;
        if (marked?.cfi !== extent.cfi) {
            return;
        }
        const content = this._findContentOf(marked.doc);
        if (!content) {
            return;
        }
        this._paintHighlight(content, this._buildExtentRange(marked, extent));
        this._markedWord = marked;
    }

    /**
     * The range [extent] covers around the [marked] word, from its first word to
     * its last; a longer word goes before an inner one, which is part of it.
     */
    private _buildExtentRange(
        marked: LookupMarkedWordEntity,
        extent: LookupHighlightExtentEntity,
    ): Range {
        const { word } = marked;
        const inner = extent.wordsBefore + extent.wordsAfter > 0
            ? undefined
            : word.innerWords[extent.innerWordIndex ?? -1];
        if (inner !== undefined) {
            return this._lookupDocumentRepository.buildBlockRange(
                marked.doc,
                marked.point,
                new LookupTextSpanEntity(word.span.start + inner.start, inner.text.length),
            );
        }
        const spans = [
            ...word.words.slice(
                Math.max(0, word.tappedIndex - extent.wordsBefore),
                word.tappedIndex + extent.wordsAfter + 1,
            ).map((each) => each.span),
            ...(extent.isCompound ? [word.compoundSpan] : []),
        ];
        const start = Math.min(...spans.map((s) => s.start));
        const end = Math.max(...spans.map((s) => s.start + s.length));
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
     * runs, the words beside it and its sentence are the only EPUB-derived
     * strings sent.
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

    /**
     * The popover closed: Flutter dismissed it (the `clearLookupHighlight`
     * route), or a tap did. A word still being looked up again is dropped, or
     * its answer would open the popover once more. With no popover open the
     * route comes late, and the word being found is a newer tap's: it goes on.
     */
    private _closeLookup(): void {
        if (this._isLookupOpen) {
            this._dropAwaitedWord();
        }
        this._isLookupOpen = false;
        this._clearHighlight();
    }

    /** Drops the word still being found, so no popover opens for it. */
    private _dropAwaitedWord(): void {
        this._tapController?.abort();
        this._isPressAwaitingWord = false;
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
        this._markedWord = null;
    }

    /** Cache the selection-highlight fill color pushed from Flutter (theme). */
    private _setHighlightColor(color: string): void {
        this._highlightColor = color;
    }
}
