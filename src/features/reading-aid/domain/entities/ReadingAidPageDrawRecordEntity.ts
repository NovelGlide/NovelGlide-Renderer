import type { ReadingAidDrawnReadingEntity } from './ReadingAidDrawnReadingEntity';

/**
 * The readings drawn on a document's page: their overlay [keys], for later
 * eviction, the latest drawing of each reading drawn above the text,
 * [aboveReadingMap], the box of the column each zhuyin reading was last drawn
 * in, {@link zhuyinColumnBoxMap}, and every reading, to give it a new colour,
 * {@link drawnReadings}.
 */
export class ReadingAidPageDrawRecordEntity {
    readonly zhuyinColumnBoxMap: Map<string, DOMRect> = new Map<string, DOMRect>();

    readonly drawnReadings: ReadingAidDrawnReadingEntity[] = [];

    constructor(
        readonly keys: string[],
        readonly aboveReadingMap: Map<string, SVGElement>,
    ) {}
}
