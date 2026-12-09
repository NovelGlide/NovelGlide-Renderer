import type { ReadingAidService } from '@src/features/reading-aid/domain/services/ReadingAidService';

import { FakeBooklessFoliateReaderRepository } from './FakeBooklessFoliateReaderRepository';
import { FakeFlutterChannelDataSource } from './FakeFlutterChannelDataSource';
import { buildReadingAidService } from './ReadingAidParts';

/**
 * A real `ReadingAidService` over a book with no language and no view of its
 * own, for a test that needs only what the service answers by itself (which
 * characters can be looked up, where a zhuyin column sits).
 */
export function createPlainReadingAidService(
    flutterChannelDataSource: FakeFlutterChannelDataSource = new FakeFlutterChannelDataSource(),
): ReadingAidService {
    return buildReadingAidService(
        new FakeBooklessFoliateReaderRepository() as never,
        flutterChannelDataSource as never,
    );
}
