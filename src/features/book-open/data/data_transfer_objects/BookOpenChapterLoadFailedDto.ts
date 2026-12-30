import type { FoliateChapterLoadFailureCauseEnum } from '../../../../core/foliate/domain/entities/FoliateChapterLoadFailureCauseEnum';

/**
 * `chapterLoadFailed {cause}`: the section the active view showed blank, and
 * the [cause] it failed to load for.
 */
export class BookOpenChapterLoadFailedDto {
    constructor(readonly cause: FoliateChapterLoadFailureCauseEnum) {}
}
