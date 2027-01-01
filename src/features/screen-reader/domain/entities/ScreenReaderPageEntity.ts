import type { ScreenReaderPieceEntity } from './ScreenReaderPieceEntity';

/** What a screen reader finds on one page: the one in view, or one beside it. */
export class ScreenReaderPageEntity {
    constructor(
        /** 0 for the page in view, -1 for the one before it, 1 for the one after it. */
        readonly offset: number,
        readonly sectionIndex: number,
        /** Which page of its section it is, from 1. */
        readonly page: number,
        /** In reading order; none on a blank page. */
        readonly pieces: readonly ScreenReaderPieceEntity[],
    ) {}
}
