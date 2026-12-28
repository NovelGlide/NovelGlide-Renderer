import type { View } from '@foliate/view.js';

import type { FoliateBook } from '../../../../core/foliate/types/FoliateBook';
import type { FoliateLinkDetail } from '../../../../core/foliate/types/FoliateLinkDetail';
import { BookTextEpubMarkerKindEnum } from '../../../../core/book-text/domain/entities/BookTextEpubMarkerKindEnum';
import type { ReadingAidFuriganaRunEntity } from '../../../reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import type { FootnoteHostRepository } from '../repositories/FootnoteHostRepository';
import type { FootnoteNoteListener } from '../repositories/FootnoteNoteListener';
import type { FootnoteNoteRepository } from '../repositories/FootnoteNoteRepository';
import type { BookTextDocumentRepository } from '../../../../core/book-text/domain/repositories/BookTextDocumentRepository';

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
     * footnote render would fire `onNoteReadAsync` (and its bridge send) once
     * per stacked listener.
     */
    private _isHandlerAttached: boolean = false;

    constructor(
        private readonly _footnoteHostRepository: FootnoteHostRepository,
        private readonly _footnoteNoteRepository: FootnoteNoteRepository,
        private readonly _bookTextDocumentRepository: BookTextDocumentRepository,
    ) {}

    /**
     * Active-only: `ReaderActiveSectionLoadedService.onActiveSectionLoaded` calls
     * this for the active view (after the active-view filter), so prev / next preload slots do
     * not get the `link` listener and their off-screen link clicks
     * (which never fire anyway) do not stack handlers.
     *
     * `_view` is always updated to the current active view so `_openLinkedNote`
     * resolves footnote targets against the active view's `book`.
     */
    attachToView(view: View): void {
        this._view = view;
        if (this._attachedViews.has(view)) return;
        this._attachedViews.add(view);
        console.log('[Footnote] attachToView');
        this._footnoteNoteRepository.listenLinks(view, this._openLinkedNote.bind(this));
        if (!this._isHandlerAttached) {
            this._isHandlerAttached = true;
            this._footnoteNoteRepository.listenNotes(this);
        }
    }

    private _openLinkedNote(e: Event): void {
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

    async onNoteReadAsync(
        href: string,
        runs: readonly ReadingAidFuriganaRunEntity[],
    ): Promise<void> {
        try {
            const textLength = runs.reduce((length, run) => length + run.text.length, 0);
            console.log(`[Footnote] render: href=${href}, textLength=${textLength}`);
            if (runs.length === 0) {
                // An empty note is the book's content, not a fault: it stays
                // on the device (only `console.error` is reported).
                console.warn('[Footnote] render: empty text, not sending');
                this._footnoteHostRepository.sendFootnoteContentFailed(href);
                return;
            }
            const isTargetOnPage = await this._isTargetOnPageAsync(this._view.book, href);
            this._footnoteHostRepository.sendFootnoteContent(href, runs, isTargetOnPage);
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
     * content stylesheet hides (a page laid out as one is not given it). The
     * target is found apart from any view, as foliate has moved it out of its
     * ancestors in the view it renders the note in by the time it fires
     * `render`.
     */
    private async _isTargetOnPageAsync(book: FoliateBook, href: string): Promise<boolean> {
        // No stylesheet reaches a page laid out as one (gotcha #43), so the
        // book shows every note there where it drew it. Our foliate fork gives
        // every section its layout, a book may mix the two.
        // foliate resolves a file outside the reading order to index -1.
        const resolved = book.resolveHref(href);
        if (resolved != null && book.sections[resolved.index]?.layout === 'pre-paginated') {
            return true;
        }
        // No element named, as an href with no fragment (the section's start),
        // leaves the reader somewhere the page shows.
        return !(await this._bookTextDocumentRepository.isInFootnoteBodyAsync(book, href));
    }
}
