import type { FootnoteHandler } from '@foliate/footnotes.js';
import type { View } from '@foliate/view.js';

import type { BookTextBlockDataSource } from '../../../../core/book-text/data/data_sources/BookTextBlockDataSource';
import type { FoliateFixedLayoutDataSource } from '../../../../core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import type { FoliateSectionHrefDataSource } from '../../../../core/foliate/data/data_sources/FoliateSectionHrefDataSource';
import type { FoliateBook } from '../../../../core/foliate/types/FoliateBook';
import type { FoliateFootnoteBeforeRenderDetail } from '../../../../core/foliate/types/FoliateFootnoteBeforeRenderDetail';
import type { FoliateFootnoteRenderDetail } from '../../../../core/foliate/types/FoliateFootnoteRenderDetail';
import type { FoliateLinkDetail } from '../../../../core/foliate/types/FoliateLinkDetail';
import type { FoliateLoadedContent } from '../../../../core/foliate/types/FoliateLoadedContent';
import { ReadingAidFuriganaRunEntity } from '../../../reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import { FootnoteTextLineEntity } from '../../domain/entities/FootnoteTextLineEntity';
import type { FootnoteNoteListener } from '../../domain/repositories/FootnoteNoteListener';
import type { FootnoteNoteRepository } from '../../domain/repositories/FootnoteNoteRepository';

/** Computed `white-space` values under which a page shows the text as written. */
const PRESERVED_WHITE_SPACE: ReadonlySet<string> = new Set(['pre', 'pre-wrap']);

/** foliate's one `FootnoteHandler`, for the page. */
export class FootnoteNoteRepositoryImpl implements FootnoteNoteRepository {
    constructor(
        private readonly _footnoteHandler: FootnoteHandler,
        private readonly _foliateFixedLayoutDataSource: FoliateFixedLayoutDataSource,
        private readonly _foliateSectionHrefDataSource: FoliateSectionHrefDataSource,
        private readonly _bookTextBlockDataSource: BookTextBlockDataSource,
    ) {}

    listenLinks(view: View, onLink: (event: Event) => void): void {
        view.addEventListener('link', onLink);
    }

    listenNotes(listener: FootnoteNoteListener): void {
        this._footnoteHandler.addEventListener('before-render', (event: Event) => this._appendTemporaryView(event));
        this._footnoteHandler.addEventListener('render', (event: Event) => this._readRenderedNote(event, listener));
    }

    openNote(book: FoliateBook, linkEvent: Event): Promise<void> | null {
        // foliate places a file outside the spine at index -1 and opens a
        // hidden view on it, which never loads. Given an error for the
        // file's place instead, it fails at once and opens none.
        const { href } = (linkEvent as CustomEvent<FoliateLinkDetail>).detail;
        const askedBook = this._isOutsideSpine(book, href)
            ? { resolveHref: () => Promise.reject(new Error('The note is not in the spine')) }
            : this._foliateFixedLayoutDataSource.showAlone(book);
        return this._footnoteHandler.handle(askedBook, linkEvent) ?? null;
    }

    /** Whether [href] names a file of [book] that its spine leaves out. */
    private _isOutsideSpine(book: FoliateBook, href: string): boolean {
        return this._foliateSectionHrefDataSource.isDecodable(href)
            && book.resolveHref(href)?.index === -1;
    }

    // The handler creates a temporary <foliate-view> that must be in
    // the DOM for its iframe lifecycle to work on Android WebView.
    private _appendTemporaryView(e: Event): void {
        const tempView = (e as CustomEvent<FoliateFootnoteBeforeRenderDetail>).detail.view;
        tempView.style.display = 'none';
        document.body.appendChild(tempView);
        console.log('[Footnote] before-render: appended temp view to DOM');
    }

    private _readRenderedNote(e: Event, listener: FootnoteNoteListener): void {
        // foliate's `render` carries the href of the note it rendered.
        const { href, view } = (e as CustomEvent<FoliateFootnoteRenderDetail>).detail;
        let runs: readonly ReadingAidFuriganaRunEntity[];
        try {
            runs = this._readNote(view, href);
        } catch (err: unknown) {
            listener.onNoteReadFailed(href, err);
            this._removeLater(view);
            return;
        }
        listener.onNoteReadAsync(href, runs)
            .finally(() => this._removeLater(view))
            .catch((error: unknown) => {
                console.warn('Handling a read note failed', error);
            });
    }

    /**
     * The text of the note [href] names in [view]. footnotes.js extracts the
     * target element's contents into doc.body via range.extractContents(), so
     * the event's target is now empty: read from the paginator's iframe
     * document via getContents(), BEFORE the view leaves the DOM (removal
     * detaches the iframe and nulls its document). A missing piece throws a
     * TypeError. The note's section is the one it sits in: a fixed-layout
     * spread holds a second page beside it, which may come first.
     */
    private _readNote(view: View, href: string): readonly ReadingAidFuriganaRunEntity[] {
        const sectionIndex = view.resolveNavigation(href)?.index;
        const contents = view.renderer.getContents();
        const content = contents.find((each) => each.index === sectionIndex) ?? contents[0];
        const { doc } = content as FoliateLoadedContent;
        return this._readTextRuns(doc.body);
    }

    /**
     * Takes [view] away after the current event dispatch finishes, avoiding
     * getComputedStyle / defaultView errors in the paginator.
     */
    private _removeLater(view: View): void {
        setTimeout(() => view.remove(), 0);
    }

    /**
     * [body]'s text as a page lays it out: each block, cut by tag as
     * `BookTextBlockDataSource` cuts the read text, and each `<br>` start a line;
     * a run of whitespace reads as one space, with none at a line's ends,
     * except under {@link PRESERVED_WHITE_SPACE}, shown as written; blank
     * lines are dropped. Not `innerText`: the note's view is hidden, so its
     * document is never laid out. Every text node is kept, footnote bodies
     * included, which `BookTextBlockDataSource.collect` leaves out of the read text.
     *
     * The book's own ruby stays over its text: each `rt` goes with the text
     * before it in its `ruby`, as the page draws it, and the `rp` brackets,
     * meant for a reader that draws no ruby, are dropped.
     */
    private _readTextRuns(body: HTMLElement): readonly ReadingAidFuriganaRunEntity[] {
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
            const isReading = this._bookTextBlockDataSource.isUnderRubyReading(node);
            if (node.nodeType === Node.TEXT_NODE && isReading) {
                // A reading is no text of the line, so it opens none.
                if (node.parentElement!.closest('rp') === null) {
                    line?.appendReading((node as Text).data);
                }
            } else if (node.nodeType === Node.TEXT_NODE) {
                const text = node as Text;
                const container = this._bookTextBlockDataSource.findContainer(text);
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
            } else if (isReading) {
                line?.endRun();
            } else if ((node as Element).localName === 'ruby') {
                line?.startRuby();
            } else if ((node as Element).localName === 'br') {
                line = null;
            }
        }
        return lines
            .map((each) => each.runs)
            .filter((runs) => runs.some((run) => run.text.trim() !== ''))
            .flatMap((runs, index) => (index === 0
                ? runs
                : [new ReadingAidFuriganaRunEntity('\n', null), ...runs]));
    }
}
