/**
 * Building a read-aloud reply from a laid-out section document failed: our
 * own code threw, not the layout. It crosses `readLaidOutSectionAsync`, which
 * rejects with whatever its read throws as well as with the layout's failure,
 * so the caller can tell the two apart.
 */
export class ReadAloudReplyBuildException extends Error {
    /** What building the reply threw. */
    readonly cause: unknown;

    constructor(cause: unknown) {
        super('Building a read-aloud reply failed');
        this.name = 'ReadAloudReplyBuildException';
        this.cause = cause;
    }
}
