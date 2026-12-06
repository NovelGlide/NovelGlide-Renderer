/**
 * `footnoteContent {href, text, isTargetOnPage}`: the [text] of the note [href]
 * names, and whether its target [isTargetOnPage] the reader is on.
 */
export class FootnoteContentDto {
    constructor(
        readonly href: string,
        readonly text: string,
        readonly isTargetOnPage: boolean,
    ) {}
}
