import type { FoliateChapterLoadFailureCauseEnum } from '../../foliate/entities/FoliateChapterLoadFailureCauseEnum';

/**
 * `chapterLoadFailed {cause}`: the section the active view showed blank, and
 * the [cause] its document was refused with.
 */
export class BookOpenChapterLoadFailedDto {
    constructor(readonly cause: FoliateChapterLoadFailureCauseEnum) {}
}
