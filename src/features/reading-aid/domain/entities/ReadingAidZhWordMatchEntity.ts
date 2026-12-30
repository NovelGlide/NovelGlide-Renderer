import type { ReadingAidBookWordEntity } from './ReadingAidBookWordEntity';

/**
 * The word of the table a tap falls in: the one at [tappedIndex] of [words],
 * which holds its neighbours too, in text order.
 */
export class ReadingAidZhWordMatchEntity {
    constructor(
        readonly words: ReadingAidBookWordEntity[],
        readonly tappedIndex: number,
    ) {}

    /** The word the tap falls in. */
    get tappedWord(): ReadingAidBookWordEntity {
        return this.words[this.tappedIndex];
    }
}
