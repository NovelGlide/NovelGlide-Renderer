import { ReadingAidService } from '@src/reading-aid/ReadingAidService';

import { FakeBooklessFoliateBridge } from './FakeBooklessFoliateBridge';
import { FakeFlutterChannel } from './FakeFlutterChannel';

/**
 * A real `ReadingAidService` over a book with no language and no view of its
 * own, for a test that needs only what the service answers by itself (which
 * characters can be looked up, where a zhuyin column sits).
 */
export function createPlainReadingAidService(
    flutterChannel: FakeFlutterChannel = new FakeFlutterChannel(),
): ReadingAidService {
    return new ReadingAidService({
        flutterChannel,
        foliateBridge: new FakeBooklessFoliateBridge() as never,
    });
}
