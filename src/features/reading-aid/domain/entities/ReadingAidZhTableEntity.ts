/**
 * One Chinese reading table as its file stores it, for
 * `ReadingAidZhWordMatcher` to match text against: [readings] the citation
 * (本調) syllables of each surface, one per character joined by a single
 * space; [readAloud] the 成語典 read-aloud (變調) syllables of an idiom, in
 * the same form; [maxKeyLength] the length of the longest surface, at least 1.
 */
export class ReadingAidZhTableEntity {
    constructor(
        readonly readings: ReadonlyMap<string, string>,
        readonly readAloud: ReadonlyMap<string, string>,
        readonly maxKeyLength: number,
    ) {}
}
