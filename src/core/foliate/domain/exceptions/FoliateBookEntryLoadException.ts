import { FoliateChapterLoadFailureCauseEnum } from '../entities/FoliateChapterLoadFailureCauseEnum';
/**
 * An entry the reader server refused. `failureCause` is null when the refusal
 * named none: the reader closing with the request in flight, or the server
 * failing.
 */
export class FoliateBookEntryLoadException extends Error {
    readonly failureCause: FoliateChapterLoadFailureCauseEnum | null;

    constructor(failureCause: FoliateChapterLoadFailureCauseEnum | null) {
        super(`A book entry could not be loaded (${failureCause ?? 'no cause'})`);
        this.name = 'FoliateBookEntryLoadException';
        this.failureCause = failureCause;
    }

    /** Whether [value] is one of the causes a refusal can carry. */
    static isCause(value: unknown): value is FoliateChapterLoadFailureCauseEnum {
        return Object.values(FoliateChapterLoadFailureCauseEnum).some((cause) => cause === value);
    }
}
