import type { ReadingAidFuriganaRunEntity } from '../../../reading-aid/domain/entities/ReadingAidFuriganaRunEntity';

/** What Flutter is told of a footnote the reader opened. */
export interface FootnoteHostRepository {
    /** Tells Flutter to open the sheet for the note [href] names, in its loading state. */
    sendFootnoteClick(href: string): void;

    /** Hands Flutter the note's text as [runs], and whether its target is on the page in view. */
    sendFootnoteContent(
        href: string,
        runs: readonly ReadingAidFuriganaRunEntity[],
        isTargetOnPage: boolean,
    ): void;

    /** Tells Flutter the note [href] names could not be read. */
    sendFootnoteContentFailed(href: string): void;
}
