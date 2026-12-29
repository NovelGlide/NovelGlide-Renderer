import { ReadingAidReadingEntity } from '../../entities/ReadingAidReadingEntity';
import type { ReadingAidDictionaryRepository } from '../../repositories/ReadingAidDictionaryRepository';
import { ReadingAidReadingGroupEntity } from '../../entities/ReadingAidReadingGroupEntity';
import { READING_AID_HAN_PATTERN } from '../../entities/ReadingAidScriptPattern';
import { ReadingAidZhContextTableEntity } from '../../entities/ReadingAidZhContextTableEntity';
import type { ReadingAidToneSandhiEntity } from '../../entities/ReadingAidToneSandhiEntity';
import type { ReadingAidZhSyllablesEntity } from '../../entities/ReadingAidZhSyllablesEntity';
import { ReadingAidZhTableEntity } from '../../entities/ReadingAidZhTableEntity';
import { ReadingAidZhVariantTableEntity } from '../../entities/ReadingAidZhVariantTableEntity';
import type { ReadingAidZhWordMatchEntity } from '../../entities/ReadingAidZhWordMatchEntity';
import type { ReadingAidPinyinToneReader } from './ReadingAidPinyinToneReader';
import type { ReadingAidToneSandhiRule } from './ReadingAidToneSandhiRule';
import type { ReadingAidZhContextRule } from './ReadingAidZhContextRule';
import type { ReadingAidZhVariantMapper } from './ReadingAidZhVariantMapper';
import type { ReadingAidZhWordMatcher } from './ReadingAidZhWordMatcher';
import type { ReadingAidZhuyinToneReader } from './ReadingAidZhuyinToneReader';

/**
 * The 教育部 table, whose readings are 台灣 注音, drawn to the right of the
 * character, and the table of the characters it lacks: the zhuyin Finder loads
 * them.
 */
export const READING_AID_ZHUYIN_TABLE_PATHS: readonly string[] = [
    'dict/taiwan_reading_map.txt', 'dict/taiwan_extra_reading_map.txt',
];

/**
 * The CC-CEDICT table, whose readings are 大陸 漢語拼音, drawn above the
 * character, and the table of the characters it lacks: the pinyin Finder loads
 * them.
 */
export const READING_AID_PINYIN_TABLE_PATHS: readonly string[] = [
    'dict/zhuyin_reading_map.txt', 'dict/pinyin_extra_reading_map.txt',
];

/**
 * The variant characters (異體字) and the standard ones they stand for, from
 * 教育部, and the table of those it lacks (着: 著): the zhuyin Finder loads them,
 * because its tables read few variants.
 */
export const READING_AID_VARIANT_TABLE_PATHS: readonly string[] = [
    'dict/taiwan_variant_map.txt', 'dict/taiwan_extra_variant_map.txt',
];

/**
 * The rules that pick a reading from the text around a word, written for the
 * readings and the words of the 教育部 table: the zhuyin Finder loads them.
 */
export const READING_AID_CONTEXT_TABLE_PATH = 'dict/taiwan_context_rules.txt';

/**
 * The words the 教育部 table does not list and would read another way than the
 * dictionary, each made of words the table cuts the text into: the zhuyin
 * Finder loads them.
 */
export const READING_AID_WORD_TABLE_PATH = 'dict/taiwan_word_readings.txt';

/**
 * The readings of Chinese text in one notation: load a reading table and the
 * one that adds to it through the dictionary repository, match text against
 * them, pick the readings the text around a word decides, then those of the
 * longer words the matched ones make, apply the 一/不 tone sandhi and give one
 * group of one reading per Han character that has a reading. The container
 * builds two, the zhuyin Finder and the pinyin Finder, which differ in which
 * tables they load ([_tablePaths], the main one first), in how it writes tone
 * and how a stored syllable is shown ([_toneReader]), and in whether the text
 * around a word and the longer word it is part of change its reading
 * ([_contextTablePath] and [_wordTablePath], null for the pinyin Finder). The
 * zhuyin Finder also loads the variant characters ([_variantTablePaths]); the
 * pinyin Finder has none, so a simplified book reads its characters as they are.
 *
 * It keeps the table it loaded; a load that fails rejects, and
 * `ReadingAidService` keeps the outcome of each Finder's one load.
 */
export class ReadingAidZhReadingFinder {
    private _table: ReadingAidZhTableEntity | null = null;

    private _variants = new ReadingAidZhVariantTableEntity(new Map());

    private _contextTable = new ReadingAidZhContextTableEntity(new Map());

    private _wordTable = new ReadingAidZhTableEntity(new Map(), new Map(), new Set());

    constructor(
        private readonly _readingAidDictionaryRepository: ReadingAidDictionaryRepository,
        private readonly _readingAidZhWordMatcher: ReadingAidZhWordMatcher,
        private readonly _readingAidZhVariantMapper: ReadingAidZhVariantMapper,
        private readonly _readingAidZhContextRule: ReadingAidZhContextRule,
        private readonly _readingAidToneSandhiRule: ReadingAidToneSandhiRule,
        private readonly _toneReader: ReadingAidPinyinToneReader | ReadingAidZhuyinToneReader,
        private readonly _tablePaths: readonly string[],
        private readonly _variantTablePaths: readonly string[],
        private readonly _contextTablePath: string | null,
        private readonly _wordTablePath: string | null,
    ) {}

    /**
     * Downloads the tables, the context rules and the longer words and keeps
     * them; rejects when the main reading table fails.
     */
    async loadTableAsync(): Promise<void> {
        const [mainPath, ...extraPaths] = this._tablePaths;
        const [mainText, extraTexts, variantTexts] = await Promise.all([
            this._readingAidDictionaryRepository.loadZhTableTextAsync(mainPath),
            this._loadOptionalTextsAsync(extraPaths),
            this._loadOptionalTextsAsync(this._variantTablePaths),
            this._loadContextTableAsync(),
            this._loadWordTableAsync(),
        ]);
        // The last line of a surface counts, so the main table comes last.
        this._table = this._readingAidZhWordMatcher.parseTable([...extraTexts, mainText].join('\n'));
        if (this._variantTablePaths.length > 0) {
            this._variants = this._readingAidZhVariantMapper
                .parseVariants(variantTexts.reverse().join('\n'));
        }
    }

    /**
     * Downloads the tables at [paths], '' for one that fails: the main table
     * still reads every standard character, and the mapper knows variants of
     * its own.
     */
    private async _loadOptionalTextsAsync(paths: readonly string[]): Promise<string[]> {
        return Promise.all(paths.map(async (path) => {
            try {
                return await this._readingAidDictionaryRepository.loadZhTableTextAsync(path);
            } catch {
                console.error(`[ReadingAidZhReadingFinder] load of ${path} failed; some characters have no reading`);
                return '';
            }
        }));
    }

    /** Downloads the context rules; without them each word keeps the reading of the table. */
    private async _loadContextTableAsync(): Promise<void> {
        if (this._contextTablePath === null) {
            return;
        }
        try {
            const text = await this._readingAidDictionaryRepository
                .loadZhTableTextAsync(this._contextTablePath);
            this._contextTable = this._readingAidZhContextRule.parseRules(text);
        } catch {
            console.error('[ReadingAidZhReadingFinder] context rule load failed; polyphones keep the reading of the table');
        }
    }

    /** Downloads the longer words; without them each is read by the words of the table. */
    private async _loadWordTableAsync(): Promise<void> {
        if (this._wordTablePath === null) {
            return;
        }
        try {
            const text = await this._readingAidDictionaryRepository
                .loadZhTableTextAsync(this._wordTablePath);
            this._wordTable = this._readingAidZhWordMatcher.parseTable(text);
        } catch {
            console.error('[ReadingAidZhReadingFinder] word reading load failed; longer words keep the readings of the table');
        }
    }

    /** Whether a table was loaded, so the Finder knows words and readings. */
    get hasTable(): boolean {
        return this._table !== null;
    }

    /**
     * One group per Han character that has a reading, in text order, its
     * display-ready reading standing over that character (two UTF-16 units
     * for 𠮟), offsets counted
     * from the start of [text]. None before a table was loaded.
     */
    findReadingGroups(text: string, isToneSandhiOn: boolean): ReadingAidReadingGroupEntity[] {
        const table = this._table;
        if (table === null) {
            return [];
        }
        const { syllables, metas } = this._matchInContext(table, text);
        // Runs only while the sandhi is on, so a reader who turns it off sees the
        // citation (本調) readings the table stores.
        if (isToneSandhiOn) {
            this._applyToneSandhi(table, text, syllables, metas);
        }
        const groups: ReadingAidReadingGroupEntity[] = [];
        for (let i = 0; i < text.length; i += 1) {
            const reading = this._toneReader.convertToDisplay(syllables[i]);
            if (reading !== '' && READING_AID_HAN_PATTERN.test(text[i])) {
                groups.push(new ReadingAidReadingGroupEntity(
                    [new ReadingAidReadingEntity(
                        i, String.fromCodePoint(text.codePointAt(i) ?? 0).length, reading,
                    )],
                    null,
                ));
            }
        }
        return groups;
    }

    /**
     * The display-ready reading of each UTF-16 unit of the word that starts at
     * [start] of [text] and is [length] units long, `''` where a unit has none:
     * the reading the text around the word gives it, with the tone sandhi the
     * word has by itself (a tapped 不 is ㄅㄨˋ, whatever follows it). None
     * before a table was loaded.
     */
    findWordReadings(text: string, start: number, length: number): string[] {
        const table = this._table;
        if (table === null) {
            return [];
        }
        const end = start + length;
        const matched = this._matchInContext(table, text);
        const syllables = matched.syllables.slice(start, end);
        this._applyToneSandhi(
            table, text.slice(start, end), syllables, matched.metas.slice(start, end),
        );
        return syllables.map((syllable) => this._toneReader.convertToDisplay(syllable));
    }

    /**
     * The syllables of [text], those the text around a word decides picked, and
     * over them those of the longer words: a word the dictionary lists is read
     * as the dictionary reads it, whatever a rule says of its parts. Both see
     * standard characters only, so 爲了 is read as 為了 is.
     */
    private _matchInContext(
        table: ReadingAidZhTableEntity,
        text: string,
    ): ReadingAidZhSyllablesEntity {
        const matched = this._readingAidZhWordMatcher.match(table, this._variants, text);
        this._readingAidZhContextRule.applyContextReadings(
            this._contextTable, matched.standardText, matched.syllables, matched.metas,
        );
        this._readingAidZhWordMatcher.applyWordReadings(
            this._wordTable, matched.standardText, matched.syllables, matched.metas,
        );
        return matched;
    }

    private _applyToneSandhi(
        table: ReadingAidZhTableEntity,
        text: string,
        syllables: string[],
        metas: ReadingAidToneSandhiEntity[],
    ): void {
        this._readingAidToneSandhiRule.applyToneSandhi(
            this._toneReader,
            text,
            syllables,
            metas,
            (char) => this._readingAidZhWordMatcher.findCitationSyllable(table, char),
        );
    }

    /**
     * The word of the table containing the character at [offset], for
     * tap-to-lookup; null when there is none or no table was loaded.
     */
    findToken(text: string, offset: number): ReadingAidZhWordMatchEntity | null {
        if (this._table === null) {
            return null;
        }
        return this._readingAidZhWordMatcher.findToken(this._table, this._variants, text, offset);
    }

    /**
     * The standard spellings [word], a word `findToken` gave, is looked up by
     * (什麽: 什麼; 机: 几, 機); none when the book already spells it so.
     */
    listStandardForms(word: string): string[] {
        return this._table === null
            ? []
            : this._readingAidZhWordMatcher.listStandardForms(this._table, this._variants, word);
    }

    /** The characters [word] also stands for (鈔: 抄); none in a table without variants. */
    listInterchangeForms(word: string): string[] {
        return this._variantTablePaths.length === 0
            ? []
            : this._readingAidZhVariantMapper.listInterchangeForms(word);
    }
}
