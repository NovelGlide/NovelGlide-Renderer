import type { ReadingAidKuromojiTokenEntity } from './ReadingAidKuromojiTokenEntity';

/** A kuromoji [token], and where it starts in the text, in UTF-16 units. */
export class ReadingAidTokenPlaceEntity {
    constructor(
        readonly start: number,
        readonly token: ReadingAidKuromojiTokenEntity,
    ) {}

    /** Where it ends, exclusive. */
    get end(): number {
        return this.start + this.token.surfaceForm.length;
    }
}
