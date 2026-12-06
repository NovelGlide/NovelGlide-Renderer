/** A page move of a voice's failed: the view could not go where the voice reads. */
export class FoliateVoicePageMoveError extends Error {
    /** The page move's own failure. */
    readonly cause: unknown;

    constructor(cause: unknown) {
        super('The view could not follow the voice');
        this.name = 'FoliateVoicePageMoveError';
        this.cause = cause;
    }
}
