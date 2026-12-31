import { ReadingAidReadingEntity } from '../../entities/ReadingAidReadingEntity';
import type { ReadingAidDictionaryRepository } from '../../repositories/ReadingAidDictionaryRepository';
import { ReadingAidReadingGroupEntity } from '../../entities/ReadingAidReadingGroupEntity';
import { READING_AID_HAN_PATTERN } from '../../entities/ReadingAidScriptPattern';
import { ReadingAidZhContextTableEntity } from '../../entities/ReadingAidZhContextTableEntity';
import type { ReadingAidToneSandhiEntity } from '../../entities/ReadingAidToneSandhiEntity';
import type { ReadingAidZhSyllablesEntity } from '../../entities/ReadingAidZhSyllablesEntity';
import { ReadingAidZhTableEntity } from '../../entities/ReadingAidZhTableEntity';
import { ReadingAidZhVariantTableEntity } from '../../entities/ReadingAidZhVariantTableEntity';
import type { ReadingAidPinyinToneReader } from './ReadingAidPinyinToneReader';
import type { ReadingAidToneSandhiRule } from './ReadingAidToneSandhiRule';
import type { ReadingAidZhContextRule } from './ReadingAidZhContextRule';
import type { ReadingAidZhVariantMapper } from './ReadingAidZhVariantMapper';
import type { ReadingAidZhWordMatcher } from './ReadingAidZhWordMatcher';
import type { ReadingAidZhuyinToneReader } from './ReadingAidZhuyinToneReader';

/**
 * The 台灣 注音 file, drawn to the right of the character: the readings and the
 * words of 教育部, the variant characters (異體字) and the standard ones they
 * stand for, the rules that pick a reading from the text around a word, and the
 * longer words the readings would get wrong. The zhuyin Finder loads it.
 */
export const READING_AID_ZHUYIN_FILE_PATH = 'dict/taiwan-zhuyin.json';

/**
 * The 大陸 漢語拼音 file, drawn above the character: the readings of CC-CEDICT and
 * nothing else. The pinyin Finder loads it.
 */
export const READING_AID_PINYIN_FILE_PATH = 'dict/hanyu-pinyin.json';

/**
 * The readings of Chinese text in one notation: load the notation's reading
 * file through the dictionary repository, match text against its table, pick
 * the readings the text around a word decides, then those of the longer words
 * the matched ones make, apply the 一/不 tone sandhi and give one group of one
 * reading per Han character that has a reading. The container builds two, the
 * zhuyin Finder and the pinyin Finder, which differ in the file they load
 * ([_filePath]) and in how it writes tone and how a stored syllable is shown
 * ([_toneReader]). The pinyin file has no variants, no rules and no longer
 * words, so a simplified book reads its characters as they are.
 *
 * It keeps the tables it loaded; a load that fails rejects, and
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
        private readonly _filePath: string,
    ) {}

    /** Loads the reading file and keeps its tables; rejects when it can't be read. */
    async loadTableAsync(): Promise<void> {
        const file = await this._readingAidDictionaryRepository
            .loadZhReadingFileAsync(this._filePath);
        // The mapper adds pairs of its own, which a notation without variants doesn't want.
        if (file.variants !== '') {
            this._variants = this._readingAidZhVariantMapper.parseVariants(file.variants);
        }
        this._contextTable = this._readingAidZhContextRule.parseRules(file.contextRules);
        this._wordTable = this._readingAidZhWordMatcher.parseTable(file.wordReadings);
        this._table = this._readingAidZhWordMatcher.parseTable(file.readings);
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
                groups.push(new ReadingAidReadingGroupEntity([new ReadingAidReadingEntity(
                    i, String.fromCodePoint(text.codePointAt(i) ?? 0).length, reading,
                )]));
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
     * [text] in standard characters, unit for unit: 一張机 is 一張几. As it is
     * before a table was loaded.
     */
    spellInStandard(text: string): string {
        return this._table === null
            ? text
            : this._readingAidZhWordMatcher.match(this._table, this._variants, text).standardText;
    }

    /**
     * The spellings in standard characters [word], a word of the book, is looked
     * up by (什麽: 什麼; 机: 几, 機); none when it is looked up as it is written.
     * [standardSpelling] is what `spellInStandard` made of it: a word the table
     * doesn't have as a whole is looked up by that.
     */
    listStandardForms(word: string, standardSpelling: string): string[] {
        if (this._table === null) {
            return [];
        }
        const forms = this._readingAidZhWordMatcher
            .listStandardForms(this._table, this._variants, word);
        return forms.length > 0 || standardSpelling === word || this._table.readings.has(word)
            ? forms
            : [standardSpelling];
    }

    /** The characters [word] also stands for (鈔: 抄); none from a file without variants. */
    listInterchangeForms(word: string): string[] {
        return this._variants.standardCharsByVariant.size === 0
            ? []
            : this._readingAidZhVariantMapper.listInterchangeForms(word);
    }
}
