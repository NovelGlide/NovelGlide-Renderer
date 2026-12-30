/**
 * Why the reader server refused one of the book's entries — the member names
 * of the host's chapter-load-failure cause, which the refusal's JSON body
 * carries under `cause` and the `chapterLoadFailed` route hands back. An
 * entry that could not be reached at all counts as `Unreadable`.
 */
export enum FoliateChapterLoadFailureCauseEnum {
    TooLarge = 'tooLarge',
    UnsupportedCompression = 'unsupportedCompression',
    Damaged = 'damaged',
    Unreadable = 'unreadable',
}
