/**
 * `narrationToc {sections}`: the book's chapter titles, keyed by the
 * container-relative file name of the spine section each names.
 */
export class ReadAloudTocDto {
    constructor(readonly sections: Readonly<Record<string, string>>) {}
}
