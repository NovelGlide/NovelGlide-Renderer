import { TextMarkBackingDataSource } from '@src/features/text-mark/data/data_sources/TextMarkBackingDataSource';
import { TextMarkNegativeDrawDataSource } from '@src/features/text-mark/data/data_sources/TextMarkNegativeDrawDataSource';
import { TextMarkOutlineDrawDataSource } from '@src/features/text-mark/data/data_sources/TextMarkOutlineDrawDataSource';
import { TextMarkColorDataSource } from '@src/features/text-mark/data/data_sources/TextMarkColorDataSource';
import { TextMarkTextBoxDataSource } from '@src/features/text-mark/data/data_sources/TextMarkTextBoxDataSource';
import { TextMarkColorRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkColorRepositoryImpl';
import { TextMarkDrawingRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkDrawingRepositoryImpl';
import { BookTextBackdropDataSource } from '@src/core/book-text/data/data_sources/BookTextBackdropDataSource';
import { buildBookTextBlockDataSource } from './CoreParts';

/** A `TextMarkNegativeDrawDataSource` built as the container builds it. */
export function buildTextMarkNegativeDrawDataSource(): TextMarkNegativeDrawDataSource {
    const bookTextBlockDataSource = buildBookTextBlockDataSource();
    return new TextMarkNegativeDrawDataSource(
        bookTextBlockDataSource,
        new TextMarkTextBoxDataSource(bookTextBlockDataSource),
    );
}

/** A `TextMarkDrawingRepositoryImpl` built as the container builds it. */
export function buildTextMarkDrawingRepository(
    textMarkColorDataSource: TextMarkColorDataSource = buildTextMarkColorDataSource(),
): TextMarkDrawingRepositoryImpl {
    const bookTextBlockDataSource = buildBookTextBlockDataSource();
    const textMarkTextBoxDataSource = new TextMarkTextBoxDataSource(bookTextBlockDataSource);
    return new TextMarkDrawingRepositoryImpl(
        new TextMarkNegativeDrawDataSource(bookTextBlockDataSource, textMarkTextBoxDataSource),
        new TextMarkBackingDataSource(bookTextBlockDataSource),
        new TextMarkOutlineDrawDataSource(textMarkTextBoxDataSource),
        textMarkColorDataSource,
    );
}

/** A `TextMarkColorDataSource` built as the container builds it. */
export function buildTextMarkColorDataSource(
    bookTextBackdropDataSource: BookTextBackdropDataSource = new BookTextBackdropDataSource(),
): TextMarkColorDataSource {
    return new TextMarkColorDataSource(bookTextBackdropDataSource);
}

/** A `TextMarkColorRepositoryImpl` built as the container builds it. */
export function buildTextMarkColorRepository(
    textMarkColorDataSource: TextMarkColorDataSource = buildTextMarkColorDataSource(),
): TextMarkColorRepositoryImpl {
    return new TextMarkColorRepositoryImpl(textMarkColorDataSource);
}
