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
        readingAidHostRepository: new ReadingAidHostRepositoryImpl({ flutterChannelDataSource }), readingAidDictionaryRepository: new ReadingAidDictionaryRepositoryImpl(),
        foliateReaderRepository: new FakeBooklessFoliateReaderRepository() as never,
    });
}
