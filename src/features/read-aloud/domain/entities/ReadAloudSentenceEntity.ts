import type { ReadingAidReadingEntity } from '../../../reading-aid/domain/entities/ReadingAidReadingEntity';

/**
 * One sentence read aloud: [text] as it is read, cleaned; [startCfi] the
 * position of its first character; [endCfi] the position after its last;
 * [readings] how parts of [text] are read: the book's own ruby as the section
 * was read, what a voice must be told once `ReadAloudService` has had it
 * judged, and none when the request asked for none.
 */
export class ReadAloudSentenceEntity {
    constructor(
        readonly text: string,
        readonly startCfi: string,
        readonly endCfi: string,
        readonly readings: readonly ReadingAidReadingEntity[] = [],
    ) {}

    /** This sentence with [readings] in place of its own. */
    replaceReadings(readings: readonly ReadingAidReadingEntity[]): ReadAloudSentenceEntity {
        return new ReadAloudSentenceEntity(this.text, this.startCfi, this.endCfi, readings);
    }
}
