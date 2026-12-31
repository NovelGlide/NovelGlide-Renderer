import type { TextMarkFillEntity } from './TextMarkFillEntity';

/** A fill a mark could take, and how it would look. */
export class TextMarkFillCandidateEntity {
    constructor(
        readonly fill: TextMarkFillEntity,
        /** The contrast of the text it leaves hardest to read, counted up to the least asked. */
        readonly textContrast: number,
        /** How different the filled page looks from the page beside it. */
        readonly difference: number,
    ) {}
}
