import type { View } from '@foliate/view.js';

import type { BookTextNoteLinkDataSource } from './BookTextNoteLinkDataSource';
import { BookTextBlockDataSource } from './BookTextBlockDataSource';
import { SharedSignalEntity } from '../../../shared/domain/entities/SharedSignalEntity';
import type { BookTextBlockEntity } from '../../domain/entities/BookTextBlockEntity';

/**
 * How long one slice of measuring holds the thread before it yields: a long
 * chapter is measured without stalling a page turn or a tap.
 */
const MEASURE_SLICE_MS = 5;

/**
 * Which text nodes of one laid-out section document are read: shown, by
 * {@link BookTextBlockDataSource.isShown}, and not skipped, and the blocks cut from
 * them. Each node is measured once; the walk passes skipped markup by, and
 * its position is how far the judgement has got.
 */
export class BookTextShownTextDataSource {
    private readonly _blockReader = new BookTextBlockDataSource();
    private readonly _shown = new Set<Text>();

    private readonly _unmeasured: TreeWalker;

    /** The blocks, cut once they are first asked for: cutting walks the whole document. */
    private readonly _blocks: Promise<readonly BookTextBlockEntity[]>;

    /** Resolved to start cutting {@link _blocks}. */
    private readonly _blocksAsked = new SharedSignalEntity();

    /**
     * [doc] is the laid-out document of section [_sectionIndex] of [_book];
     * [_noteLinkFinder] finds which of its links lead to a note.
     */
    constructor(
        doc: Document,
        private readonly _noteLinkFinder: BookTextNoteLinkDataSource,
        private readonly _book: View['book'],
        private readonly _sectionIndex: number,
    ) {
        this._unmeasured = doc.createTreeWalker(
            doc.body ?? doc.documentElement,
            NodeFilter.SHOW_TEXT,
            (node) => (this._blockReader.isSkipped(node)
                ? NodeFilter.FILTER_SKIP
                : NodeFilter.FILTER_ACCEPT),
        );
        this._blocks = this._cutBlocksWhenAskedAsync(doc);
    }

    /** Cuts the blocks once somebody asks for them. */
    private async _cutBlocksWhenAskedAsync(doc: Document): Promise<readonly BookTextBlockEntity[]> {
        await this._blocksAsked.promise;
        return this._cutBlocksAsync(doc);
    }

    /** The blocks of the document's read text, in document order. */
    listBlocksAsync(): Promise<readonly BookTextBlockEntity[]> {
        this._blocksAsked.resolve();
        return this._blocks;
    }

    /**
     * Measures every node left in slices, yielding to other tasks between
     * them. A hidden page's timers are throttled, so slicing there would
     * stretch the measuring out, and the screen may lock between two slices:
     * a slice that starts while the top-level page is hidden measures the
     * rest at once.
     */
    async measureInSlicesAsync(): Promise<void> {
        const isLeft = this._measureUntil(document.hidden
            ? Number.POSITIVE_INFINITY
            : performance.now() + MEASURE_SLICE_MS);
        if (!isLeft) {
            return;
        }
        await new Promise<void>((resolve) => { setTimeout(resolve, 0); });
        await this.measureInSlicesAsync();
    }

    private async _cutBlocksAsync(doc: Document): Promise<readonly BookTextBlockEntity[]> {
        const noteLinks = await this._noteLinkFinder.findAsync(doc, this._book, this._sectionIndex);
        // Loading a font lays the section out again (foliate re-expands on
        // `fonts.ready`), so boxes measured before it may not last.
        await doc.fonts.ready;
        await this.measureInSlicesAsync();
        return this._blockReader.collect(doc, this._shown, noteLinks);
    }

    /**
     * Measures the nodes left until [deadline], a `performance.now()` time.
     * False once every node is measured.
     */
    private _measureUntil(deadline: number): boolean {
        for (let node = this._unmeasured.nextNode(); node !== null;
            node = this._unmeasured.nextNode()) {
            // SHOW_TEXT hands the walker text nodes only.
            const text = node as Text;
            if (this._blockReader.isShown(text)) {
                this._shown.add(text);
            }
            if (performance.now() >= deadline) {
                return true;
            }
        }
        return false;
    }
}
