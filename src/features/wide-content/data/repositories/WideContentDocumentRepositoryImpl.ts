import type { Overlayer } from '@foliate/overlayer.js';

import { BOOK_TEXT_DRAWN_FORMULA_SELECTOR } from '../../../../core/book-text/domain/entities/BookTextDrawnFormulaClass';
import { SHARED_SVG_NAMESPACE } from '../../../../core/shared/domain/entities/SharedSvgNamespace';
import { SHARED_TAPPED_CONTROL_SELECTOR } from '../../../../core/shared/domain/entities/SharedTappedControlSelector';
import { WideContentKindEnum } from '../../domain/entities/WideContentKindEnum';
import type { WideContentOpenLabelsEntity } from '../../domain/entities/WideContentOpenLabelsEntity';
import { WideContentPointerEntity } from '../../domain/entities/WideContentPointerEntity';
import { WideContentReleaseEntity } from '../../domain/entities/WideContentReleaseEntity';
import type { WideContentShrinkEntity } from '../../domain/entities/WideContentShrinkEntity';
import type { WideContentSizeEntity } from '../../domain/entities/WideContentSizeEntity';
import type { WideContentDocumentRepository } from '../../domain/repositories/WideContentDocumentRepository';
import type { WideContentLayoutListener } from '../../domain/repositories/WideContentLayoutListener';
import type { WideContentTapListener } from '../../domain/repositories/WideContentTapListener';
import type { WideContentBadgeDataSource } from '../data_sources/WideContentBadgeDataSource';
import type { WideContentLayoutDataSource } from '../data_sources/WideContentLayoutDataSource';
import type { WideContentMarkupDataSource } from '../data_sources/WideContentMarkupDataSource';
import type { WideContentStyleDataSource } from '../data_sources/WideContentStyleDataSource';

/** The overlayer keys of the badges: this, then the content's place in the document. */
const BADGE_KEY_PREFIX = 'wide-content-badge:';

/** What a tap shows in the photo viewer. */
const PICTURE_SELECTOR = 'img, image';

/** Finds, measures, shrinks and reads the tables and drawn formulas of a section document. */
export class WideContentDocumentRepositoryImpl implements WideContentDocumentRepository {
    /** Who is told of what is tapped in each document. */
    private readonly _tapListeners = new WeakMap<Document, WideContentTapListener>();

    /** The badge last drawn for each piece of content. */
    private readonly _badges = new WeakMap<Element, Element>();

    constructor(
        private readonly _wideContentLayoutDataSource: WideContentLayoutDataSource,
        private readonly _wideContentStyleDataSource: WideContentStyleDataSource,
        private readonly _wideContentMarkupDataSource: WideContentMarkupDataSource,
        private readonly _wideContentBadgeDataSource: WideContentBadgeDataSource,
    ) {}

    findContents(doc: Document): Element[] {
        return Array.from(doc.querySelectorAll(`table, ${BOOK_TEXT_DRAWN_FORMULA_SELECTOR}`))
            .filter((content) => content.parentElement!.closest('table') === null
                // An old Android WebView has no `style` object on a formula.
                && 'style' in content);
    }

    readKind(content: Element): WideContentKindEnum {
        return content.localName === 'table'
            ? WideContentKindEnum.Table
            : WideContentKindEnum.Formula;
    }

    listenLayout(doc: Document, listener: WideContentLayoutListener): void {
        // Shrunk content has a font size of its own, so a section with nothing
        // else in it stays as large when the reader's text style changes. That
        // style is on the root. A dragged slider writes it many times between two
        // frames, and WebKit draws none before every callback is done.
        let pendingFrame: number | null = null;
        const styleObserver = new MutationObserver(() => {
            pendingFrame ??= requestAnimationFrame(() => {
                pendingFrame = null;
                if (doc.defaultView !== null) {
                    listener.onDocumentLayoutChanged(doc);
                }
            });
        });
        const resizeObserver = new ResizeObserver(() => {
            // The section left its frame, which empties its boxes.
            if (doc.defaultView === null) {
                resizeObserver.disconnect();
                styleObserver.disconnect();
                return;
            }
            listener.onDocumentLayoutChanged(doc);
        });
        resizeObserver.observe(doc.body);
        styleObserver.observe(doc.documentElement, { attributeFilter: ['class', 'style'] });
    }

    drawBadges(
        doc: Document,
        overlayer: Overlayer,
        labels: WideContentOpenLabelsEntity | null,
    ): void {
        this.findContents(doc).forEach((content, index) => {
            const key = `${BADGE_KEY_PREFIX}${index}`;
            if (!this._isOpenable(content)) {
                overlayer.remove(key);
                return;
            }
            // foliate hit-tests the boxes of a range, and one with nothing in it has none.
            const range = doc.createRange();
            range.setStartBefore(content);
            // foliate draws again after each layout; by then it may have its own size back.
            overlayer.add(key, range, () => (this._isOpenable(content)
                ? this._drawBadge(content, labels)
                : document.createElementNS(SHARED_SVG_NAMESPACE, 'g')));
        });
    }

    findBadges(doc: Document): ReadonlyMap<Element, Element> {
        const badges = new Map<Element, Element>();
        for (const content of this.findContents(doc)) {
            const badge = this._badges.get(content);
            if (badge?.hasAttribute('aria-label') && this._isOpenable(content)) {
                badges.set(content, badge);
            }
        }
        return badges;
    }

    listenTaps(doc: Document, listener: WideContentTapListener): void {
        this._tapListeners.set(doc, listener);
        this._listenBadgeTaps(doc, listener);
        for (const content of this.findContents(doc)) {
            content.addEventListener('pointerdown', (event: Event) => {
                listener.onContentPointerDown(this._readPointer(event));
            });
            // `pointerup`, not `click`, as a picture's tap: WKWebView withholds
            // `click` on an element that isn't interactive (gotcha #18).
            // On its way down, or a picture in the table would take it first.
            content.addEventListener('pointerup', (event: Event) => {
                this._reportRelease(event, content, listener);
            }, { capture: true });
            content.addEventListener('pointercancel', (event: Event) => {
                listener.onContentPointerCancel(this._readPointer(event));
            });
        }
    }

    measure(content: Element): WideContentSizeEntity {
        return this._isTable(content)
            ? this._wideContentLayoutDataSource.measureTable(content)
            : this._wideContentLayoutDataSource.measureFormula(content);
    }

    readRatio(content: Element): number {
        return this._wideContentStyleDataSource.readRatio(content);
    }

    isLimited(content: Element): boolean {
        return this._wideContentStyleDataSource.isLimited(content);
    }

    isOutdated(content: Element): boolean {
        return this._wideContentStyleDataSource.isOutdated(content);
    }

    readTextScale(content: Element): number {
        return this._wideContentStyleDataSource.readTextScale(content);
    }

    rebaseRatios(formulas: readonly Element[]): void {
        this._wideContentStyleDataSource.rebaseRatios(formulas);
    }

    applyRatios(shrinks: readonly WideContentShrinkEntity[]): void {
        this._wideContentStyleDataSource.applyRatios(shrinks);
    }

    restore(contents: readonly Element[]): void {
        this._wideContentStyleDataSource.restore(contents);
    }

    readMarkupAsync(content: Element): Promise<string | null> {
        return this._wideContentMarkupDataSource
            .readMarkupAsync(content, this.readRatio(content));
    }

    /**
     * The badge of [content], under the name [labels] has for its kind. A screen reader
     * presses it with a `click`, and one that reads the page itself may touch its middle
     * first; a finger alone never clicks it, as the overlay takes no pointers.
     */
    private _drawBadge(
        content: Element,
        labels: WideContentOpenLabelsEntity | null,
    ): SVGGElement {
        const label = labels === null ? null : labels.getLabelOf(this.readKind(content));
        const badge = this._wideContentBadgeDataSource.draw(content, label);
        this._badges.set(content, badge);
        badge.addEventListener('click', () => {
            this._tapListeners.get(content.ownerDocument)?.onBadgePressed(content);
        });
        return badge;
    }

    /**
     * Tells [listener] of the pointers on a badge and close around it. The overlay it's
     * drawn on takes no pointers, so they reach whatever the document has under it, or
     * its root. A finger that went down for a badge may let go a little further off: how
     * far still makes a tap is up to [listener].
     */
    private _listenBadgeTaps(doc: Document, listener: WideContentTapListener): void {
        let pressedContent: Element | null = null;
        doc.addEventListener('pointerdown', (event: PointerEvent) => {
            pressedContent = this._findBadgedContent(doc, event);
            if (pressedContent !== null) {
                listener.onContentPointerDown(this._readPointer(event));
            }
        }, { capture: true });
        doc.addEventListener('pointerup', (event: PointerEvent) => {
            if (pressedContent !== null) {
                this._reportRelease(event, pressedContent, listener);
            }
        }, { capture: true });
    }

    /**
     * The content whose badge [event] is meant for: the finger is on the badge, or near it
     * and on nothing that a tap does something else with.
     */
    private _findBadgedContent(doc: Document, event: PointerEvent): Element | null {
        const { clientX, clientY } = event;
        const contents = this.findContents(doc);
        const content = this._wideContentBadgeDataSource.findNear(
            contents.filter((candidate) => this._isOpenable(candidate)),
            clientX,
            clientY,
        );
        return content !== null
            && (this._wideContentBadgeDataSource.isAt(content, clientX, clientY)
                || this._isOnBlank(event, contents))
            ? content
            : null;
    }

    /** Whether [event] is on no picture, no text and none of [contents]. */
    private _isOnBlank(
        { target, clientX, clientY }: PointerEvent,
        contents: readonly Element[],
    ): boolean {
        const element = target as Element;
        return element.closest(PICTURE_SELECTOR) === null
            && !contents.some((content) => content.contains(element))
            && !this._isOnText(element, clientX, clientY);
    }

    /** Whether a line of the text right in [element] is at ([x], [y]). */
    private _isOnText(element: Element, x: number, y: number): boolean {
        const range = element.ownerDocument.createRange();
        return Array.from(element.childNodes)
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .some((node) => {
                range.selectNodeContents(node);
                return Array.from(range.getClientRects()).some((rect) => (
                    x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
                ));
            });
    }

    /** Tells [listener] of a pointer that let go of [content]; a tap it takes goes no further. */
    private _reportRelease(event: Event, content: Element, listener: WideContentTapListener): void {
        if (listener.onContentPointerUp(this._readRelease(event, content))) {
            event.preventDefault();
            event.stopPropagation();
        }
    }

    /** Whether a tap on [content] opens it: it's drawn smaller, and the host can show it. */
    private _isOpenable(content: Element): boolean {
        return this.readRatio(content) !== 1
            && this._wideContentMarkupDataSource.isReadable(content);
    }

    private _isTable(content: Element): content is HTMLTableElement {
        return this.readKind(content) === WideContentKindEnum.Table;
    }

    private _readRelease(event: Event, content: Element): WideContentReleaseEntity {
        const selection = content.ownerDocument.getSelection();
        const pointer = this._readPointer(event);
        const target = event.target as Element;
        return new WideContentReleaseEntity(
            content.ownerDocument,
            pointer,
            content,
            target.closest(SHARED_TAPPED_CONTROL_SELECTOR) !== null,
            selection !== null && !selection.isCollapsed,
            !content.contains(target)
                && !this._wideContentBadgeDataSource.isAt(content, pointer.x, pointer.y),
        );
    }

    private _readPointer(event: Event): WideContentPointerEntity {
        const pointer = event as PointerEvent;
        return new WideContentPointerEntity(
            pointer.pointerId,
            pointer.isPrimary,
            pointer.clientX,
            pointer.clientY,
            pointer.timeStamp,
        );
    }
}
