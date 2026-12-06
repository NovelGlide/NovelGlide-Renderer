/**
 * The readings drawn on a document's page: their overlay [keys], for later
 * eviction, and the latest drawing of each reading drawn above the text,
 * [aboveReadingMap].
 */
export class ReadingAidPageDrawRecordEntity {
    constructor(
        readonly keys: string[],
        readonly aboveReadingMap: Map<string, SVGElement>,
    ) {}
}
