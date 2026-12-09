import type { View } from '@foliate/view.js';

import type { FoliateLinkDetail } from '../../../../core/foliate/types/FoliateLinkDetail';
import { BookTextEpubMarkerKindEnum } from '../../../../core/book-text/domain/entities/BookTextEpubMarkerKindEnum';
import type { FootnoteHostRepository } from '../repositories/FootnoteHostRepository';
import type { FootnoteNoteListener } from '../repositories/FootnoteNoteListener';
import type { FootnoteNoteRepository } from '../repositories/FootnoteNoteRepository';
import type { BookTextDocumentRepository } from '../../../../core/book-text/domain/repositories/BookTextDocumentRepository';

/** What the container hands a `FootnoteService`. */
export interface FootnoteServiceDependencies {
    readonly footnoteHostRepository: FootnoteHostRepository;
    readonly footnoteNoteRepository: FootnoteNoteRepository;
    readonly bookTextDocumentRepository: BookTextDocumentRepository;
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
export class FootnoteService implements FootnoteNoteListener {
    private readonly _footnoteHostRepository: FootnoteHostRepository;

    private readonly _footnoteNoteRepository: FootnoteNoteRepository;
    private _view!: View;

    /**
     * Views that have already had the per-view `link` listener attached.
     * WeakSet so disposed slots' views are GC'd cleanly. Used to make
     * `attachToView` idempotent — a view that has already been attached
     * does not stack duplicate `link` listeners.
     */
    private _attachedViews: WeakSet<View> = new WeakSet();

    /**
     * Whether the note repository's `before-render` / `render`
     * listeners have been attached. They live on the `FootnoteHandler`
     * instance (not on any view), so they only need to attach once for
     * the lifetime of the service. Without this flag, attaching across
     * multiple views would stack duplicate handler listeners and each
     * footnote render would fire `_onRenderAsync` (and its bridge send) once
     * per stacked listener.
     */
    private _isHandlerAttached: boolean = false;

    private readonly _bookTextDocumentRepository: BookTextDocumentRepository;

    constructor({
        footnoteHostRepository,
        footnoteNoteRepository,
        bookTextDocumentRepository,
    }: FootnoteServiceDependencies) {
        this._footnoteHostRepository = footnoteHostRepository;
        this._bookTextDocumentRepository = bookTextDocumentRepository;
        this._footnoteNoteRepository = footnoteNoteRepository;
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
        this._footnoteNoteRepository.listenLinks(view, this._onLink.bind(this));
        if (!this._isHandlerAttached) {
            this._isHandlerAttached = true;
            this._footnoteNoteRepository.listenNotes(this);
        }
    }

    private _onLink(e: Event): void {
        const { detail } = e as CustomEvent<FoliateLinkDetail>;
        const { a, href } = detail;
        // A section parsed as HTML (iOS, gotcha #17) has `epub:type` only as
        // a plain attribute, and foliate decides whether the link opens the
        // sheet from the namespaced one; without it, a `noteref` that is not
        // a superscript would jump to a footnote the page does not show.
        this._bookTextDocumentRepository.copyPlainTypeIntoNamespace(a);
        console.log(`[Footnote] link: href=${detail.href}, `
            + `noteref=${this._bookTextDocumentRepository.hasMarker(a, BookTextEpubMarkerKindEnum.Noteref)}`);
        const result = this._footnoteNoteRepository.openNote(this._view.book, e);
        if (result) {
            console.log('[Footnote] handler intercepted (footnote detected)');
            // The sheet opens now and shows its loading state until the
            // content, or a failure, arrives for this href.
            this._footnoteHostRepository.sendFootnoteClick(href);
            result.catch((err: unknown) => {
                // Only the error's name: its message may quote the book.
                console.warn(`[Footnote] handler error: ${err instanceof Error ? err.name : typeof err}`);
                this._footnoteHostRepository.sendFootnoteContentFailed(href);
            });
        } else {
            console.log('[Footnote] not a footnote, falling through');
        }
    }

    async onNoteReadAsync(href: string, text: string): Promise<void> {
        try {
            console.log(`[Footnote] render: href=${href}, textLength=${text.length}`);
            if (!text) {
                // An empty note is the book's content, not a fault: it stays
                // on the device (only `console.error` is reported).
                console.warn('[Footnote] render: empty text, not sending');
                this._footnoteHostRepository.sendFootnoteContentFailed(href);
                return;
            }
            const isTargetOnPage = await this._isTargetOnPageAsync(this._view.book, href);
            this._footnoteHostRepository.sendFootnoteContent(href, text, isTargetOnPage);
        } catch (err: unknown) {
            this.onNoteReadFailed(href, err);
        }
    }

    onNoteReadFailed(href: string, error: unknown): void {
        // foliate dispatches `render` without awaiting its listener, so a
        // throw would vanish and leave the open sheet loading for good.
        // Only the error's name: its message may quote the book.
        console.error(`[Footnote] render failed: ${error instanceof Error ? error.name : typeof error}`);
        this._footnoteHostRepository.sendFootnoteContentFailed(href);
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
        return !(await this._bookTextDocumentRepository.isInFootnoteBodyAsync(book, href));
    }
}
