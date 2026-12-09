import kuromoji, { type KuromojiLibraryTokenizer } from '@sglkc/kuromoji';

import type { ReadingAidReadingFinder } from './ReadingAidReadingFinder';
import { ReadingAidFuriganaAligner } from './ReadingAidFuriganaAligner';
import type { ReadingAidKuromojiTokenEntity } from '../entities/ReadingAidKuromojiTokenEntity';
import { ReadingAidKuromojiDataSource } from '../../data/data_sources/ReadingAidKuromojiDataSource';
import { ReadingAidReadingEntity } from '../entities/ReadingAidReadingEntity';
import { READING_AID_HAN_PATTERN } from './ReadingAidScriptPattern';
import { ReadingAidTableLoadException } from '../exceptions/ReadingAidTableLoadException';
import { ReadingAidReadingGroupEntity } from '../entities/ReadingAidReadingGroupEntity';

/**
 * The furigana of Japanese text, from the kuromoji IPADIC dictionary
 * (~17 MB), fetched same-origin from the reader server's `dict/` route
 * (CSP `connect-src 'self'`). The table is the tokenizer built from it.
 *
 * One group per kanji-bearing word that has a reading, in text order: its
 * `readings` are one per kanji run (the whole word's when it does not split),
 * its `wholeReading` the reading of the whole word.
 */
export class ReadingAidFuriganaFinder
implements ReadingAidReadingFinder<ReadingAidKuromojiDataSource> {
    private readonly _aligner = new ReadingAidFuriganaAligner();
    private _tokenizer: ReadingAidKuromojiDataSource | null = null;

    loadTableAsync(): Promise<ReadingAidKuromojiDataSource> {
        return new Promise<ReadingAidKuromojiDataSource>((resolve, reject) => {
            kuromoji.builder({ dicPath: 'dict' }).build((
                err: unknown,
                library: KuromojiLibraryTokenizer,
            ) => {
                if (err || !library) {
                    reject(new ReadingAidTableLoadException('kuromoji dictionary'));
                    return;
                }
                resolve(new ReadingAidKuromojiDataSource(library));
            });
        });
    }

    receiveTable(table: ReadingAidKuromojiDataSource): void {
        this._tokenizer = table;
    }

    /** The morphemes of [text]; none before a table was received. */
    tokenize(text: string): ReadingAidKuromojiTokenEntity[] {
        return this._tokenizer?.tokenize(text) ?? [];
    }

    /** The groups of [text]; none before a table was received. */
    findReadingGroups(text: string): ReadingAidReadingGroupEntity[] {
        const groups: ReadingAidReadingGroupEntity[] = [];
        let offset = 0;
        for (const token of this.tokenize(text)) {
            const surface = token.surfaceForm;
            const start = text.indexOf(surface, offset);
            if (start >= 0) {
                // Only kanji-bearing words that carry a reading get a group.
                if (READING_AID_HAN_PATTERN.test(surface) && token.reading) {
                    groups.push(this._makeGroup(start, surface, token.reading));
                }
                offset = start + surface.length;
            }
        }
        return groups;
    }

    private _makeGroup(
        start: number,
        surface: string,
        katakana: string,
    ): ReadingAidReadingGroupEntity {
        const reading = this._aligner.convertKatakanaToHiragana(katakana);
        const wholeReading = new ReadingAidReadingEntity(start, surface.length, reading);
        const readings: ReadingAidReadingEntity[] = [];
        let runStart = start;
        for (const run of this._aligner.alignFuriganaRuns(surface, reading)) {
            if (run.reading) {
                readings.push(new ReadingAidReadingEntity(runStart, run.text.length, run.reading));
            }
            runStart += run.text.length;
        }
        return new ReadingAidReadingGroupEntity(readings, wholeReading);
    }
}
