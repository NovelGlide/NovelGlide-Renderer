import { FootnoteHandler } from '@foliate/footnotes.js';
import { View } from '@foliate/view.js';

import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import { FoliateFixedLayoutShapeDataSource } from '../../../../core/foliate/data/data_sources/FoliateFixedLayoutShapeDataSource';
import type { FoliateFootnoteBeforeRenderDetail } from '../../../../core/foliate/types/FoliateFootnoteBeforeRenderDetail';
import type { FoliateFootnoteRenderDetail } from '../../../../core/foliate/types/FoliateFootnoteRenderDetail';
import type { FoliateLinkDetail } from '../../../../core/foliate/types/FoliateLinkDetail';
import type { FoliateLoadedContent } from '../../../../core/foliate/types/FoliateLoadedContent';
import { BookTextHrefTargetFinder } from '../../../../core/book-text/domain/services/BookTextHrefTargetFinder';
import { BookTextEpubMarkerReader } from '../../../../core/book-text/domain/services/BookTextEpubMarkerReader';
import { BookTextEpubMarkerKindEnum } from '../../../../core/book-text/domain/entities/BookTextEpubMarkerKindEnum';
import { FootnoteTextLineEntity } from '../entities/FootnoteTextLineEntity';
import { BookTextBlockReader } from '../../../../core/book-text/domain/services/BookTextBlockReader';
import { FootnoteClickDto } from '../../data/data_transfer_objects/FootnoteClickDto';
import { FootnoteContentDto } from '../../data/data_transfer_objects/FootnoteContentDto';
import { FootnoteContentFailedDto } from '../../data/data_transfer_objects/FootnoteContentFailedDto';

/** Computed `white-space` values under which a page shows the text as written. */
const PRESERVED_WHITE_SPACE: ReadonlySet<string> = new Set(['pre', 'pre-wrap']);

/** What the container hands a `FootnoteService`. */
export interface FootnoteServiceDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
}

/**
 * Intercepts footnote links in EPUB content and sends their text
 * to Flutter for display in a bottom sheet popover.
 *
 * Uses foliate-js [FootnoteHandler] which detects footnote references
 * via `epub:type` / ARIA role attributes, loads the target section in
 * a temporary `<foliate-view>`, and extracts the content.
 *
 * Non-footnote links are left unhandled and fall through to the
 * default `goTo` navigation in view.js.
 */
export class FootnoteService {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    private _handler: FootnoteHandler = new FootnoteHandler();
    private _view!: View;
    private readonly _epubMarkerReader = new BookTextEpubMarkerReader();
    private readonly _blockReader = new BookTextBlockReader();
    private readonly _fixedLayoutShaper = new FoliateFixedLayoutShapeDataSource();

    /**
     * Views that have already had the per-view `link` listener attached.
     * WeakSet so disposed slots' views are GC'd cleanly. Used to make
     * `attachToView` idempotent — a view that has already been attached
     * does not stack duplicate `link` listeners.
     */
    private _attachedViews: WeakSet<View> = new WeakSet();

    /**
     * Whether the singleton `_handler`'s `before-render` / `render`
     * listeners have been attached. They live on the `FootnoteHandler`
     * instance (not on any view), so they only need to attach once for
     * the lifetime of the service. Without this flag, attaching across
     * multiple views would stack duplicate handler listeners and each
     * footnote render would fire `_onRenderAsync` (and its bridge send) once
     * per stacked listener.
     */
    private _isHandlerAttached: boolean = false;

    constructor({ flutterChannelDataSource }: FootnoteServiceDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
    }

    /**
     * Active-only: `ReaderActiveSectionLoadedService.onActiveSectionLoaded` calls
     * this for the active view (after the active-view filter), so prev / next preload slots do
     * not get the `link` listener and their off-screen link clicks
     * (which never fire anyway) do not stack handlers.
     *
     * `_view` is always updated to the current active view so `_onLink`
     * resolves footnote targets against the active view's `book`.
     */
    attachToView(view: View): void {
        this._view = view;
        if (this._attachedViews.has(view)) return;
        this._attachedViews.add(view);
        console.log('[Footnote] attachToView');
        view.addEventListener('link', this._onLink.bind(this));
        if (!this._isHandlerAttached) {
            this._isHandlerAttached = true;
            this._handler.addEventListener('before-render', this._onBeforeRender.bind(this));
            this._handler.addEventListener('render', this._onRenderAsync.bind(this));
        }
    }

    private _onLink(e: Event): void {
        const { detail } = e as CustomEvent<FoliateLinkDetail>;
        const { a, href } = detail;
        // A section parsed as HTML (iOS, gotcha #17) has `epub:type` only as
        // a plain attribute, and foliate decides whether the link opens the
        // sheet from the namespaced one; without it, a `noteref` that is not
        // a superscript would jump to a footnote the page does not show.
        this._epubMarkerReader.copyPlainTypeIntoNamespace(a);
        console.log(`[Footnote] link: href=${detail.href}, `
            + `a=${a.tagName}, `
            + `noteref=${this._epubMarkerReader.has(a, BookTextEpubMarkerKindEnum.Noteref)}`);
        // The note's temporary view shows its section alone, so a fixed-layout
        // book is handed over opened a page at a time (gotcha #43).
        const result = this._handler.handle(this._fixedLayoutShaper.showAlone(this._view.book), e);
        if (result) {
            console.log('[Footnote] handler intercepted (footnote detected)');
            // The sheet opens now and shows its loading state until the
            // content, or a failure, arrives for this href.
            this._flutterChannelDataSource.send('footnoteClick', new FootnoteClickDto(href));
            result.catch((err: unknown) => {
                // Only the error's name: its message may quote the book.
                console.warn(`[Footnote] handler error: ${err instanceof Error ? err.name : typeof err}`);
                this._flutterChannelDataSource.send('footnoteContentFailed', new FootnoteContentFailedDto(href));
            });
        } else {
            console.log('[Footnote] not a footnote, falling through');
        }
    }

    // The handler creates a temporary <foliate-view> that must be in
    // the DOM for its iframe lifecycle to work on Android WebView.
    private _onBeforeRender(e: Event): void {
        const tempView = (e as CustomEvent<FoliateFootnoteBeforeRenderDetail>).detail.view;
        tempView.style.display = 'none';
        document.body.appendChild(tempView);
        console.log('[Footnote] before-render: appended temp view to DOM');
    }

    private async _onRenderAsync(e: Event): Promise<void> {
        // footnotes.js extracts the target element's contents into
        // doc.body via range.extractContents(), so detail.target is
        // now empty.  Read from the paginator's iframe document via
        // getContents(), and do it BEFORE removing the view from the
        // DOM (removal detaches the iframe and nulls its document).
        // foliate's `render` carries the href of the note it rendered.
        const { href, view } = (e as CustomEvent<FoliateFootnoteRenderDetail>).detail;
        try {
            // A missing piece throws a TypeError, which the catch below
            // reports like any other failure to read the note. The note's
            // section is the one it sits in: a fixed-layout spread holds a
            // second page beside it, which may come first.
            const sectionIndex = view.resolveNavigation(href)?.index;
            const contents = view.renderer.getContents();
            const content = contents.find((each) => each.index === sectionIndex) ?? contents[0];
            const { doc } = content as FoliateLoadedContent;
            const text = this._readLaidOutText(doc.body);
            console.log(`[Footnote] render: href=${href}, textLength=${text.length}`);
            if (!text) {
                // An empty note is the book's content, not a fault: it stays
                // on the device (only `console.error` is reported).
                console.warn('[Footnote] render: empty text, not sending');
                this._flutterChannelDataSource.send('footnoteContentFailed', new FootnoteContentFailedDto(href));
                return;
            }
            const isTargetOnPage = await this._isTargetOnPageAsync(this._view.book, href);
            this._flutterChannelDataSource.send('footnoteContent', new FootnoteContentDto(href, text, isTargetOnPage));
        } catch (err: unknown) {
            // foliate dispatches `render` without awaiting this listener, so a
            // throw would vanish and leave the open sheet loading for good.
            // Only the error's name: its message may quote the book.
            console.error(`[Footnote] render failed: ${err instanceof Error ? err.name : typeof err}`);
            this._flutterChannelDataSource.send('footnoteContentFailed', new FootnoteContentFailedDto(href));
        } finally {
            // Detach after the current event dispatch finishes, avoiding
            // getComputedStyle / defaultView errors in the paginator.
            setTimeout(() => view.remove(), 0);
        }
    }

    /**
     * [body]'s text as a page lays it out: each block, cut by tag as
     * `BookTextBlockReader` cuts the read text, and each `<br>` start a line;
     * a run of whitespace reads as one space, with none at a line's ends,
     * except under {@link PRESERVED_WHITE_SPACE}, shown as written; blank
     * lines are dropped. Not `innerText`: the note's view is hidden, so its
     * document is never laid out. Every text node is kept, footnote bodies
     * included, which `BookTextBlockReader.collect` leaves out of the read text.
     */
    private _readLaidOutText(body: HTMLElement): string {
        const lines: FootnoteTextLineEntity[] = [];
        // The open line; null before the first text, after a `<br>` and at a
        // new block, so the next text opens a line.
        let line: FootnoteTextLineEntity | null = null;
        let block: Element | null = null;
        const walker = body.ownerDocument.createTreeWalker(
            body,
            NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
        );
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
            if (node.nodeType === Node.TEXT_NODE) {
                const text = node as Text;
                const container = this._blockReader.findContainer(text);
                if (container !== block) {
                    line = null;
                    block = container;
                }
                if (line === null) {
                    line = new FootnoteTextLineEntity();
                    lines.push(line);
                }
                // A text node's parent is an element: the walk starts at [body].
                if (PRESERVED_WHITE_SPACE.has(getComputedStyle(text.parentElement!).whiteSpace)) {
                    line.appendPreserved(text.data);
                } else {
                    line.appendCollapsible(text.data);
                }
            } else if ((node as Element).localName === 'br') {
                line = null;
            }
        }
        return lines.map((each) => each.text).filter((each) => each.trim() !== '').join('\n');
    }

    /**
     * Whether the note [href] names is still shown on the page: false when the
     * target, or an element around it, holds a footnote's content, which the
     * content stylesheet hides (a fixed-layout book is not given it). The
     * target is found apart from any view, as foliate has moved it out of its
     * ancestors in the view it renders the note in by the time it fires
     * `render`.
     */
    private async _isTargetOnPageAsync(book: View['book'], href: string): Promise<boolean> {
        // No stylesheet reaches a fixed-layout page (gotcha #43), so the book
        // shows every note where it drew it.
        if (this._view.isFixedLayout) {
            return true;
        }
        // No element named, as an href with no fragment (the section's start),
        // leaves the reader somewhere the page shows.
        const target = await new BookTextHrefTargetFinder(book).findAsync(href);
        for (let element = target; element !== null; element = element.parentElement) {
            if (this._epubMarkerReader.isFootnoteBody(element)) {
                return false;
            }
        }
        return true;
    }
}
