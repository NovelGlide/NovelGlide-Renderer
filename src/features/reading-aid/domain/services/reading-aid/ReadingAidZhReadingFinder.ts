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
 * character: the zhuyin Finder loads it.
 */
export const READING_AID_ZHUYIN_TABLE_PATH = 'dict/taiwan_reading_map.txt';

/**
 * The CC-CEDICT table, whose readings are 大陸 漢語拼音, drawn above the
 * character: the pinyin Finder loads it.
 */
export const READING_AID_PINYIN_TABLE_PATH = 'dict/zhuyin_reading_map.txt';

/**
 * The variant characters (異體字) and the standard ones they stand for, from
 * 教育部: the zhuyin Finder loads it, because its table reads few variants.
 */
export const READING_AID_VARIANT_TABLE_PATH = 'dict/taiwan_variant_map.txt';

/**
 * The readings of Chinese text in one notation: load one reading table
 * through the dictionary repository, match text against it, apply the 一/不
 * tone sandhi and give one group of one reading per Han character that has a
 * reading. The container builds two, the zhuyin Finder and the pinyin Finder,
 * which differ in which table they load ([_tablePath]) and in how it writes
 * tone and how a stored syllable is shown ([_toneReader]). The zhuyin Finder also loads
 * the variant characters ([_variantTablePath]); the pinyin Finder has none, so
 * a simplified book reads its characters as they are.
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
        private readonly _tablePath: string,
        private readonly _variantTablePath: string | null,
    ) {}

    /** Downloads the table and the variants and keeps them; rejects when the table fails. */
    async loadTableAsync(): Promise<void> {
        const [text] = await Promise.all([
            this._readingAidDictionaryRepository.loadZhTableTextAsync(this._tablePath),
            this._loadVariantsAsync(),
        ]);
        this._table = this._readingAidZhWordMatcher.parseTable(text);
    }

    /**
     * Downloads the variants. When that fails, the table still reads every
     * standard character, and the variants the mapper itself knows.
     */
    private async _loadVariantsAsync(): Promise<void> {
        if (this._variantTablePath === null) {
            return;
        }
        let text = '';
        try {
            text = await this._readingAidDictionaryRepository
                .loadZhTableTextAsync(this._variantTablePath);
        } catch {
            console.error('[ReadingAidZhReadingFinder] variant table load failed; most variant characters have no reading');
        }
        this._variants = this._readingAidZhVariantMapper.parseVariants(text);
    }

    /** Whether a table was loaded, so the Finder knows words and readings. */
    get hasTable(): boolean {
        return this._table !== null;
    }

    /**
     * One group per Han character that has a reading, in text order, its
     * display-ready reading standing over that character, offsets counted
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
                    [new ReadingAidReadingEntity(i, 1, reading)],
                    null,
                ));
            }
        }
        return groups;
    }

    /**
     * The word of the table containing the character at [offset], for
     * tap-to-lookup, with its neighbours; null when there is none or no table
     * was loaded.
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
        return this._variantTablePath === null
            ? []
            : this._readingAidZhVariantMapper.listInterchangeForms(word);
    }
}
