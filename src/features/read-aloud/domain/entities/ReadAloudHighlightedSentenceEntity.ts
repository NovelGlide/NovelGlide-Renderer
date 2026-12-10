import type { ReadAloudHighlightEntity } from '../entities/ReadAloudHighlightEntity';
import type { TextMarkRangeEntity } from '../../../text-mark/domain/entities/TextMarkRangeEntity';

/**
 * The sentence read aloud that is highlighted: the [highlight] Dart sent,
 * resolved into [range].
 */
export class ReadAloudHighlightedSentenceEntity {
    constructor(
        readonly highlight: ReadAloudHighlightEntity,
        readonly range: TextMarkRangeEntity,
    ) {}
}
