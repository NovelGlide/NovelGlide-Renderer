import type { FoliatePreloadSlotEntity } from './FoliatePreloadSlotEntity';

/**
 * The reads of one section sharing one temporary view: a read joins while
 * any read of the layout has not settled, and the view goes with the last.
 */
export class FoliateTemporaryLayoutEntity {
    /**
     * [laidOut] is the view, its section laid out; it rejects, the view let
     * go, when the layout fails. [ended] settles once the view is let go.
     * [readCount] is the reads of the view not settled yet: the reads share
     * the view, not a result — each caller's own `read` runs on the document
     * and resolves to its own `T`, so the view stays until the last of them
     * settles. [endReads] lets the view go; called when the last read has
     * settled.
     */
    constructor(
        readonly laidOut: Promise<FoliatePreloadSlotEntity>,
        readonly ended: Promise<void>,
        public readCount: number,
        readonly endReads: () => void,
    ) {}
}
