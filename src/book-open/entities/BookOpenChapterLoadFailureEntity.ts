import type { FoliateChapterLoadFailureCauseEnum } from '../../foliate/entities/FoliateChapterLoadFailureCauseEnum';

/** A section the active view showed blank, and the cause its document was refused with. */
export class BookOpenChapterLoadFailureEntity {
    constructor(
        readonly sectionName: string,
        readonly cause: FoliateChapterLoadFailureCauseEnum,
    ) {}
}
