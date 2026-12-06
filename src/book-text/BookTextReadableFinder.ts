import type { View } from '@foliate/view.js';

import { BookTextNoteLinkFinder } from './runners/BookTextNoteLinkFinder';
import { BookTextShownTextJudge } from './runners/BookTextShownTextJudge';
import type { BookTextBlockEntity } from './entities/BookTextBlockEntity';

/**
 * The one owner of which text nodes of a laid-out section document are read,
 * and of the blocks cut from them. A document is judged once per settled
 * layout: the judgement lives until {@link forgetJudgements} or until the
 * document is let go.
 */
export class BookTextReadableFinder {
    private _judgements = new WeakMap<Document, BookTextShownTextJudge>();

    /** Kept across judgements: where a link leads does not change with the layout. */
    private readonly _noteLinkFinder = new BookTextNoteLinkFinder();

    /**
     * The blocks of [doc]'s read text, in document order. [doc] is the
     * laid-out document of section [sectionIndex] of [book], where its links
     * lead.
     */
    listBlocksAsync(
        doc: Document,
        book: View['book'],
        sectionIndex: number,
    ): Promise<readonly BookTextBlockEntity[]> {
        return this._findOrCreateJudgement(doc, book, sectionIndex).listBlocksAsync();
    }

    /**
     * Drops the judgement of every document, so each is judged again in the
     * layout that settled. A `listBlocksAsync` already started still answers
     * from the judgement it started with.
     */
    forgetJudgements(): void {
        // A WeakMap has no `clear()` and cannot list its keys.
        this._judgements = new WeakMap<Document, BookTextShownTextJudge>();
    }

    private _findOrCreateJudgement(
        doc: Document,
        book: View['book'],
        sectionIndex: number,
    ): BookTextShownTextJudge {
        let judgement = this._judgements.get(doc);
        if (judgement === undefined) {
            judgement = new BookTextShownTextJudge(doc, this._noteLinkFinder, book, sectionIndex);
            this._judgements.set(doc, judgement);
        }
        return judgement;
    }
}
