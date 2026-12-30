import { Paginator } from '@foliate/paginator.js';

import { FoliateColumnSpanEntity } from '../../domain/entities/FoliateColumnSpanEntity';

/** What foliate itself holds to the page (`setImageSize` in `paginator.js`). */
const PICTURE_SELECTOR = 'img, svg, video';

type UndoLimit = () => void;

/**
 * Shrinks the pictures that the edge of a page would cut (gotcha #53). A page
 * is a CSS column, so what is longer than it along the side pages follow one
 * another is painted over the next one. On that side foliate caps a picture to
 * `100%` of the box around it, or to the maximum the book gives it, and either
 * may be longer than the page.
 *
 * It measures the section after each layout and touches nothing but the
 * pictures that are cut, and the boxes around them that are too long: what the
 * book's styles come to can't be told before. The limits are taken off again
 * before the next layout, so they follow a page that grows.
 */
export class FoliatePictureLimitDataSource {
    /** Takes the limits off again, by document. */
    private readonly _undoLimits = new WeakMap<Document, UndoLimit[]>();
    private _isInstalled: boolean = false;

    /** Wraps `render` of every `Paginator`. Must run before any book opens. */
    install(): void {
        // Idempotence guard: the patch is global.
        if (this._isInstalled) {
            return;
        }
        this._isInstalled = true;

        const renderNative = Paginator.prototype.render;
        const layOut = this._layOut.bind(this);
        Paginator.prototype.render = function render(this: Paginator): void {
            layOut(this, () => renderNative.call(this));
        };
    }

    /**
     * Has foliate lay [paginator] out with [renderNative], and again when it
     * takes limits: foliate counts the pages and goes to the reader's place
     * within its layout, and does so again only if the body changes size, which
     * limits put back as they were don't do.
     */
    private _layOut(paginator: Paginator, renderNative: () => void): void {
        const doc = paginator.getContents()[0]?.doc;
        const hadLimits = this._hasLimits(doc);
        // foliate keeps a maximum it finds, so it must not find ours.
        this._removeLimits(doc);
        if (hadLimits) {
            // The place in a layout without the limits is not where the reader is.
            function onRelocate(e: Event): void {
                e.stopImmediatePropagation();
            }
            paginator.addEventListener('relocate', onRelocate, { capture: true });
            try {
                renderNative();
            } finally {
                paginator.removeEventListener('relocate', onRelocate, { capture: true });
            }
        } else {
            renderNative();
        }
        this.limitPictures(paginator);
        if (hadLimits || this._hasLimits(doc)) {
            renderNative();
            // foliate takes the maximum off the body each time.
            this.limitPictures(paginator);
        }
    }

    /**
     * Limits the pictures of the section [paginator] has just laid out for the
     * first time, and again whenever its text changes size with no new layout,
     * as it does with the font size, until the section is gone.
     */
    watchPictures(paginator: Paginator): void {
        this.limitPictures(paginator);
        const doc = paginator.getContents()[0]?.doc;
        if (doc?.body?.querySelector(PICTURE_SELECTOR)) {
            const observer = new ResizeObserver(() => this.limitPictures(paginator));
            observer.observe(doc.body);
            // Chromium reports a loop in every frame for one left on a page that is gone.
            doc.defaultView!.addEventListener('pagehide', () => observer.disconnect(), { once: true });
        }
    }

    /** Shrinks the pictures the edge of a page cuts in the section [paginator] shows. */
    limitPictures(paginator: Paginator): void {
        const doc = paginator.getContents()[0]?.doc;
        if (!doc?.body || paginator.scrolled) {
            return;
        }
        this._removeLimits(doc);
        const cutPictures = Array.from(doc.body.querySelectorAll<HTMLElement>(PICTURE_SELECTOR))
            .filter((picture) => !picture.parentElement!.closest('svg')
                && this._measure(paginator, picture)?.isCut);
        // From the body in, since a box is placed by the one it stands in, and
        // all those as deep together, so each depth costs two layouts at most.
        const levels: Set<HTMLElement>[] = [];
        for (const picture of cutPictures) {
            const elements = [picture];
            while (elements[0] !== doc.body) {
                elements.unshift(elements[0].parentElement!);
            }
            elements.forEach((element, depth) => {
                (levels[depth] ??= new Set()).add(element);
            });
        }
        for (const level of levels) {
            // What the book moves out over the edge itself stays as it is.
            const elements = Array.from(level)
                .filter((element) => !this._isPulledOut(paginator, element));
            this._limitToColumn(paginator, elements);
            this._limitToRoom(paginator, elements);
        }
    }

    /** Shortens those of [elements] that are longer than a column. */
    private _limitToColumn(paginator: Paginator, elements: HTMLElement[]): void {
        const spans = elements.map((element) => this._measure(paginator, element));
        elements.forEach((element, i) => {
            const span = spans[i];
            if (span?.isTooLong) {
                this._writeLimit(paginator, element, span.roomLength);
            }
        });
    }

    /** Shortens those of [elements] that start too far into their column to end in it. */
    private _limitToRoom(paginator: Paginator, elements: HTMLElement[]): void {
        const spans = elements.map((element) => this._measure(paginator, element));
        const areHeldAtEnd = elements.map((element) => this._isHeldAtEnd(element));
        elements.forEach((element, i) => {
            const span = spans[i];
            const room = areHeldAtEnd[i] ? span?.roomFromEnd : span?.roomFromStart;
            if (span?.isCut && room !== undefined && room > 0) {
                this._writeLimit(paginator, element, room);
            }
        });
    }

    /**
     * Where [element] stands in the section, or null when it has no box. One
     * that runs on over several columns is as long in each, so the first counts.
     */
    private _measure(paginator: Paginator, element: HTMLElement): FoliateColumnSpanEntity | null {
        const rect = Array.from(element.getClientRects())
            .find(({ width, height }) => width > 0 && height > 0);
        if (rect === undefined) {
            return null;
        }
        const root = element.ownerDocument.documentElement;
        const rootRect = root.getBoundingClientRect();
        const columnLength = paginator.size / (paginator.columnCount ?? 1);
        const columnGap = parseFloat(this._readStyle(root).columnGap) || 0;
        if (paginator.sideProp === 'height') {
            return new FoliateColumnSpanEntity(
                rect.top - rootRect.top,
                rect.bottom - rootRect.top,
                columnLength,
                columnGap,
            );
        }
        return this._isRightToLeft(element.ownerDocument.body)
            ? new FoliateColumnSpanEntity(
                rootRect.right - rect.right,
                rootRect.right - rect.left,
                columnLength,
                columnGap,
            )
            : new FoliateColumnSpanEntity(
                rect.left - rootRect.left,
                rect.right - rootRect.left,
                columnLength,
                columnGap,
            );
    }

    /** Whether [element], when too long, runs over the start of its column, not the end. */
    private _isHeldAtEnd(element: HTMLElement): boolean {
        const { body } = element.ownerDocument;
        if (element === body) {
            return false;
        }
        const isRightToLeft = this._isRightToLeft(element.parentElement!);
        const { cssFloat } = this._readStyle(element);
        const isHeldRight = cssFloat === 'none' ? isRightToLeft : cssFloat === 'right';
        return isHeldRight !== this._isRightToLeft(body);
    }

    /** Whether a negative margin of the book moves [element] back over a column's start. */
    private _isPulledOut(paginator: Paginator, element: HTMLElement): boolean {
        const { body } = element.ownerDocument;
        const edges = paginator.sideProp === 'height'
            ? ['margin-top']
            : ['margin-left', 'margin-right'];
        for (let box = element; box !== body; box = box.parentElement!) {
            const style = this._readStyle(box);
            if (edges.some((edge) => parseFloat(style.getPropertyValue(edge)) < 0)) {
                return true;
            }
        }
        return false;
    }

    /** Lets [element] be no longer than [length], its borders and paddings included. */
    private _writeLimit(paginator: Paginator, element: HTMLElement, length: number): void {
        const { sideProp } = paginator;
        const style = this._readStyle(element);
        const edges = sideProp === 'height' ? ['top', 'bottom'] : ['left', 'right'];
        const edgeLength = style.boxSizing === 'border-box' ? 0 : edges
            .flatMap((edge) => [`padding-${edge}`, `border-${edge}-width`])
            .reduce((sum, name) => sum + (parseFloat(style.getPropertyValue(name)) || 0), 0);
        this._write(element, `max-${sideProp}`, `${Math.max(0, length - edgeLength)}px`);
        this._write(element, `min-${sideProp}`, '0px');
    }

    private _write(element: HTMLElement, name: string, value: string): void {
        const { style, ownerDocument } = element;
        const oldValue = style.getPropertyValue(name);
        const oldPriority = style.getPropertyPriority(name);
        const undoLimits = this._undoLimits.get(ownerDocument) ?? [];
        undoLimits.push(() => style.setProperty(name, oldValue, oldPriority));
        this._undoLimits.set(ownerDocument, undoLimits);
        style.setProperty(name, value, 'important');
    }

    private _hasLimits(doc: Document | undefined): boolean {
        return doc !== undefined && this._undoLimits.has(doc);
    }

    /** Gives every element limited in [doc] back what it had, the last one written first. */
    private _removeLimits(doc: Document | undefined): void {
        if (!doc) {
            return;
        }
        for (const undoLimit of (this._undoLimits.get(doc) ?? []).reverse()) {
            undoLimit();
        }
        this._undoLimits.delete(doc);
    }

    private _isRightToLeft(element: Element): boolean {
        return this._readStyle(element).direction === 'rtl';
    }

    private _readStyle(element: Element): CSSStyleDeclaration {
        return element.ownerDocument.defaultView!.getComputedStyle(element);
    }
}
