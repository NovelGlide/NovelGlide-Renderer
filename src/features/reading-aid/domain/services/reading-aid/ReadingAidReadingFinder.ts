import type { ReadingAidReadingGroupEntity } from '../../entities/ReadingAidReadingGroupEntity';

/**
 * Finds the readings of a text in one notation, from a table it loads itself.
 * It keeps no cache: a load that fails rejects, and `ReadingAidService` keeps
 * the outcome of each Finder's one load.
 */
export interface ReadingAidReadingFinder<TTable> {
    /** Downloads the table; rejects when it cannot. */
    loadTableAsync(): Promise<TTable>;

    /** Takes the table `loadTableAsync` gave; the Finder finds readings only after it. */
    receiveTable(table: TTable): void;

    /** The reading groups of [text], in text order, offsets counted from its start. */
    findReadingGroups(text: string, isToneSandhiOn: boolean): ReadingAidReadingGroupEntity[];
}
