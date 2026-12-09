import type { TextMarkRangeEntity } from './TextMarkRangeEntity';
import type { TextMarkStyleEnum } from './TextMarkStyleEnum';

/** What one layer marks: [ranges], coloured in [style]. */
export class TextMarkLayerMarksEntity {
    constructor(
        readonly ranges: readonly TextMarkRangeEntity[],
        readonly style: TextMarkStyleEnum,
    ) {}

    /** The ranges in section [sectionIndex]: the only ones a document of it can find. */
    findRangesInSection(sectionIndex: number): TextMarkRangeEntity[] {
        return this.ranges.filter((range) => range.sectionIndex === sectionIndex);
    }
}
