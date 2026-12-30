import type { FoliateChapterLoadFailureCauseEnum } from '../../../../core/foliate/domain/entities/FoliateChapterLoadFailureCauseEnum';

/** A section the active view showed blank, and why it failed to load. */
export class BookOpenChapterLoadFailureEntity {
    constructor(
        readonly sectionName: string,
        readonly cause: FoliateChapterLoadFailureCauseEnum,
    ) {}
}
