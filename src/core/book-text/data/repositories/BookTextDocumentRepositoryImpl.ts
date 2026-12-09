import type { View } from '@foliate/view.js';

import { BookTextBlockDataSource } from '../data_sources/BookTextBlockDataSource';
import { BookTextEpubMarkerDataSource } from '../data_sources/BookTextEpubMarkerDataSource';
import { BookTextHrefTargetDataSource } from '../data_sources/BookTextHrefTargetDataSource';
import { BookTextNoteLinkDataSource } from '../data_sources/BookTextNoteLinkDataSource';
import { BookTextShownTextDataSource } from '../data_sources/BookTextShownTextDataSource';
import type { BookTextBlockEntity } from '../../domain/entities/BookTextBlockEntity';
import type { BookTextEpubMarkerKindEnum } from '../../domain/entities/BookTextEpubMarkerKindEnum';
import type { BookTextDocumentRepository } from '../../domain/repositories/BookTextDocumentRepository';

/**
 * The one owner of which text nodes of a laid-out section document are read,
 * and of the blocks cut from them. A document is judged once per settled
 * layout: the judgement lives until {@link forgetJudgements} or until the
 * document is let go.
 */
export class BookTextDocumentRepositoryImpl implements BookTextDocumentRepository {
    private _judgements = new WeakMap<Document, BookTextShownTextDataSource>();

    /** Kept across judgements: where a link leads does not change with the layout. */
    private readonly _noteLinkFinder = new BookTextNoteLinkDataSource();

    private readonly _blockDataSource = new BookTextBlockDataSource();

    private readonly _epubMarkerDataSource = new BookTextEpubMarkerDataSource();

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
        this._judgements = new WeakMap<Document, BookTextShownTextDataSource>();
    }

    isVisibleOnPage(node: Text): boolean {
        return this._blockDataSource.isVisibleOnPage(node);
    }

    findContainer(node: Node): Element {
        return this._blockDataSource.findContainer(node);
    }

    hasMarker(element: Element, kind: BookTextEpubMarkerKindEnum): boolean {
        return this._epubMarkerDataSource.has(element, kind);
    }

    copyPlainTypeIntoNamespace(element: Element): void {
        this._epubMarkerDataSource.copyPlainTypeIntoNamespace(element);
    }

    async isInFootnoteBodyAsync(book: View['book'], href: string): Promise<boolean> {
        const target = await new BookTextHrefTargetDataSource(book).findAsync(href);
        for (let element = target; element !== null; element = element.parentElement) {
            if (this._epubMarkerDataSource.isFootnoteBody(element)) {
                return true;
            }
        }
        return false;
    }

    private _findOrCreateJudgement(
        doc: Document,
        book: View['book'],
        sectionIndex: number,
    ): BookTextShownTextDataSource {
        let judgement = this._judgements.get(doc);
        if (judgement === undefined) {
            judgement = new BookTextShownTextDataSource(
                doc,
                this._noteLinkFinder,
                book,
                sectionIndex,
            );
            this._judgements.set(doc, judgement);
        }
        return judgement;
    }
}
