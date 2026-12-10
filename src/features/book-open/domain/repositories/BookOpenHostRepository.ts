import type { FoliateChapterLoadFailureCauseEnum } from '../../../../core/foliate/domain/entities/FoliateChapterLoadFailureCauseEnum';

/** What Flutter asks to open, and what it is told of the open. */
export interface BookOpenHostRepository {
    /** Hands [onMain] the destination of each `main`, null for none (a fresh book). */
    listenMain(onMain: (destination: string | null) => Promise<void>): void;

    /** Tells Flutter the book is open. */
    sendLoadDone(): void;

    /** Tells Flutter the book could not be opened. */
    sendLoadFailed(): void;

    /** Tells Flutter why the section on screen is blank. */
    sendChapterLoadFailed(cause: FoliateChapterLoadFailureCauseEnum): void;
}
