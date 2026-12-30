import type { ReadingAidToneSandhiEntity } from '../../entities/ReadingAidToneSandhiEntity';
import { ReadingAidZhContextRuleEntity } from '../../entities/ReadingAidZhContextRuleEntity';
import { ReadingAidZhContextTableEntity } from '../../entities/ReadingAidZhContextTableEntity';

/** How many characters on each side of a word a rule sees. */
const CONTEXT_LENGTH = 3;

/** What the reading column holds when the word keeps the reading it has. */
const KEPT_READING = '-';

/**
 * Picks the reading of a word from the text around it, by the rules of a
 * file: 換行 is ㄏㄤˊ where the reading table's 行 is ㄒㄧㄥˊ. It knows no
 * character itself, so a new reading is a new line of the file. It keeps no
 * table: a Finder keeps the one parsed for it and hands it to each call.
 */
export class ReadingAidZhContextRule {
    /**
     * Parses the rule file, whose header says what its columns hold. A
     * malformed line is skipped with a warning.
     */
    parseRules(text: string): ReadingAidZhContextTableEntity {
        const rulesByWord = new Map<string, ReadingAidZhContextRuleEntity[]>();
        for (const line of text.split('\n')) {
            if (line !== '' && !line.startsWith('#')) {
                this._parseRuleLine(line, rulesByWord);
            }
        }
        return new ReadingAidZhContextTableEntity(rulesByWord);
    }

    private _parseRuleLine(
        line: string,
        rulesByWord: Map<string, ReadingAidZhContextRuleEntity[]>,
    ): void {
        const [word, before, after, reading] = line.split('\t');
        const readings = reading === KEPT_READING ? [] : (reading ?? '').split(' ');
        const isWellFormed = word !== '' && !readings.includes('') && readings.length <= word.length;
        const rule = isWellFormed ? this._createRule(before, after, readings) : null;
        if (rule === null) {
            console.warn(`[ReadingAidZhContextRule] malformed rule skipped: ${line.slice(0, 20)}`);
            return;
        }
        rulesByWord.set(word, [...(rulesByWord.get(word) ?? []), rule]);
    }

    /** The rule of these columns; null when a pattern is not a regular expression. */
    private _createRule(
        before: string,
        after: string,
        readings: readonly string[],
    ): ReadingAidZhContextRuleEntity | null {
        try {
            return new ReadingAidZhContextRuleEntity(
                new RegExp(`(?:${before})$`, 'u'),
                new RegExp(`^(?:${after})`, 'u'),
                readings,
            );
        } catch {
            return null;
        }
    }

    /**
     * Rewrites [syllables] in place, one per UTF-16 unit of [text], with
     * [metas] the per-unit context of the match, for each matched word [table]
     * has rules for: its last characters take the readings of the first rule
     * that holds. A character inside a longer matched word keeps the reading
     * that word gave it, and so does a word that is the whole text, which has
     * no context.
     */
    applyContextReadings(
        table: ReadingAidZhContextTableEntity,
        text: string,
        syllables: string[],
        metas: ReadingAidToneSandhiEntity[],
    ): void {
        let start = 0;
        while (start < text.length) {
            // An unmatched unit has no word: length 0.
            const end = start + Math.max(metas[start].matchLen, 1);
            const rules = table.rulesByWord.get(text.slice(start, end));
            if (rules !== undefined && end - start < text.length) {
                const before = text.slice(Math.max(0, start - CONTEXT_LENGTH), start);
                const after = text.slice(end, end + CONTEXT_LENGTH);
                const rule = rules.find(
                    (candidate) => candidate.before.test(before) && candidate.after.test(after),
                );
                const readings = rule?.readings ?? [];
                syllables.splice(end - readings.length, readings.length, ...readings);
            }
            start = end;
        }
    }
}
