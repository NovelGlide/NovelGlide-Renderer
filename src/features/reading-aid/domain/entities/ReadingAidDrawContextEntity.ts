import type { Overlayer } from '@foliate/overlayer.js';
import type { ReadingAidPageDrawRecordEntity } from './ReadingAidPageDrawRecordEntity';

/**
 * The constant-per-section state every token draw needs: the section's
 * [overlayer], its [writingMode], and the [record] of the readings drawn so
 * far. Bundled so `_drawToken` and `_annotateTextNode` stay narrow.
 */
export class ReadingAidDrawContextEntity {
    constructor(
        readonly overlayer: Overlayer,
        readonly writingMode: string,
        readonly record: ReadingAidPageDrawRecordEntity,
    ) {}
}
