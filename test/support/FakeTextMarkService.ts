import { TextMarkNegativeDrawDataSource } from '@src/features/text-mark/data/data_sources/TextMarkNegativeDrawDataSource';
import { TextMarkDrawingRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkDrawingRepositoryImpl';
import { TextMarkHostRepositoryImpl } from '@src/features/text-mark/data/repositories/TextMarkHostRepositoryImpl';
import { TextMarkService } from '@src/features/text-mark/domain/services/TextMarkService';

import { buildBookTextBlockDataSource } from './CoreParts';
import { FakeBooklessFoliateReaderRepository } from './FakeBooklessFoliateReaderRepository';
import { FakeFlutterChannelDataSource } from './FakeFlutterChannelDataSource';
import { createPlainReadingAidService } from './PlainReadingAidService';

/**
 * A `TextMarkService` for a test that never highlights: it notes the layer it
 * was asked to set or clear and draws nothing. It is built over a book-less
 * bridge, so nothing it is given reaches a page.
 */
export class FakeTextMarkService extends TextMarkService {
    constructor() {
        super(
            new TextMarkHostRepositoryImpl(new FakeFlutterChannelDataSource() as never),
            new FakeBooklessFoliateReaderRepository() as never,
            createPlainReadingAidService(),
            new TextMarkDrawingRepositoryImpl(
                new TextMarkNegativeDrawDataSource(buildBookTextBlockDataSource()),
            ),
        );
        jest.spyOn(this, 'setLayerRanges').mockImplementation(() => undefined);
        jest.spyOn(this, 'clearLayer').mockImplementation(() => undefined);
    }
}
