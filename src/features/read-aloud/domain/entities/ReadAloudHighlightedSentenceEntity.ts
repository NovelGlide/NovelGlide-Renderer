import type { ReadAloudHighlightDto } from '../../data/data_transfer_objects/ReadAloudHighlightDto';
import type { TextMarkRangeEntity } from '../../../text-mark/domain/entities/TextMarkRangeEntity';

/**
 * The sentence read aloud that is highlighted: the [highlight] Dart sent,
 * resolved into [range].
 */
export class ReadAloudHighlightedSentenceEntity {
    constructor(
        readonly highlight: ReadAloudHighlightDto,
        readonly range: TextMarkRangeEntity,
    ) {}
}
