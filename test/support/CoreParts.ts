import { FootnoteHandler } from '@foliate/footnotes.js';

import { BookTextBlockDataSource } from '@src/core/book-text/data/data_sources/BookTextBlockDataSource';
import { BookTextEpubMarkerDataSource } from '@src/core/book-text/data/data_sources/BookTextEpubMarkerDataSource';
import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { FoliateFixedLayoutDataSource } from '@src/core/foliate/data/data_sources/FoliateFixedLayoutDataSource';
import { FoliateFootnoteDataSource } from '@src/core/foliate/data/data_sources/FoliateFootnoteDataSource';
import { FoliateSectionHrefDataSource } from '@src/core/foliate/data/data_sources/FoliateSectionHrefDataSource';

/**
 * The `core/` parts a feature's test needs, each built with the parts the
 * container hands it, so a test outside `core/` never lists a core class's
 * constructor parameters.
 */

/** A `BookTextBlockDataSource` built as the container builds it. */
export function buildBookTextBlockDataSource(): BookTextBlockDataSource {
    return new BookTextBlockDataSource(new BookTextEpubMarkerDataSource());
}

/** A `BookTextDocumentRepositoryImpl` built as the container builds it. */
export function buildBookTextDocumentRepository(): BookTextDocumentRepositoryImpl {
    return new BookTextDocumentRepositoryImpl(
        buildBookTextBlockDataSource(),
        new BookTextEpubMarkerDataSource(),
        buildFoliateSectionHrefDataSource(),
    );
}

/** A `FoliateFixedLayoutDataSource` built as the container builds it. */
export function buildFoliateFixedLayoutDataSource(): FoliateFixedLayoutDataSource {
    return new FoliateFixedLayoutDataSource(buildFoliateSectionHrefDataSource());
}

/** A `FoliateFootnoteDataSource` built as the container builds it. */
export function buildFoliateFootnoteDataSource(): FoliateFootnoteDataSource {
    return new FoliateFootnoteDataSource(new FootnoteHandler());
}

/** A `FoliateSectionHrefDataSource` built as the container builds it. */
export function buildFoliateSectionHrefDataSource(): FoliateSectionHrefDataSource {
    return new FoliateSectionHrefDataSource();
}
