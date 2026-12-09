import type { FoliateBook, FoliateTocItem } from '../../types/FoliateBook';

/**
 * Finds where the chapters of a fixed-layout book start. A reflowed chapter
 * has pages of its own, laid out from its text; a fixed-layout book is a run
 * of pages, so its chapters are the runs its table of contents marks, the
 * same ones foliate's TOC progress names for a section (a section no entry
 * points at belongs to the entry before it).
 */
export class FoliateFixedLayoutChapterDataSource {
    /**
     * The index of the first section of each chapter [book]'s table of
     * contents names, ascending and with no repeat. An entry that links
     * nowhere or to a file the spine lacks names none; a book with no table
     * of contents has no chapter start, which makes the whole book one chapter.
     */
    async findChapterStartsAsync(book: FoliateBook): Promise<number[]> {
        if (!book.toc) {
            return [];
        }
        const sectionIds = book.sections.map((section) => section.id);
        const items = this._flatten(book.toc);
        const indexes = await Promise.all(
            items.map((item) => this._findSectionIndexAsync(book, sectionIds, item)),
        );
        const starts = new Set(indexes.filter((index) => index >= 0));
        return Array.from(starts).sort((a, b) => a - b);
    }

    /** The index of the section [item] points at; -1 when it points at none the spine holds. */
    private async _findSectionIndexAsync(
        book: FoliateBook,
        sectionIds: string[],
        item: FoliateTocItem,
    ): Promise<number> {
        // An entry that links nowhere carries a null href.
        if (typeof item.href !== 'string') {
            return -1;
        }
        const target = await book.splitTOCHref?.(item.href);
        return target ? sectionIds.indexOf(target[0]) : -1;
    }

    /** [items] and every entry below them, in reading order. */
    private _flatten(items: FoliateTocItem[]): FoliateTocItem[] {
        return items.flatMap((item) => [item, ...this._flatten(item.subitems ?? [])]);
    }
}
