/**
 * A voice move asked for: the [voice] asking, its [key], and the [promise]
 * that settles once it lands or is taken over.
 */
export class FoliateQueuedVoiceMoveEntity {
    constructor(
        readonly voice: object,
        readonly key: string,
        readonly promise: Promise<boolean>,
    ) {}
}
