import type { View } from '@foliate/view.js';

import { FoliateReaderRepositoryImpl } from '@src/core/foliate/data/repositories/FoliateReaderRepositoryImpl';
import type { FoliateCfiRangeEntity } from '@src/core/foliate/domain/entities/FoliateCfiRangeEntity';

/**
 * A bridge whose `resolveCfiRange` is the real one, which reads nothing but
 * the view it is handed. A fake bridge over its own view extends it.
 */
export class FakeCfiReaderRepository {
    /** No page is laid out unless a test says so. */
    listPagesOfRange(_range: Range): number[] | null {
        return null;
    }

    resolveCfiRange(view: View, startCfi: string, endCfi: string): FoliateCfiRangeEntity {
        return FoliateReaderRepositoryImpl.prototype.resolveCfiRange
            .call(FoliateReaderRepositoryImpl.prototype, view, startCfi, endCfi);
    }
}
