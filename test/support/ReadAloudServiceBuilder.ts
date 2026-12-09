import { ReadAloudHostRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudHostRepositoryImpl';
import { BookTextReadableService } from '@src/core/book-text/domain/services/BookTextReadableService';
import type { FlutterChannelDataSource } from '@src/core/flutter/data/data_sources/FlutterChannelDataSource';
import type { FoliateReaderRepositoryImpl } from '@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { ReadAloudService } from '@src/features/read-aloud/domain/services/ReadAloudService';
import type { TextMarkService } from '@src/features/text-mark/domain/services/TextMarkService';
import { FakeTextMarkService } from './FakeTextMarkService';

/**
 * A `ReadAloudService` built the way the container builds it, with the
 * `ReadAloudServiceDependencies` it is handed, over a `FakeTextMarkService`
 * and a new `BookTextReadableService`. It registers its 8 routes when built.
 */
export function buildReadAloudService(
    flutterChannelDataSource: FlutterChannelDataSource,
    foliateReaderRepository: FoliateReaderRepositoryImpl,
): ReadAloudService {
    return buildReadAloudServiceReading(flutterChannelDataSource, foliateReaderRepository, new BookTextReadableService());
}

/** As {@link buildReadAloudService}, over the [bookTextReadableService] a test reads and spies on. */
export function buildReadAloudServiceReading(
    flutterChannelDataSource: FlutterChannelDataSource,
    foliateReaderRepository: FoliateReaderRepositoryImpl,
    bookTextReadableService: BookTextReadableService,
): ReadAloudService {
    return buildReadAloudServiceMarking(
        flutterChannelDataSource,
        foliateReaderRepository,
        new FakeTextMarkService(),
        bookTextReadableService,
    );
}

/** As {@link buildReadAloudService}, over the [textMarkService] a test draws through and the [bookTextReadableService] it reads through. */
export function buildReadAloudServiceMarking(
    flutterChannelDataSource: FlutterChannelDataSource,
    foliateReaderRepository: FoliateReaderRepositoryImpl,
    textMarkService: TextMarkService,
    bookTextReadableService: BookTextReadableService,
): ReadAloudService {
    return new ReadAloudService({
        readAloudHostRepository: new ReadAloudHostRepositoryImpl({ flutterChannelDataSource }),
        foliateReaderRepository,
        textMarkService,
        bookTextReadableService,
    });
}
