/**
 * The readings drawn on a document's page: their overlay [keys], for later
 * eviction, the latest drawing of each reading drawn above the text,
 * [aboveReadingMap], and the box of the column each zhuyin reading was last drawn
 * in, {@link zhuyinColumnBoxMap}.
 */
export class ReadingAidPageDrawRecordEntity {
    readonly zhuyinColumnBoxMap: Map<string, DOMRect> = new Map<string, DOMRect>();

    constructor(
        readonly keys: string[],
        readonly aboveReadingMap: Map<string, SVGElement>,
    ) {}
}
