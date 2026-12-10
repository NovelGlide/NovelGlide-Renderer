import type { FoliateChapterLoadFailureCauseEnum } from '../../../../core/foliate/domain/entities/FoliateChapterLoadFailureCauseEnum';

/**
 * `chapterLoadFailed {cause}`: the section the active view showed blank, and
 * the [cause] its document was refused with.
 */
export class BookOpenChapterLoadFailedDto {
    constructor(readonly cause: FoliateChapterLoadFailureCauseEnum) {}
}
