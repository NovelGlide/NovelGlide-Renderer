/**
 * `footnoteClick {href}`: a footnote link the reader tapped; the sheet opens now,
 * loading, for [href].
 */
export class FootnoteClickDto {
    constructor(readonly href: string) {}
}
