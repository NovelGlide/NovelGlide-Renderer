import { ReadAloudBookRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudBookRepositoryImpl';
import { ReadAloudHighlightRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudHighlightRepositoryImpl';
import { ReadAloudTextRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudTextRepositoryImpl';
import { ReadAloudHostRepositoryImpl } from '@src/features/read-aloud/data/repositories/ReadAloudHostRepositoryImpl';
import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import type { FlutterChannelDataSource } from '@src/core/flutter/data/data_sources/FlutterChannelDataSource';
import type { FoliateReaderRepositoryImpl } from '@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import { ReadAloudService } from '@src/features/read-aloud/domain/services/ReadAloudService';
import type { TextMarkService } from '@src/features/text-mark/domain/services/TextMarkService';
import { FakeTextMarkService } from './FakeTextMarkService';

/**
 * A `ReadAloudService` built the way the container builds it, with the
 * `ReadAloudServiceDependencies` it is handed, over a `FakeTextMarkService`
 * and a new `BookTextDocumentRepositoryImpl`. It registers its 8 routes when built.
 */
export function buildReadAloudService(
    flutterChannelDataSource: FlutterChannelDataSource,
    foliateReaderRepository: FoliateReaderRepositoryImpl,
): ReadAloudService {
    return buildReadAloudServiceReading(flutterChannelDataSource, foliateReaderRepository, new BookTextDocumentRepositoryImpl());
}

/** As {@link buildReadAloudService}, over the [bookTextDocumentRepository] a test reads and spies on. */
export function buildReadAloudServiceReading(
    flutterChannelDataSource: FlutterChannelDataSource,
    foliateReaderRepository: FoliateReaderRepositoryImpl,
    bookTextDocumentRepository: BookTextDocumentRepositoryImpl,
): ReadAloudService {
    return buildReadAloudServiceMarking(
        flutterChannelDataSource,
        foliateReaderRepository,
        new FakeTextMarkService(),
        bookTextDocumentRepository,
    );
}

/** As {@link buildReadAloudService}, over the [textMarkService] a test draws through and the [bookTextDocumentRepository] it reads through. */
export function buildReadAloudServiceMarking(
    flutterChannelDataSource: FlutterChannelDataSource,
    foliateReaderRepository: FoliateReaderRepositoryImpl,
    textMarkService: TextMarkService,
    bookTextDocumentRepository: BookTextDocumentRepositoryImpl,
): ReadAloudService {
    return new ReadAloudService({
        readAloudHostRepository: new ReadAloudHostRepositoryImpl({ flutterChannelDataSource }),
        readAloudTextRepository: new ReadAloudTextRepositoryImpl({ foliateReaderRepository, bookTextDocumentRepository }),
        readAloudHighlightRepository: new ReadAloudHighlightRepositoryImpl({
            foliateReaderRepository,
            textMarkService,
            bookTextDocumentRepository,
        }),
        readAloudBookRepository: new ReadAloudBookRepositoryImpl({ foliateReaderRepository }),
    });
}
