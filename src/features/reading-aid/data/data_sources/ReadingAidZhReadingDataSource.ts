import type { ReadingAidReadingFinder } from '../../domain/services/ReadingAidReadingFinder';
import type { ReadingAidToneReader } from '../../domain/services/ReadingAidToneReader';
import { ReadingAidReadingEntity } from '../../domain/entities/ReadingAidReadingEntity';
import { ReadingAidTableLoadException } from '../../domain/exceptions/ReadingAidTableLoadException';
import { ReadingAidReadingGroupEntity } from '../../domain/entities/ReadingAidReadingGroupEntity';
import { READING_AID_HAN_PATTERN } from '../../domain/services/ReadingAidScriptPattern';
import type { ReadingAidZhWordMatchEntity } from '../../domain/entities/ReadingAidZhWordMatchEntity';
import { ReadingAidToneSandhiRule } from '../../domain/services/ReadingAidToneSandhiRule';
import { ReadingAidZhWordMatcher } from '../../domain/services/ReadingAidZhWordMatcher';

/**
 * What the two Chinese Finders share: load one reading table served
 * same-origin from the reader server's `dict/` route (CSP `connect-src
 * 'self'`), match text against it, apply the 一/不 tone sandhi and give one
 * group of one reading per Han character that has a reading. They differ in
 * which table they load, how it writes tone and how a stored syllable is shown.
 */
export abstract class ReadingAidZhReadingDataSource
implements ReadingAidReadingFinder<ReadingAidZhWordMatcher> {
    private readonly _tablePath: string;
    private readonly _toneSandhiRule: ReadingAidToneSandhiRule;
    private _matcher: ReadingAidZhWordMatcher | null = null;

    protected constructor(tablePath: string, toneReader: ReadingAidToneReader) {
        this._tablePath = tablePath;
        this._toneSandhiRule = new ReadingAidToneSandhiRule(toneReader);
    }

    async loadTableAsync(): Promise<ReadingAidZhWordMatcher> {
        const response = await fetch(this._tablePath);
        if (!response.ok) {
            throw new ReadingAidTableLoadException(this._tablePath);
        }
        return ReadingAidZhWordMatcher.createFromMapText(await response.text());
    }

    receiveTable(table: ReadingAidZhWordMatcher): void {
        this._matcher = table;
    }

    /** Whether a table was received, so the Finder knows words and readings. */
    get hasTable(): boolean {
        return this._matcher !== null;
    }

    /**
     * One group per Han character that has a reading, in text order, its
     * display-ready reading standing over that character. None before a table
     * was received.
     */
    findReadingGroups(text: string, isToneSandhiOn: boolean): ReadingAidReadingGroupEntity[] {
        if (this._matcher === null) {
            return [];
        }
        const matcher = this._matcher;
        const { syllables, metas } = matcher.match(text);
        // Runs only while the sandhi is on, so a reader who turns it off sees the
        // citation (本調) readings the table stores.
        if (isToneSandhiOn) {
            this._toneSandhiRule.apply(
                text,
                syllables,
                metas,
                (char) => matcher.findCitationSyllable(char),
            );
        }
        const groups: ReadingAidReadingGroupEntity[] = [];
        for (let i = 0; i < text.length; i += 1) {
            const reading = this._convertToDisplay(syllables[i]);
            if (reading !== '' && READING_AID_HAN_PATTERN.test(text[i])) {
                groups.push(new ReadingAidReadingGroupEntity(
                    [new ReadingAidReadingEntity(i, 1, reading)],
                    null,
                ));
            }
        }
        return groups;
    }

    /**
     * The word of the table containing the character at [offset], for
     * tap-to-lookup; null when there is none or no table was received.
     */
    findToken(text: string, offset: number): ReadingAidZhWordMatchEntity | null {
        return this._matcher?.findToken(text, offset) ?? null;
    }

    /** Turns one stored syllable into the form drawn beside the character. */
    protected abstract _convertToDisplay(syllable: string): string;
}
