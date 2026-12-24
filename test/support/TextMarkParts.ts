import { TextMarkBackingDataSource } from '@src/features/text-mark/data/data_sources/TextMarkBackingDataSource';
import { TextMarkNegativeDrawDataSource } from '@src/features/text-mark/data/data_sources/TextMarkNegativeDrawDataSource';
import { TextMarkOutlineDrawDataSource } from '@src/features/text-mark/data/data_sources/TextMarkOutlineDrawDataSource';
import { TextMarkTextBoxDataSource } from '@src/features/text-mark/data/data_sources/TextMarkTextBoxDataSource';
import { TextMarkDrawingRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkDrawingRepositoryImpl';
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
export function buildTextMarkDrawingRepository(): TextMarkDrawingRepositoryImpl {
    const bookTextBlockDataSource = buildBookTextBlockDataSource();
    const textMarkTextBoxDataSource = new TextMarkTextBoxDataSource(bookTextBlockDataSource);
    return new TextMarkDrawingRepositoryImpl(
        new TextMarkNegativeDrawDataSource(bookTextBlockDataSource, textMarkTextBoxDataSource),
        new TextMarkBackingDataSource(bookTextBlockDataSource),
        new TextMarkOutlineDrawDataSource(textMarkTextBoxDataSource),
    );
}
