import { BOOK_TEXT_DRAWN_FORMULA_SELECTOR } from '../../../../core/book-text/domain/entities/BookTextDrawnFormulaClass';
import { SHARED_TAPPED_CONTROL_SELECTOR } from '../../../../core/shared/domain/entities/SharedTappedControlSelector';
import { WideContentKindEnum } from '../../domain/entities/WideContentKindEnum';
import { WideContentPointerEntity } from '../../domain/entities/WideContentPointerEntity';
import { WideContentReleaseEntity } from '../../domain/entities/WideContentReleaseEntity';
import type { WideContentShrinkEntity } from '../../domain/entities/WideContentShrinkEntity';
import type { WideContentSizeEntity } from '../../domain/entities/WideContentSizeEntity';
import type { WideContentDocumentRepository } from '../../domain/repositories/WideContentDocumentRepository';
import type { WideContentLayoutListener } from '../../domain/repositories/WideContentLayoutListener';
import type { WideContentTapListener } from '../../domain/repositories/WideContentTapListener';
import type { WideContentLayoutDataSource } from '../data_sources/WideContentLayoutDataSource';
import type { WideContentMarkupDataSource } from '../data_sources/WideContentMarkupDataSource';
import type { WideContentStyleDataSource } from '../data_sources/WideContentStyleDataSource';

/** Finds, measures, shrinks and reads the tables and drawn formulas of a section document. */
export class WideContentDocumentRepositoryImpl implements WideContentDocumentRepository {
    constructor(
        private readonly _wideContentLayoutDataSource: WideContentLayoutDataSource,
        private readonly _wideContentStyleDataSource: WideContentStyleDataSource,
        private readonly _wideContentMarkupDataSource: WideContentMarkupDataSource,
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

    listenTaps(doc: Document, listener: WideContentTapListener): void {
        for (const content of this.findContents(doc)) {
            content.addEventListener('pointerdown', (event: Event) => {
                listener.onContentPointerDown(this._readPointer(event));
            });
            // `pointerup`, not `click`, as a picture's tap: WKWebView withholds
            // `click` on an element that isn't interactive (gotcha #18).
            // On its way down, or a picture in the table would take it first.
            content.addEventListener('pointerup', (event: Event) => {
                if (listener.onContentPointerUp(this._readRelease(event, content))) {
                    event.preventDefault();
                    event.stopPropagation();
                }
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

    private _isTable(content: Element): content is HTMLTableElement {
        return this.readKind(content) === WideContentKindEnum.Table;
    }

    private _readRelease(event: Event, content: Element): WideContentReleaseEntity {
        const selection = content.ownerDocument.getSelection();
        return new WideContentReleaseEntity(
            this._readPointer(event),
            content,
            (event.target as Element).closest(SHARED_TAPPED_CONTROL_SELECTOR) !== null,
            selection !== null && !selection.isCollapsed,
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
