import type { FoliateGoToTargetEntity } from './FoliateGoToTargetEntity';

/**
 * Where a voice wants the view, and how it gets there.
 *
 * [voice] is the voice asking. Only its own stop ends the move: the voices
 * hand over to one another, and one's stop can reach here after the next one
 * has started following. [key] is the place the view goes to: a move asked
 * for again while on its way is joined. [target] is where the view goes;
 * turned to again while the reader's own page move lands after it. [pagesOn]
 * is the pages turned on past [target] once there: the page a sentence runs
 * on to when no break in it was measured, found from where it starts.
 * [isNextPage] is whether the view gets there by turning one page on, as at a
 * page break with the view on the page the voice reads, rather than by
 * turning to [target]. [arrive] runs once the view is there, before a later
 * move of the voice's starts.
 */
export class FoliateVoiceMoveEntity {
    constructor(
        readonly voice: object,
        readonly key: string,
        readonly target: FoliateGoToTargetEntity,
        readonly pagesOn: number,
        readonly isNextPage: boolean,
        readonly arrive: () => void,
    ) {}
}
