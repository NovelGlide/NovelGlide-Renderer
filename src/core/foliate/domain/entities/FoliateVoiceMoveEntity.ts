import type { FoliateGoToTargetEntity } from './FoliateGoToTargetEntity';

/**
 * Where a voice wants the view: at [target]. [voice] is the voice asking. Only
 * its own stop ends the move: the voices hand over to one another, and one's
 * stop can come after the next one has started following.
 */
export class FoliateVoiceMoveEntity {
    constructor(
        readonly voice: object,
        readonly target: FoliateGoToTargetEntity,
    ) {}
}
