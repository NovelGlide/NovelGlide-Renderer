import { ReadingAidReadingEntity } from '../../entities/ReadingAidReadingEntity';
import type { ReadingAidDictionaryRepository } from '../../repositories/ReadingAidDictionaryRepository';
import { ReadingAidReadingGroupEntity } from '../../entities/ReadingAidReadingGroupEntity';
import { READING_AID_HAN_PATTERN } from '../../entities/ReadingAidScriptPattern';
import type { ReadingAidZhTableEntity } from '../../entities/ReadingAidZhTableEntity';
import { ReadingAidZhVariantTableEntity } from '../../entities/ReadingAidZhVariantTableEntity';
import type { ReadingAidZhWordMatchEntity } from '../../entities/ReadingAidZhWordMatchEntity';
import type { ReadingAidPinyinToneReader } from './ReadingAidPinyinToneReader';
import type { ReadingAidToneSandhiRule } from './ReadingAidToneSandhiRule';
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
 * The readings of Chinese text in one notation: load a reading table and the
 * one that adds to it through the dictionary repository, match text against
 * them, apply the 一/不 tone sandhi and give one group of one reading per Han
 * character that has a reading. The container builds two, the zhuyin Finder and
 * the pinyin Finder, which differ in which tables they load ([_tablePaths], the
 * main one first) and in how it writes tone and how a stored syllable is shown
 * ([_toneReader]). The zhuyin Finder also loads the variant characters
 * ([_variantTablePaths]); the pinyin Finder has none, so a simplified book
 * reads its characters as they are.
 *
 * It keeps the table it loaded; a load that fails rejects, and
 * `ReadingAidService` keeps the outcome of each Finder's one load.
 */
export class ReadingAidZhReadingFinder {
    private _table: ReadingAidZhTableEntity | null = null;

    private _variants = new ReadingAidZhVariantTableEntity(new Map());

    constructor(
        private readonly _readingAidDictionaryRepository: ReadingAidDictionaryRepository,
        private readonly _readingAidZhWordMatcher: ReadingAidZhWordMatcher,
        private readonly _readingAidZhVariantMapper: ReadingAidZhVariantMapper,
        private readonly _readingAidToneSandhiRule: ReadingAidToneSandhiRule,
        private readonly _toneReader: ReadingAidPinyinToneReader | ReadingAidZhuyinToneReader,
        private readonly _tablePaths: readonly string[],
        private readonly _variantTablePaths: readonly string[],
    ) {}

    /** Downloads the tables and keeps them; rejects when the main reading table fails. */
    async loadTableAsync(): Promise<void> {
        const [mainPath, ...extraPaths] = this._tablePaths;
        const [mainText, extraTexts, variantTexts] = await Promise.all([
            this._readingAidDictionaryRepository.loadZhTableTextAsync(mainPath),
            this._loadOptionalTextsAsync(extraPaths),
            this._loadOptionalTextsAsync(this._variantTablePaths),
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
        const { syllables, metas } = this._readingAidZhWordMatcher
            .match(table, this._variants, text);
        // Runs only while the sandhi is on, so a reader who turns it off sees the
        // citation (本調) readings the table stores.
        if (isToneSandhiOn) {
            this._readingAidToneSandhiRule.applyToneSandhi(
                this._toneReader,
                text,
                syllables,
                metas,
                (char) => this._readingAidZhWordMatcher.findCitationSyllable(table, char),
            );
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
