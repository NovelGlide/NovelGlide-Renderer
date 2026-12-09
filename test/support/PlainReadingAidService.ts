import { ReadingAidDocumentRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDocumentRepositoryImpl';
import { ReadingAidDrawingRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDrawingRepositoryImpl';
import { BookTextDocumentRepositoryImpl } from '@src/core/book-text/data/repositories/BookTextDocumentRepositoryImpl';
import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
import { ReadingAidHostRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidHostRepositoryImpl';
import { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';

import { FakeBooklessFoliateReaderRepository } from './FakeBooklessFoliateReaderRepository';
import { FakeFlutterChannelDataSource } from './FakeFlutterChannelDataSource';

/**
 * A real `ReadingAidService` over a book with no language and no view of its
 * own, for a test that needs only what the service answers by itself (which
 * characters can be looked up, where a zhuyin column sits).
 */
export function createPlainReadingAidService(
    flutterChannelDataSource: FakeFlutterChannelDataSource = new FakeFlutterChannelDataSource(),
): ReadingAidService {
    return new ReadingAidService({
        readingAidDocumentRepository: new ReadingAidDocumentRepositoryImpl(), readingAidHostRepository: new ReadingAidHostRepositoryImpl({ flutterChannelDataSource }), readingAidDrawingRepository: new ReadingAidDrawingRepositoryImpl(), bookTextDocumentRepository: new BookTextDocumentRepositoryImpl(), readingAidDictionaryRepository: new ReadingAidDictionaryRepositoryImpl(),
        foliateReaderRepository: new FakeBooklessFoliateReaderRepository() as never,
    });
}
