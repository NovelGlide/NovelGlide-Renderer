import type { ReadAloudHighlightDto } from '../dto/ReadAloudHighlightDto';
import type { TextMarkRangeEntity } from '../../text-mark/entities/TextMarkRangeEntity';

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
