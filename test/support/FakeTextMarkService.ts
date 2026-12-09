import { TextMarkHostRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkHostRepositoryImpl';
import { TextMarkService } from '@src/features/text-mark/domain/services/TextMarkService';

import { FakeBooklessFoliateBridge } from './FakeBooklessFoliateBridge';
import { FakeFlutterChannel } from './FakeFlutterChannel';
import { createPlainReadingAidService } from './PlainReadingAidService';

/**
 * A `TextMarkService` for a test that never highlights: it notes the layer it
 * was asked to set or clear and draws nothing. It is built over a book-less
 * bridge, so nothing it is given reaches a page.
 */
export class FakeTextMarkService extends TextMarkService {
    constructor() {
        super({
            textMarkHostRepository: new TextMarkHostRepositoryImpl({ flutterChannelDataSource: new FakeFlutterChannel() }),
            foliateReaderRepository: new FakeBooklessFoliateBridge() as never,
            readingAidService: createPlainReadingAidService(),
        });
        jest.spyOn(this, 'setLayerRanges').mockImplementation(() => undefined);
        jest.spyOn(this, 'clearLayer').mockImplementation(() => undefined);
    }
}
