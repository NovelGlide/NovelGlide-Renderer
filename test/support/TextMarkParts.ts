import { TextMarkBackingDataSource } from '@src/features/text-mark/data/data_sources/TextMarkBackingDataSource';
import { TextMarkNegativeDrawDataSource } from '@src/features/text-mark/data/data_sources/TextMarkNegativeDrawDataSource';
import { TextMarkDrawingRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkDrawingRepositoryImpl';
import { buildBookTextBlockDataSource } from './CoreParts';

/** A `TextMarkDrawingRepositoryImpl` built as the container builds it. */
export function buildTextMarkDrawingRepository(): TextMarkDrawingRepositoryImpl {
    const bookTextBlockDataSource = buildBookTextBlockDataSource();
    return new TextMarkDrawingRepositoryImpl(
        new TextMarkNegativeDrawDataSource(bookTextBlockDataSource),
        new TextMarkBackingDataSource(bookTextBlockDataSource),
    );
}
