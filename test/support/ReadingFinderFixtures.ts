import { ReadingAidDictionaryRepositoryImpl } from '@src/features/reading-aid/data/repositories/ReadingAidDictionaryRepositoryImpl';
import { ReadingAidPinyinFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidPinyinFinder';
import { ReadingAidZhuyinFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhuyinFinder';
import type { ReadingAidReadingFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidReadingFinder';
import type { ReadingAidZhReadingFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhReadingFinder';
import {
    FakeReadingDictionaries, PINYIN_TABLE_PATH, ZHUYIN_TABLE_PATH,
} from './FakeReadingDictionaries';

/**
 * The table text the 教育部 / CC-CEDICT table files hold: `surface\t本調`, plus
 * `\t讀音` for a surface with a 成語典 read-aloud form.
 */
export function writeMapText(
    entries: ReadonlyMap<string, string>,
    readAloud: ReadonlyMap<string, string> = new Map(),
): string {
    const lines: string[] = [];
    for (const [surface, reading] of entries) {
        const variant = readAloud.get(surface);
        lines.push(variant === undefined ? `${surface}\t${reading}` : `${surface}\t${reading}\t${variant}`);
    }
    return `${lines.join('\n')}\n`;
}

/** Has [finder] load its own table, which [dictionaries] serves, and take it. */
export async function loadFinderAsync<TTable>(finder: ReadingAidReadingFinder<TTable>): Promise<void> {
    finder.receiveTable(await finder.loadTableAsync());
}

async function loadServedAsync<TTable>(
    finder: ReadingAidReadingFinder<TTable>,
    path: string,
    mapText: string,
): Promise<void> {
    const dictionaries = new FakeReadingDictionaries();
    dictionaries.serveTable(path, mapText);
    dictionaries.install();
    try {
        await loadFinderAsync(finder);
    } finally {
        dictionaries.restore();
    }
}

/** A zhuyin Finder that has loaded [mapText] as the 教育部 table. */
export async function makeZhuyinFinder(mapText: string): Promise<ReadingAidZhuyinFinder> {
    const finder = new ReadingAidZhuyinFinder(new ReadingAidDictionaryRepositoryImpl());
    await loadServedAsync(finder, ZHUYIN_TABLE_PATH, mapText);
    return finder;
}

/** A pinyin Finder that has loaded [mapText] as the CC-CEDICT table. */
export async function makePinyinFinder(mapText: string): Promise<ReadingAidPinyinFinder> {
    const finder = new ReadingAidPinyinFinder(new ReadingAidDictionaryRepositoryImpl());
    await loadServedAsync(finder, PINYIN_TABLE_PATH, mapText);
    return finder;
}

/**
 * The reading each UTF-16 unit of [text] starts, `''` where none does: the
 * groups of a Chinese text (one reading per character) read back as the
 * per-character array the readings were pinned as.
 */
export function listReadingsOf(finder: ReadingAidZhReadingFinder, text: string, isToneSandhiOn = true): string[] {
    const readings = Array.from({ length: text.length }, () => '');
    for (const group of finder.findReadingGroups(text, isToneSandhiOn)) {
        for (const reading of group.readings) {
            readings[reading.start] = reading.reading;
        }
    }
    return readings;
}

/** Single-character defaults and five polyphonic words, as CC-CEDICT numbered pinyin. */
export function makePolyMap(): Map<string, string> {
    return new Map([
        // Single-char defaults (per-char fall-back reading).
        ['銀', 'yin2'],
        ['行', 'xing2'],   // default: xíng (pedestrian)
        ['音', 'yin1'],
        ['樂', 'le4'],     // default: lè (happy)
        ['還', 'hai2'],    // default: hái (still / yet)
        ['有', 'you3'],
        ['重', 'zhong4'],  // default: zhòng (heavy)
        ['複', 'fu4'],
        ['因', 'yin1'],
        ['為', 'wei2'],    // default: wéi (to be / do)
        // Multi-character polyphonic-disambiguation words.
        ['銀行', 'yin2 hang2'],   // bank → háng
        ['音樂', 'yin1 yue4'],    // music → yuè
        ['還有', 'hai2 you3'],    // also have → hái
        ['重複', 'chong2 fu4'],   // repeat → chóng
        ['因為', 'yin1 wei4'],    // because → wèi
    ]);
}

/** The same words as {@link makePolyMap}, as 教育部 注音. */
export function makeZhuyinPolyMap(): Map<string, string> {
    return new Map([
        // Single-char defaults.
        ['銀', 'ㄧㄣˊ'],
        ['行', 'ㄒㄧㄥˊ'],  // default: 行走 pronunciation
        ['音', 'ㄧㄣ'],
        ['樂', 'ㄌㄜˋ'],    // default: 快樂
        ['還', 'ㄏㄞˊ'],
        ['有', 'ㄧㄡˇ'],
        ['重', 'ㄓㄨㄥˋ'],  // default: 重量
        ['複', 'ㄈㄨˋ'],
        ['因', 'ㄧㄣ'],
        ['為', 'ㄨㄟˊ'],
        // Multi-character polyphonic-disambiguation words.
        ['銀行', 'ㄧㄣˊ ㄏㄤˊ'],
        ['音樂', 'ㄧㄣ ㄩㄝˋ'],
        ['還有', 'ㄏㄞˊ ㄧㄡˇ'],
        ['重複', 'ㄔㄨㄥˊ ㄈㄨˋ'],
        ['因為', 'ㄧㄣ ㄨㄟˋ'],
    ]);
}
