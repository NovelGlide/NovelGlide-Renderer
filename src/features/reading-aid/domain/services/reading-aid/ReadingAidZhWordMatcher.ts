import { NUMBER_SET } from './ReadingAidToneSandhiRule';
import { ReadingAidToneSandhiEntity } from '../../entities/ReadingAidToneSandhiEntity';
import { ReadingAidZhSyllablesEntity } from '../../entities/ReadingAidZhSyllablesEntity';
import { ReadingAidZhWordMatchEntity } from '../../entities/ReadingAidZhWordMatchEntity';
import { ReadingAidBookWordEntity } from '../../entities/ReadingAidBookWordEntity';
import { READING_AID_HAN_PATTERN } from '../../entities/ReadingAidScriptPattern';
import { ReadingAidZhTableEntity } from '../../entities/ReadingAidZhTableEntity';
import type { ReadingAidZhVariantTableEntity } from '../../entities/ReadingAidZhVariantTableEntity';
import type { ReadingAidZhVariantMapper } from './ReadingAidZhVariantMapper';

/**
 * A character that can be part of a word, by its first UTF-16 unit: a Han one,
 * of two units too (planes 2 and 3), and no emoji (plane 1).
 */
const WORD_START_PATTERN = /[\u3400-\uD7FF\uD840-\uD8BF\uE000-\uFAFF]/;

/** How many words on each side of a tapped one go with it, to find a longer word in. */
export const NEIGHBOR_WORD_COUNT = 7;

/**
 * Longest-word matching of Chinese text against one reading table, shared by
 * the zhuyin and the pinyin Finder. It reads the table in the form the file
 * stores it:
 *
 *   • 台灣 readings from 教育部 (`dict/taiwan_reading_map.txt`, generated outside
 *     this repo): `surface\t本調[\t讀音]`, each 注音 per
 *     character joined by a single ASCII space, 輕聲 as a LEADING ˙ (e.g.
 *     `˙ㄌㄜ`). col1 (本調) is the citation reading; the optional col2 (讀音) is a
 *     成語典 idiom's read-aloud (變調) form, kept in the table's `readAloud`: its presence
 *     marks the idiom authoritative, so when sandhi is on it is emitted verbatim
 *     and the generic 一/不 rule is skipped.
 *   • 大陸 readings from CC-CEDICT (`dict/zhuyin_reading_map.txt`, generated outside
 *     this repo): `surface\t<pinyin>` with the tone as a trailing
 *     digit (lowercase, ü, 輕聲 as 5, e.g. `hang2`).
 *
 * In both tables single-character lines are per-character defaults;
 * multi-character lines are word entries (the 台灣 table keeps every 簡編本 word
 * as a segmentation anchor — un-pruned — so the matching can split 系統｜一致;
 * the 大陸 table keeps the pruned polyphonic-disambiguating set).
 *
 * `match` does forward-maximum-matching (FMM): at each Han position it takes
 * the longest table key that prefixes the remaining text, giving that word's
 * per-character syllables; characters with no word match fall back to their
 * default. At each length it takes the book's own spelling first, then the
 * spellings in standard characters (`ReadingAidZhVariantMapper`), so 什麽 is
 * read as 什麼. A character of two UTF-16 units (𠮟) is matched like a word: its
 * syllable stands on the first unit. The matcher knows nothing of the notation: a Finder turns the
 * stored syllables into what is drawn. It keeps no table: a Finder keeps the
 * one parsed for it and hands it to each call.
 *
 * `applyWordReadings` takes a second table, in the 台灣 form without col2
 * (`dict/taiwan_word_readings.txt`): longer words the first one lacks, which
 * change readings after the match and never how the text is cut.
 */
export class ReadingAidZhWordMatcher {
    constructor(private readonly _readingAidZhVariantMapper: ReadingAidZhVariantMapper) {}

    /**
     * Parse the table text (skips `#` header lines) into a table. Lines are
     * `surface\t本調[\t讀音]`; the optional 3rd field (成語典 read-aloud) goes to
     * its `readAloud`. A malformed line (no tab / empty surface or 本調) is
     * recoverable — `console.warn` and skip it; a malformed col2 (wrong syllable
     * count, or a stray extra tab) is dropped to the generic rule.
     */
    parseTable(text: string): ReadingAidZhTableEntity {
        const readings = new Map<string, string>();
        const readAloud = new Map<string, string>();
        for (const line of text.split('\n')) {
            // Skip blank and `#` header lines; only data lines are parsed.
            if (line !== '' && !line.startsWith('#')) {
                this._parseMapLine(line, readings, readAloud);
            }
        }
        return this.buildTable(readings, readAloud);
    }

    /**
     * The table of [readings] (citation syllables by surface) and [readAloud]
     * (成語典 read-aloud syllables by surface), with every start of a surface.
     */
    buildTable(
        readings: ReadonlyMap<string, string>,
        readAloud: ReadonlyMap<string, string> = new Map(),
    ): ReadingAidZhTableEntity {
        const prefixes = new Set<string>();
        for (const surface of readings.keys()) {
            // From the longest down: when one is there, so are the shorter ones.
            let prefix = surface;
            while (prefix !== '' && !prefixes.has(prefix)) {
                prefixes.add(prefix);
                prefix = prefix.slice(0, -1);
            }
        }
        return new ReadingAidZhTableEntity(readings, readAloud, prefixes);
    }

    private _parseMapLine(
        line: string,
        readings: Map<string, string>,
        readAloud: Map<string, string>,
    ): void {
        // Tab-split into ≤3 fields; col1 is the citation reading.
        const fields = line.split('\t');
        const surface = fields[0];
        const benDiao = fields[1];
        if (surface === '' || benDiao === undefined || benDiao === '') {
            // Malformed entry (no tab / empty surface or 本調) — recover by skipping.
            // The line is committed-map data (never EPUB text); slice bounds the log.
            console.warn(`[ReadingAidZhWordMatcher] malformed reading-map line skipped: ${line.slice(0, 20)}`);
            return;
        }
        readings.set(surface, benDiao);
        this._parseReadAloud(fields, surface, readAloud);
    }

    /**
     * col2 read-aloud (成語典 idiom): keep only when well-formed —
     * exactly 3 fields and one syllable per surface char (the 1:1
     * invariant). A malformed col2 is dropped so the char falls back
     * to the generic 一/不 rule, never to a misaligned reading.
     */
    private _parseReadAloud(
        fields: string[],
        surface: string,
        readAloud: Map<string, string>,
    ): void {
        const variant = fields[2];
        if (variant === undefined || variant === '') {
            return;
        }
        if (fields.length === 3 && variant.split(' ').length === surface.length) {
            readAloud.set(surface, variant);
        } else {
            // Names the surface (a trusted committed-map key, never EPUB
            // text) so a format drift is diagnosable in production logs.
            console.warn(`[ReadingAidZhWordMatcher] malformed read-aloud (col2) dropped for ${surface}`);
        }
    }

    /**
     * The stored syllable of each UTF-16 unit of [text], index-aligned 1:1 with
     * it (`''` for a non-Han or unknown character, and for the second unit of one
     * that has two), and the context of each unit the 一/不 sandhi needs, with the
     * text as its standard characters spell it.
     */
    match(
        table: ReadingAidZhTableEntity,
        variants: ReadingAidZhVariantTableEntity,
        text: string,
    ): ReadingAidZhSyllablesEntity {
        const syllables: string[] = [];
        const metas: ReadingAidToneSandhiEntity[] = [];
        let standardText = '';
        let i = 0;

        while (i < text.length) {
            const spelling = this._findMatchedSpelling(table, variants, text, i);
            if (spelling === '') {
                // Non-Han or unknown char: empty entry, advance one
                // unit so syllables + metas stay index-aligned 1:1 with the input.
                syllables.push('');
                metas.push(new ReadingAidToneSandhiEntity(0, false, false, undefined));
                standardText += text[i];
                i += 1;
            } else {
                this._pushWord(table, spelling, syllables, metas);
                standardText += spelling;
                i += spelling.length;
            }
        }
        return new ReadingAidZhSyllablesEntity(syllables, metas, standardText);
    }

    /**
     * Rewrites [syllables] in place, one per UTF-16 unit of [text], with [metas]
     * the per-unit context of the match, where neighbouring matched words
     * together make a word of [wordTable], the longest one first: 嘮｜嘮｜叨｜叨 is
     * read as 嘮嘮叨叨. How the text is cut stays as it is, so a word of
     * [wordTable] is never found across a cut. The read-aloud form of an idiom
     * inside such a word is dropped from [metas], or it would replace the
     * word's reading again.
     */
    applyWordReadings(
        wordTable: ReadingAidZhTableEntity,
        text: string,
        syllables: string[],
        metas: ReadingAidToneSandhiEntity[],
    ): void {
        let start = 0;
        while (start < text.length) {
            // The end of the first matched word, then of the longest word found from its start.
            let end = this._findWordEnd(metas, start);
            let next = end;
            let reading: string[] = [];
            while (next < text.length && wordTable.prefixes.has(text.slice(start, next))) {
                next = this._findWordEnd(metas, next);
                const found = wordTable.readings.get(text.slice(start, next))?.split(' ');
                if (found?.length === next - start) {
                    end = next;
                    reading = found;
                }
            }
            for (const [index, syllable] of reading.entries()) {
                const { matchLen, isWordFinal, isNumberWord } = metas[start + index];
                syllables[start + index] = syllable;
                metas[start + index] = new ReadingAidToneSandhiEntity(
                    matchLen, isWordFinal, isNumberWord, undefined,
                );
            }
            start = end;
        }
    }

    /** The end of the matched word that starts at [start]; an unmatched unit is one by itself. */
    private _findWordEnd(metas: ReadingAidToneSandhiEntity[], start: number): number {
        return start + Math.max(metas[start].matchLen, 1);
    }

    /** The citation (single-character) syllable of [char]; `''` when [table] has none. */
    findCitationSyllable(table: ReadingAidZhTableEntity, char: string): string {
        return table.readings.get(char) ?? '';
    }

    /**
     * The standard spellings [word], a word `findToken` gave, is looked up by
     * (什麽: 什麼; 机: 几, 機); none when it is looked up as the book spells it.
     * A lone variant whose standard characters [table] has no reading for still
     * gives them (蚦: 蚺): a dictionary may have them.
     */
    listStandardForms(
        table: ReadingAidZhTableEntity,
        variants: ReadingAidZhVariantTableEntity,
        word: string,
    ): string[] {
        if (this._isReadAsSpelled(table, word)) {
            return [];
        }
        const standardKeys = this._listStandardKeys(table, variants, word);
        return standardKeys.length === 0 && word.length === 1
            ? this._readingAidZhVariantMapper.listCharSpellings(variants, word).slice(1)
            : standardKeys;
    }

    /** Whether [table] reads [word] in the spelling of the book, before any standard one. */
    private _isReadAsSpelled(table: ReadingAidZhTableEntity, word: string): boolean {
        return table.readings.has(word) && !this._readingAidZhVariantMapper.isReadAsStandard(word);
    }

    /** The spellings of [word] in standard characters that [table] has. */
    private _listStandardKeys(
        table: ReadingAidZhTableEntity,
        variants: ReadingAidZhVariantTableEntity,
        word: string,
    ): string[] {
        let spellings = [''];
        for (const char of word.split('')) {
            spellings = this._extendSpellings(table, variants, spellings, char);
        }
        return spellings.filter((spelling) => spelling !== word && table.readings.has(spelling));
    }

    /**
     * [spellings], each followed by what [char] can be spelled as, those that
     * start a surface of [table]; the book's own spelling stays first. Dropping
     * the rest at each character keeps the list short, however many variants a
     * line has.
     */
    private _extendSpellings(
        table: ReadingAidZhTableEntity,
        variants: ReadingAidZhVariantTableEntity,
        spellings: string[],
        char: string,
    ): string[] {
        const chars = this._readingAidZhVariantMapper.listCharSpellings(variants, char);
        return spellings
            .flatMap((spelling) => chars.map((each) => spelling + each))
            .filter((spelling) => table.prefixes.has(spelling));
    }

    /**
     * The longest table key that prefixes `text[i:]`, as the table spells it,
     * down to the single-char default; as long as the text it matches. `''` for
     * a non-Han or for a Han char with no entry.
     */
    private _findMatchedSpelling(
        table: ReadingAidZhTableEntity,
        variants: ReadingAidZhVariantTableEntity,
        text: string,
        i: number,
    ): string {
        if (!READING_AID_HAN_PATTERN.test(text[i])) {
            return '';
        }
        let longest: string | undefined;
        let spellings = this._extendSpellings(table, variants, [''], text[i]);
        for (let end = i + 1; end < text.length && spellings.length > 0; end += 1) {
            spellings = this._extendSpellings(table, variants, spellings, text[end]);
            longest = spellings.find((spelling) => table.readings.has(spelling)) ?? longest;
        }
        return longest ?? this._findCharSpelling(table, variants, text[i]);
    }

    /**
     * The table key [char] is read by when no word covers it: itself, else the
     * first of its standard characters that has a reading. `''` when none has.
     */
    private _findCharSpelling(
        table: ReadingAidZhTableEntity,
        variants: ReadingAidZhVariantTableEntity,
        char: string,
    ): string {
        const standardKeys = this._isReadAsSpelled(table, char)
            ? []
            : this._listStandardKeys(table, variants, char);
        return standardKeys[0] ?? (table.readings.has(char) ? char : '');
    }

    /**
     * One STORED syllable per char of the matched [surface], a key of the table
     * (1:1 by construction),
     * plus the per-char sandhi context: the word span, whether the whole word is a
     * number word, and this char's 成語典 read-aloud syllable when present.
     */
    private _pushWord(
        table: ReadingAidZhTableEntity,
        surface: string,
        syllables: string[],
        metas: ReadingAidToneSandhiEntity[],
    ): void {
        const matchLen = surface.length;
        const wordSyllables = table.readings.get(surface)!.split(' ');
        const isNumberWord = [...surface].every((c) => NUMBER_SET.has(c));
        const variantSyllables = table.readAloud.get(surface)?.split(' ');
        for (let k = 0; k < matchLen; k += 1) {
            syllables.push(wordSyllables[k] ?? '');
            metas.push(new ReadingAidToneSandhiEntity(
                matchLen,
                k === matchLen - 1,
                isNumberWord,
                variantSyllables?.[k],
            ));
        }
    }

    /**
     * The forward-maximum-matching WORD containing the character at `offset`,
     * for tap-to-lookup word segmentation (whole-word lookup). Read-only: reuses the
     * table's `readings` + `prefixes` — the same FMM data `match` walks —
     * WITHOUT touching the reading path. Walks tokens from the start of `text`
     * exactly as `match` does (a Han run takes the longest table key;
     * everything else advances one code unit) up to the token whose span covers
     * `offset`, and returns it with its neighbours, up to
     * `NEIGHBOR_WORD_COUNT` on each side, none past a character that is
     * not Han (punctuation, a letter, a space).
     *
     * Returns `null` when `offset` is out of range or not on a Han character
     * (the caller resolves kana via kuromoji and ignores other taps). A Han
     * character with no table entry resolves to itself: a single Han char is
     * still a valid dictionary headword.
     */
    findToken(
        table: ReadingAidZhTableEntity,
        variants: ReadingAidZhVariantTableEntity,
        text: string,
        offset: number,
    ): ReadingAidZhWordMatchEntity | null {
        // Tap check: only a Han character resolves to a Chinese word.
        // `charAt` is '' out of range, which is no Han character.
        if (!READING_AID_HAN_PATTERN.test(text.charAt(offset))) {
            return null;
        }

        // FMM from the start, token by token — the same longest-prefix walk
        // `match` uses, so word boundaries match what the overlay segments.
        // [starts] are those of the tokens a longer word can hold, up to the tapped one.
        const starts: number[] = [];
        let i = 0;
        while (i <= offset) {
            if (WORD_START_PATTERN.test(text[i])) {
                starts.push(i);
            } else {
                starts.length = 0;
            }
            i += this._measureToken(table, variants, text, i);
        }
        if (starts.length === 0) {
            return null;
        }
        const nearStarts = starts.slice(-1 - NEIGHBOR_WORD_COUNT);
        const tappedIndex = nearStarts.length - 1;
        while (nearStarts.length <= tappedIndex + NEIGHBOR_WORD_COUNT
            && WORD_START_PATTERN.test(text.charAt(i))) {
            nearStarts.push(i);
            i += this._measureToken(table, variants, text, i);
        }
        const words = nearStarts.map((start, index) => {
            const word = text.slice(start, nearStarts[index + 1] ?? i);
            return new ReadingAidBookWordEntity(
                start,
                word,
                this.listStandardForms(table, variants, word),
            );
        });
        return new ReadingAidZhWordMatchEntity(words, tappedIndex);
    }

    /**
     * How long the token at [i] is: a character with no table entry (no
     * spelling) is a token of its own.
     */
    private _measureToken(
        table: ReadingAidZhTableEntity,
        variants: ReadingAidZhVariantTableEntity,
        text: string,
        i: number,
    ): number {
        return this._findMatchedSpelling(table, variants, text, i).length
            || String.fromCodePoint(text.codePointAt(i) ?? 0).length;
    }
}
