import type { ReadingAidFuriganaRunEntity } from '../../../reading-aid/domain/entities/ReadingAidFuriganaRunEntity';

/**
 * `footnoteContent {href, runs, isTargetOnPage}`: the text of the note [href]
 * names, as [runs] of text and the reading over it, and whether its target
 * [isTargetOnPage] the reader is on.
 */
export class FootnoteContentDto {
    constructor(
        readonly href: string,
        readonly runs: readonly ReadingAidFuriganaRunEntity[],
        readonly isTargetOnPage: boolean,
    ) {}
}
