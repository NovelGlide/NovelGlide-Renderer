import type { FoliatePageDocumentEntity } from './FoliatePageDocumentEntity';

/**
 * A page within one page of the one in view: [offset] is 0 for that one, -1
 * for the one before it and 1 for the one after it, across a section's edge too.
 */
export class FoliateNearbyPageEntity {
    constructor(
        readonly offset: number,
        /** The section it is in; the first one of a fixed-layout pair. */
        readonly sectionIndex: number,
        /** Which page of its section it is, from 1; a fixed-layout pair is one page. */
        readonly page: number,
        /** What it shows, in reading order: one section, or the two of a fixed-layout pair. */
        readonly documents: readonly FoliatePageDocumentEntity[],
        /** The feet under its columns (gotcha #58); none for a page not in view. */
        readonly feet: readonly HTMLElement[],
    ) {}
}
