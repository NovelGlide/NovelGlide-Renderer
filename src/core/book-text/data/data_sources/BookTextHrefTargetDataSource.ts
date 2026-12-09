import type { View } from '@foliate/view.js';

import { FoliateSectionHrefDataSource } from '../../../foliate/data/data_sources/FoliateSectionHrefDataSource';

/**
 * Finds the element an href inside the book names, in its section's document
 * parsed apart from any view: the markup as the book wrote it, which a view
 * may have moved since (foliate moves a note it shows out of its ancestors).
 * Each section is parsed once per finder, and a finder lives for one
 * question about the book, so it holds at most one document per section.
 */
export class BookTextHrefTargetDataSource {
    private readonly _documents = new Map<number, Promise<Document | null>>();
    private readonly _sectionHrefResolver = new FoliateSectionHrefDataSource();

    constructor(private readonly _book: View['book']) {}

    /**
     * The element [href] names, an href resolved against the book as foliate
     * resolves a link it follows. Null when it names none: foliate cannot
     * decode it (gotcha #31), no file of the book has its name (a link out of
     * the book), the file is not in the reading order, the section has no
     * document, it has no fragment (the section's start), or the document
     * has no element the fragment names.
     */
    async findAsync(href: string): Promise<Element | null> {
        if (!this._sectionHrefResolver.isDecodable(href)) {
            return null;
        }
        const resolved = this._book.resolveHref(href);
        if (resolved === null) {
            return null;
        }
        const doc = await this._findOrParseDocumentAsync(resolved.index);
        const target = doc === null ? null : resolved.anchor(doc);
        return target === 0 ? null : target;
    }

    private _findOrParseDocumentAsync(index: number): Promise<Document | null> {
        let doc = this._documents.get(index);
        if (doc === undefined) {
            doc = this._parseAsync(index);
            this._documents.set(index, doc);
        }
        return doc;
    }

    private async _parseAsync(index: number): Promise<Document | null> {
        // foliate resolves a file the package lists outside the spine to
        // index -1, which names no section.
        const section = this._book.sections[index];
        if (section?.createDocument === undefined) {
            return null;
        }
        return section.createDocument();
    }
}
