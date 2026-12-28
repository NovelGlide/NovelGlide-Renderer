/**
 * Unit tests for the zhuyin Finder, the `ReadingAidZhReadingFinder`
 * (src/features/reading-aid/domain/services/reading-aid/ReadingAidZhReadingFinder.ts)
 * the container builds over the 教育部 table and `ReadingAidZhuyinToneReader` — the
 * readings of Chinese text in 注音, from the table the Finder loads itself.
 *
 * The Finder loads the table over `fetch`, then hands back one reading group
 * per Han character (`findReadingGroups`); `listReadingsOf` reads the groups
 * back as a per-character array (the three notations draw the
 * readings they drew before the Finders).
 *
 * Shapes these tests assume:
 * `loadTableAsync()` / `findReadingGroups(text, isToneSandhiOn)`, groups of `ReadingAidReadingEntity(start, length, reading)`.
 */

import * as fs from 'fs';

import type { ReadingAidZhReadingFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhReadingFinder';
import {
    CONTEXT_TABLE_PATH, EXTRA_VARIANT_TABLE_PATH, EXTRA_ZHUYIN_TABLE_PATH, FakeReadingDictionaries,
    VARIANT_TABLE_PATH, WORD_TABLE_PATH, ZHUYIN_TABLE_PATH,
} from '../../../../../support/FakeReadingDictionaries';
import { buildReadingAidZhuyinReadingFinder } from '../../../../../support/ReadingAidParts';
import {
    makeZhuyinFinder, makeZhuyinPolyMap, listReadingsOf, writeMapText,
} from '../../../../../support/ReadingFinderFixtures';
import { resolveRepoPath } from '../../../../../support/RepoPath';

// The committed build inputs webpack copies verbatim into
// dict/ of the build output; read from here, the acceptance cases run on every
// checkout rather than only after `npm run build`.
const TAIWAN_READING_MAP_PATH = 'data/reading-map/taiwan_reading_map.txt';

describe('ReadingAidZhReadingFinder: the zhuyin Finder', () => {

    // ── readingsFor: polyphonic words — TaiwanZhuyin mode ──────────────

    describe('readingsFor — five polyphonic words, TaiwanZhuyin mode '
        + '(decision-table + mode correctness)', () => {

        let readingFinder: ReadingAidZhReadingFinder;

        beforeAll(async () => {

            readingFinder = await makeZhuyinFinder(writeMapText(makeZhuyinPolyMap()));

        });

        it('銀行→ㄏㄤˊ (TaiwanZhuyin) — FMM word + verbatim 注音', async () => {
            const out = listReadingsOf(readingFinder, '銀行');
            expect(out).toHaveLength(2);
            expect(out[1]).toBe('ㄏㄤˊ');
        });

        it('音樂→ㄩㄝˋ (TaiwanZhuyin)', async () => {
            const out = listReadingsOf(readingFinder, '音樂');
            expect(out).toHaveLength(2);
            expect(out[1]).toBe('ㄩㄝˋ');
        });

        it('還有→ㄏㄞˊ (TaiwanZhuyin)', async () => {
            const out = listReadingsOf(readingFinder, '還有');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄏㄞˊ');
        });

        it('重複→ㄔㄨㄥˊ (TaiwanZhuyin)', async () => {
            const out = listReadingsOf(readingFinder, '重複');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄔㄨㄥˊ');
        });

        it('因為→ㄨㄟˋ (TaiwanZhuyin)', async () => {
            const out = listReadingsOf(readingFinder, '因為');
            expect(out).toHaveLength(2);
            expect(out[1]).toBe('ㄨㄟˋ');
        });

        it('TaiwanZhuyin single-char returns stored 注音 verbatim — '
            + 'no convertToDisplay conversion applied '
            + '(mutation pin: mixing modes would give digit-tone pinyin '
            + 'for a TaiwanZhuyin engine)', async () => {
            const out = listReadingsOf(readingFinder, '銀');
            expect(out).toHaveLength(1);
            // stored as 'ㄧㄣˊ', emitted verbatim
            expect(out[0]).toBe('ㄧㄣˊ');
        });
    });


    // ── readingsFor: neutral tone — TaiwanZhuyin mode (leading-˙) ──────

    describe('readingsFor — TaiwanZhuyin leading-˙ 教育部 neutral tone emitted '
        + 'verbatim (error guessing: neutral-tone boundary)', () => {

        it('"˙ㄌㄜ" stored in map → emitted verbatim as "˙ㄌㄜ" '
            + '(mutation pin: incorrectly stripping the leading ˙ before '
            + 'storage would break 了 as a sentence particle)', async () => {
            // Simulate the taiwan map entry for 了 (sentence particle).
            const map = new Map([['的', '˙ㄉㄜ'], ['了', '˙ㄌㄜ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));

            const out = listReadingsOf(zhuyinFinder, '了');
            expect(out).toHaveLength(1);
            // TaiwanZhuyin emits stored value verbatim — leading ˙ is preserved
            expect(out[0]).toBe('˙ㄌㄜ');
        });

        it('"˙ㄉㄜ" (neutral 的) emitted verbatim by TaiwanZhuyin '
            + '(equivalence: another leading-˙ char)', async () => {
            const map = new Map([['的', '˙ㄉㄜ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));

            const out = listReadingsOf(zhuyinFinder, '的');
            expect(out).toHaveLength(1);
            expect(out[0]).toBe('˙ㄉㄜ');
        });
    });


    // ── Acceptance tests: real taiwan_reading_map.txt ────
    //
    // These tests load the ACTUAL production map file from disk and assert
    // the nine acceptance cases below. They verify:
    //   (a) single-char defaults (故事, 息, 著 standalone)
    //   (b) leading-˙ neutral-tone dispatch (了 standalone → ˙ㄌㄜ)
    //   (c) polyphonic word-level disambiguation overrides the per-char default:
    //       了解, 銀行, 音樂, 著裝, 穿著
    //
    // Test design: integration + acceptance (real asset, not a fake map);
    // failure here means the production asset or the FMM engine regressed.

    describe('acceptance tests — real taiwan_reading_map.txt '
        + '(the nine acceptance cases)', () => {

        const mapText = fs.readFileSync(resolveRepoPath(TAIWAN_READING_MAP_PATH), 'utf-8');

        let readingFinder: ReadingAidZhReadingFinder;
        beforeAll(async () => {
            readingFinder = await makeZhuyinFinder(mapText);
        });

        it('故事 → [ㄍㄨˋ, ㄕˋ] '
            + '(two-char word present in the map; per-char sequence)', async () => {
            const out = listReadingsOf(readingFinder, '故事');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄍㄨˋ');
            expect(out[1]).toBe('ㄕˋ');
        });

        it('息 → [ㄒㄧˊ] '
            + '(single char; rest reading ㄒㄧˊ is the default)', async () => {
            const out = listReadingsOf(readingFinder, '息');
            expect(out).toHaveLength(1);
            expect(out[0]).toBe('ㄒㄧˊ');
        });

        it('了 standalone → leading-˙ neutral tone '
            + '(教育部 map: ˙ is the first character of the reading string; '
            + 'FMM falls back to single-char default because no longer '
            + 'multi-char match precedes it)', async () => {
            const out = listReadingsOf(readingFinder, '了');
            expect(out).toHaveLength(1);
            // The 教育部 map stores the neutral tone 了 as the first default —
            // could be ˙ㄌㄜ (leading ˙) or ㄌㄧㄠˇ (resolute reading).
            // The acceptance case: standalone 了 must carry the leading-˙ form.
            expect(out[0]).toBe('˙ㄌㄜ');
        });

        it('了解 → [ㄌㄧㄠˇ, ㄐㄧㄝˇ] '
            + '(polyphonic disambiguation: 了解 entry overrides the standalone '
            + 'neutral-tone default of 了)', async () => {
            const out = listReadingsOf(readingFinder, '了解');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄌㄧㄠˇ');
            expect(out[1]).toBe('ㄐㄧㄝˇ');
        });

        it('銀行 → [ㄧㄣˊ, ㄏㄤˊ] '
            + '(polyphonic disambiguation: 銀行 (bank) overrides 行走 default)', async () => {
            const out = listReadingsOf(readingFinder, '銀行');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄧㄣˊ');
            expect(out[1]).toBe('ㄏㄤˊ');
        });

        it('音樂 → [ㄧㄣ, ㄩㄝˋ] '
            + '(polyphonic disambiguation: 音樂 overrides 快樂 default for 樂)', async () => {
            const out = listReadingsOf(readingFinder, '音樂');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄧㄣ');
            expect(out[1]).toBe('ㄩㄝˋ');
        });

        it('著 standalone → leading-˙ neutral tone '
            + '(教育部 map for the particle 著; FMM reads single-char default '
            + 'when no longer preceding word matches)', async () => {
            const out = listReadingsOf(readingFinder, '著');
            expect(out).toHaveLength(1);
            expect(out[0]).toBe('˙ㄓㄜ');
        });

        it('穿著 → [ㄔㄨㄢ, ㄓㄨㄛˊ] '
            + '(polyphonic disambiguation: 穿著 (wearing) entry overrides '
            + 'the neutral-tone standalone default for 著)', async () => {
            const out = listReadingsOf(readingFinder, '穿著');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄔㄨㄢ');
            expect(out[1]).toBe('ㄓㄨㄛˊ');
        });

        it('著裝 → [ㄓㄨㄛˊ, ㄓㄨㄤ] '
            + '(polyphonic disambiguation: 著裝 (to dress / attire) entry '
            + 'overrides the neutral-tone default for 著)', async () => {
            const out = listReadingsOf(readingFinder, '著裝');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄓㄨㄛˊ');
            expect(out[1]).toBe('ㄓㄨㄤ');
        });
    });


    describe('不 tone sandhi (變調) — TaiwanZhuyin '
        + '(decision-table + mutation sensitivity)', () => {

        // ── before 4th-tone → 二聲 ─────────────────────────────────

        it('不是 → [ㄅㄨˊ, ㄕˋ] via TaiwanZhuyin '
            + '(mutation pin: dropping sandhi gives [ㄅㄨˋ, ㄕˋ])', async () => {
            const map = new Map([['不', 'ㄅㄨˋ'], ['是', 'ㄕˋ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '不是');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄅㄨˊ');
            expect(out[1]).toBe('ㄕˋ');
        });

        it('不對 → [ㄅㄨˊ, ㄉㄨㄟˋ] '
            + '(variant; 對=ㄉㄨㄟˋ)', async () => {
            const map = new Map([['不', 'ㄅㄨˋ'], ['對', 'ㄉㄨㄟˋ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '不對');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄅㄨˊ');
        });

        it('不要 → [ㄅㄨˊ, ㄧㄠˋ] '
            + '(variant; 要=ㄧㄠˋ)', async () => {
            const map = new Map([['不', 'ㄅㄨˋ'], ['要', 'ㄧㄠˋ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '不要');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄅㄨˊ');
        });

        it('不會 → [ㄅㄨˊ, ㄏㄨㄟˋ] '
            + '(variant; 會=ㄏㄨㄟˋ)', async () => {
            const map = new Map([['不', 'ㄅㄨˋ'], ['會', 'ㄏㄨㄟˋ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '不會');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄅㄨˊ');
        });

        // ── before non-4th → unchanged ─────────────────────────────

        it('不好 → [ㄅㄨˋ, ㄏㄠˇ] (好=ㄏㄠˇ 3rd → no sandhi; '
            + 'mutation pin: firing on 3rd tone gives ㄅㄨˊ)', async () => {
            const map = new Map([['不', 'ㄅㄨˋ'], ['好', 'ㄏㄠˇ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '不好');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄅㄨˋ');
        });

        it('不起 → [ㄅㄨˋ, ㄑㄧˇ] (起=ㄑㄧˇ 3rd)', async () => {
            const map = new Map([['不', 'ㄅㄨˋ'], ['起', 'ㄑㄧˇ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '不起');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄅㄨˋ');
        });

        // ── string-final 不 → unchanged ─────────────────────────────

        it('sentence-final 不 → ㄅㄨˋ unchanged '
            + '(TaiwanZhuyin mode)', async () => {
            const map = new Map([['好', 'ㄏㄠˇ'], ['不', 'ㄅㄨˋ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '好不');
            expect(out).toHaveLength(2);
            expect(out[1]).toBe('ㄅㄨˋ');
        });

        // ── 一定 — 一 後接四聲 ─────────────────────────────────────
        //
        // 一 sandhi is active.  一定: 定=ㄉㄧㄥˋ (4th tone)
        // → 一 becomes ㄧˊ (二聲).  This test was previously pinned as "no sandhi
        // on 一"; it is now consciously REWRITTEN to the new contract.

        it('一定 → 一 sandhi\'d to ㄧˊ (二聲) before 4th-tone 定 '
            + '(一 sandhi; '
            + 'mutation pin: regression back to ㄧ = sandhi disabled)', async () => {
            const map = new Map([
                ['一', 'ㄧ'],   // bare = 1st tone (base)
                ['定', 'ㄉㄧㄥˋ'],
            ]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '一定');
            expect(out).toHaveLength(2);
            // 定 = 4th tone → 一 sandhi → ㄧˊ (二聲)
            expect(out[0]).toBe('ㄧˊ');
        });
    });


    // ── 一 tone sandhi (變調) — TaiwanZhuyin (decision-table) ───────────────

    describe('一 tone sandhi — TaiwanZhuyin (decision-table)', () => {

        it('一定 → 一 sandhi\'d to ㄧˊ (二聲) before 4th-tone 定 '
            + '(TaiwanZhuyin; mutation pin: regression to ㄧ = sandhi disabled)', async () => {
            const map = new Map([['一', 'ㄧ'], ['定', 'ㄉㄧㄥˋ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '一定');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄧˊ');
        });

        it('一天 → 一 sandhi\'d to ㄧˋ (四聲) before 1st-tone 天 '
            + '(TaiwanZhuyin)', async () => {
            const map = new Map([['一', 'ㄧ'], ['天', 'ㄊㄧㄢ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '一天');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄧˋ');
        });

        it('一年 → ㄧˋ (四聲) before 2nd-tone 年 '
            + '(TaiwanZhuyin)', async () => {
            const map = new Map([['一', 'ㄧ'], ['年', 'ㄋㄧㄢˊ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '一年');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄧˋ');
        });

        it('一起 → ㄧˋ (四聲) before 3rd-tone 起 '
            + '(TaiwanZhuyin)', async () => {
            const map = new Map([['一', 'ㄧ'], ['起', 'ㄑㄧˇ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '一起');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄧˋ');
        });

        it('sentence-final 一 → ㄧ unchanged '
            + '(TaiwanZhuyin — string-final; no sandhi)', async () => {
            const map = new Map([['好', 'ㄏㄠˇ'], ['一', 'ㄧ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '好一');
            expect(out).toHaveLength(2);
            expect(out[1]).toBe('ㄧ');
        });

        it('一 before punctuation → ㄧ unchanged '
            + '(TaiwanZhuyin — the follower has no reading, so no tone to '
            + 'sandhi against; a bare 注音 syllable would read as 1st tone)', async () => {
            const map = new Map([['一', 'ㄧ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            expect(listReadingsOf(zhuyinFinder, '一！')).toEqual(['ㄧ', '']);
        });
    });


    describe('不 sandhi acceptance — real taiwan_reading_map.txt (TaiwanZhuyin) '
        + '(acceptance)', () => {

        const zhuyinMapText = fs.readFileSync(resolveRepoPath(TAIWAN_READING_MAP_PATH), 'utf-8');

        let zhuyinFinder: ReadingAidZhReadingFinder;
        beforeAll(async () => {
            zhuyinFinder = await makeZhuyinFinder(zhuyinMapText);
        });

        it('不是 → [ㄅㄨˊ, ㄕˋ] '
            + '(台灣 map 不=ㄅㄨˋ single-char, 是=ㄕˋ 4th → fires)', async () => {
            const out = listReadingsOf(zhuyinFinder, '不是');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄅㄨˊ');
            expect(out[1]).toBe('ㄕˋ');
        });

        it('不對 → ㄅㄨˊ '
            + '(對=ㄉㄨㄟˋ, 4th tone)', async () => {
            const out = listReadingsOf(zhuyinFinder, '不對');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄅㄨˊ');
        });

        it('不好 → ㄅㄨˋ unchanged '
            + '(好=ㄏㄠˇ, 3rd tone)', async () => {
            const out = listReadingsOf(zhuyinFinder, '不好');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄅㄨˋ');
        });
    });


    // ── 破音字 corrections — taiwan_reading_map (acceptance) ──────────────────
    //
    // Characters and words whose everyday reading isn't the dictionary's first.
    // These are acceptance tests against the REAL taiwan_reading_map.txt.

    describe('破音字 corrections — real taiwan_reading_map.txt (TaiwanZhuyin) '
        + '(acceptance)', () => {

        const poyinMapText = fs.readFileSync(resolveRepoPath(TAIWAN_READING_MAP_PATH), 'utf-8');

        let poyinFinder: ReadingAidZhReadingFinder;
        beforeAll(async () => {
            poyinFinder = await makeZhuyinFinder(poyinMapText);
        });

        it('那 → ㄋㄚˋ (that; default reading correction) '
            + '(regression: old map had ㄋㄚˊ as default)', async () => {
            // "那" in the sentence "那個人" — single char lookup
            const out = listReadingsOf(poyinFinder, '那');
            expect(out).toHaveLength(1);
            expect(out[0]).toBe('ㄋㄚˋ');
        });

        it('變調 → [ㄅㄧㄢˋ, ㄉㄧㄠˋ] '
            + '(2-char compound; correction: ㄉㄧㄠˋ 4th, not ㄉㄧㄠ 1st)', async () => {
            const out = listReadingsOf(poyinFinder, '變調');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄅㄧㄢˋ');
            expect(out[1]).toBe('ㄉㄧㄠˋ');
        });

        it('記得 → [ㄐㄧˋ, ㄉㄜˊ] '
            + '(2-char compound; correction: ㄉㄜˊ 2nd tone, not ㄉㄜ˙ 輕聲)', async () => {
            const out = listReadingsOf(poyinFinder, '記得');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄐㄧˋ');
            expect(out[1]).toBe('ㄉㄜˊ');
        });

        // Sentences from 魯迅〈孔乙己〉 and other prose, where the character
        // stands in no word of the table and so takes its default reading.
        it.each([
            ['所以至今還記得', '還', 'ㄏㄞˊ'],
            ['便都看著他笑', '都', 'ㄉㄡ'],
            ['都是當街一個曲尺形的大櫃檯', '都', 'ㄉㄡ'],
            ['遞給老殘', '給', 'ㄍㄟˇ'],
            ['沒人提及', '沒', 'ㄇㄟˊ'],
            ['比平常更黑', '更', 'ㄍㄥˋ'],
            ['我倒覺得', '倒', 'ㄉㄠˋ'],
            ['他曾見過', '曾', 'ㄘㄥˊ'],
            ['嚇了一跳', '嚇', 'ㄒㄧㄚˋ'],
            ['拭乾了淚', '乾', 'ㄍㄢ'],
            ['聽他彈琴', '彈', 'ㄊㄢˊ'],
            ['人生苦多樂少', '樂', 'ㄌㄜˋ'],
            ['看見阿九', '阿', 'ㄚ'],
            ['這兒', '兒', 'ㄦ'],
            ['還年青哩', '哩', '˙ㄌㄧ'],
            ['你去罷', '罷', '˙ㄅㄚ'],
        ])('%s: %s → %s', async (text, char, reading) => {
            expect(listReadingsOf(poyinFinder, text)[text.indexOf(char)]).toBe(reading);
        });

        it.each([
            ['什麼', ['ㄕㄣˊ', '˙ㄇㄜ']],
            ['什錦', ['ㄕˊ', 'ㄐㄧㄣˇ']],
            ['東西', ['ㄉㄨㄥ', '˙ㄒㄧ']],
            ['那裡', ['ㄋㄚˋ', 'ㄌㄧˇ']],
            ['那些', ['ㄋㄚˋ', 'ㄒㄧㄝ']],
            ['那樣', ['ㄋㄚˋ', 'ㄧㄤˋ']],
            ['那般', ['ㄋㄚˋ', 'ㄅㄢ']],
            // The other reading of a character above, which its word keeps.
            ['還錢', ['ㄏㄨㄢˊ', 'ㄑㄧㄢˊ']],
            ['首都', ['ㄕㄡˇ', 'ㄉㄨ']],
            ['供給', ['ㄍㄨㄥ', 'ㄐㄧˇ']],
            ['沒收', ['ㄇㄛˋ', 'ㄕㄡ']],
            ['音樂', ['ㄧㄣ', 'ㄩㄝˋ']],
            ['子彈', ['ㄗˇ', 'ㄉㄢˋ']],
            ['兒童', ['ㄦˊ', 'ㄊㄨㄥˊ']],
        ])('%s → %j', async (text, readings) => {
            expect(listReadingsOf(poyinFinder, text)).toEqual(readings);
        });
    });


    // ── parseTable col2 parsing (3-field line → readAloud) ─────────────
    //
    // The engine reads an optional 3rd tab-delimited field (成語典 read-aloud).
    // This describe covers the parsing edge cases and the Branch A / Branch B
    // dispatch in _applyToneSandhi. Test design: equivalence partitioning +
    // error guessing + mutation sensitivity.

    describe('parseTable col2 (讀音) parsing — 3-field line → readAloud '
        + '(equivalence partitioning + error guessing)', () => {

        it('3-field line with correct col2 syllable count → col2 '
            + 'set in _readAloud, emitted verbatim ON (Branch A active) '
            + '(equivalence: well-formed col2; mutation pin: dropping col2 '
            + 'would fall through to generic rule instead of Branch A)', async () => {
            // 3-field: 一毛不拔\t本調\t讀音
            const text = '一毛不拔\tㄧ ㄇㄠˊ ㄅㄨˋ ㄅㄚˊ\tㄧˋ ㄇㄠˊ ㄅㄨˋ ㄅㄚˊ\n';
            const zhuyinFinder = await makeZhuyinFinder(text);
            // ON: Branch A → readAloud col2 emitted verbatim
            const out = listReadingsOf(zhuyinFinder, '一毛不拔', true);
            expect(out).toHaveLength(4);
            expect(out[0]).toBe('ㄧˋ');
            expect(out[1]).toBe('ㄇㄠˊ');
            expect(out[2]).toBe('ㄅㄨˋ');
            expect(out[3]).toBe('ㄅㄚˊ');
        });

        it('OFF (sandhiEnabled=false) with col2 → 本調 emitted '
            + '(Branch A bypassed by the sandhiEnabled check; mutation pin: '
            + 'emitting col2 regardless of sandhiEnabled breaks the tone-sandhi-off mode)', async () => {
            const text = '一毛不拔\tㄧ ㄇㄠˊ ㄅㄨˋ ㄅㄚˊ\tㄧˋ ㄇㄠˊ ㄅㄨˋ ㄅㄚˊ\n';
            const zhuyinFinder = await makeZhuyinFinder(text);
            // OFF: sandhiEnabled=false → _applyToneSandhi not called → benDiao emitted
            const out = listReadingsOf(zhuyinFinder, '一毛不拔', false);
            expect(out).toHaveLength(4);
            expect(out[0]).toBe('ㄧ');  // 本調, NOT the col2 ㄧˋ
        });

        it('3-field line whose col2 syllable count ≠ surface length '
            + '→ col2 dropped (console.warn), falls back to generic rule '
            + '(error guessing: malformed col2; mutation pin: keeping malformed '
            + 'col2 misaligns the meta/readAloud array)', async () => {
            const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
            // 2-char surface but col2 has only 1 syllable — wrong count
            const text = '一心\tㄧ ㄒㄧㄣ\tㄧˋ\n一\tㄧ\n定\tㄉㄧㄥˋ\n';
            const zhuyinFinder = await makeZhuyinFinder(text);
            // col1 must still be set (col2 drop must not also drop col1)
            const out = listReadingsOf(zhuyinFinder, '一心');
            expect(out).toHaveLength(2);
            // col2 dropped → col1 still emitted; generic sandhi applies
            expect(out[0]).not.toBe('');  // col1 ㄧ must be present
            expect(warnSpy).toHaveBeenCalled();
            warnSpy.mockRestore();
        });

        it('4-field line (stray extra tab) → col2 dropped '
            + '(error guessing: 4 fields means fields.length !== 3 → no readAloud; '
            + 'mutation pin: accepting 4-field lines would misparse stray data)', async () => {
            const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
            // Extra tab produces 4 fields (fields.length === 4, not 3)
            const text = '一心\tㄧ ㄒㄧㄣ\tㄧˋ ㄒㄧㄣ\textra\n一\tㄧ\n';
            const zhuyinFinder = await makeZhuyinFinder(text);
            // col1 still set; col2 dropped for 4-field line
            const out = listReadingsOf(zhuyinFinder, '一心');
            expect(out).toHaveLength(2);
            expect(out[0]).not.toBe('');  // col1 present
            expect(warnSpy).toHaveBeenCalled();
            warnSpy.mockRestore();
        });

        it('no-tab / empty-col1 line → console.warn + skip; col1 map empty '
            + '(error guessing: blank line after splitting has no tab; variant of an earlier case)', async () => {
            const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
            // A non-blank line with no tab (no field separator at all)
            const text = '一心ㄧㄒㄧㄣ\n音\tㄧㄣ\n';
            const zhuyinFinder = await makeZhuyinFinder(text);
            // malformed → not in map; 音 should be present
            expect(listReadingsOf(zhuyinFinder, '一心')[0]).toBe('');  // skipped, not in map
            expect(listReadingsOf(zhuyinFinder, '音')[0]).toBe('ㄧㄣ');  // valid line present
            expect(warnSpy).toHaveBeenCalled();
            warnSpy.mockRestore();
        });

        it('3-field idiom line → col1 (_map) also set; '
            + 'col1 emitted when surface queried OFF '
            + '(mutation sensitivity: col2 presence must not shadow col1 lookup)', async () => {
            const text = '一毛不拔\tㄧ ㄇㄠˊ ㄅㄨˋ ㄅㄚˊ\tㄧˋ ㄇㄠˊ ㄅㄨˋ ㄅㄚˊ\n';
            const zhuyinFinder = await makeZhuyinFinder(text);
            const outOff = listReadingsOf(zhuyinFinder, '一毛不拔', false);
            // sandhiEnabled=false → benDiao (col1), not col2
            expect(outOff[0]).toBe('ㄧ');
        });
    });


    // ── constructor 3rd param (readAloud map) ─────────────────────────────

    describe('constructor 3rd param (readAloud: Map<string,string>) '
        + '(decision-table: present → Branch A; absent → Branch B)', () => {

        it('surface in readAloudMap → emitted verbatim ON, '
            + 'generic rule skipped '
            + '(decision-table: Branch A path; mutation pin: ignoring the 3rd '
            + 'param falls through to Branch B with different output)', async () => {
            const map = new Map([['一', 'ㄧ'], ['毛', 'ㄇㄠˊ'], ['不', 'ㄅㄨˋ'], ['拔', 'ㄅㄚˊ'],
                ['一毛不拔', 'ㄧ ㄇㄠˊ ㄅㄨˋ ㄅㄚˊ']]);
            const readAloud = new Map([['一毛不拔', 'ㄧˋ ㄇㄠˊ ㄅㄨˋ ㄅㄚˊ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map, readAloud));
            const out = listReadingsOf(zhuyinFinder, '一毛不拔', true);
            expect(out).toHaveLength(4);
            expect(out[0]).toBe('ㄧˋ');  // Branch A: col2 verbatim
        });

        it('surface NOT in readAloudMap → Branch B (generic rule) '
            + '(decision-table: absent → generic 一/不 sandhi applies; '
            + 'mutation pin: a bug treating absence as Branch A would suppress sandhi)', async () => {
            const map = new Map([['一', 'ㄧ'], ['定', 'ㄉㄧㄥˋ']]);
            // No readAloud entry → Branch B
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map, new Map()));
            const out = listReadingsOf(zhuyinFinder, '一定', true);
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄧˊ');  // Branch B: sandhi fired (ding4 = 4th)
        });

        it('constructor 3rd param defaults to empty Map — '
            + 'no readAloud present when not supplied '
            + '(equivalence: 2-arg constructor still works; regression on existing API)', async () => {
            const map = new Map([['一', 'ㄧ'], ['定', 'ㄉㄧㄥˋ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '一定', true);
            expect(out[0]).toBe('ㄧˊ');  // 一 before 4th-tone 定 sandhis to 二聲
        });
    });


    // ── 1:1 invariant across Branch A + mixed Han/non-Han ───────────────

    describe('1:1 invariant (out.length === text.length) with col2 idiom present '
        + '(mutation sensitivity: Branch A must not insert or remove entries)', () => {

        it('mixed Han + non-Han with a col2 idiom in the middle '
            + '→ out.length === text.length '
            + '(mutation pin: emitting per-word syllables instead of per-code-unit '
            + 'would shorten the array)', async () => {
            // Idiom embedded in mixed text
            const text = '說一不二\tㄕㄨㄛ ㄧ ㄅㄨˋ ㄦˋ\tㄕㄨㄛ ㄧ ㄅㄨˊ ㄦˋ\n';
            const zhuyinFinder = await makeZhuyinFinder(text);
            const input = '說一不二A';  // 4 Han + 1 ASCII = 5 code units
            const out = listReadingsOf(zhuyinFinder, input, true);
            expect(out.length).toBe(input.length);
        });
    });


    // ── real-asset acceptance tests (taiwan_reading_map.txt) ─────────────
    //
    // These tests exercise the 3-field map line against the ACTUAL production asset:
    //   (a) 成語典 col2 idiom readAloud (Branch A ON vs OFF)
    //   (b) isNumberWord word-level guard (二十一世紀, 統一一下, 系統一致)
    //   (c) 成語典-gap idiom overrides (獨一無二, 說一不二, 殺一儆百)
    //
    // Technique: integration + acceptance (real asset); failure = production
    // asset or engine regression.

    describe('acceptance — real taiwan_reading_map.txt: col2 idioms + '
        + 'segmentation + isNumberWord + idiom overrides '
        + '(acceptance)', () => {

        const realMapText = fs.readFileSync(resolveRepoPath(TAIWAN_READING_MAP_PATH), 'utf-8');

        let realFinder: ReadingAidZhReadingFinder;
        beforeAll(async () => {
            realFinder = await makeZhuyinFinder(
                realMapText,
                fs.readFileSync(resolveRepoPath('data/reading-map/taiwan_context_rules.txt'), 'utf-8'),
            );
        });

        // ── 成語典 col2 / read-aloud (Branch A) ────────────────────────────

        it('一毛不拔 ON → ㄧˋ (col2 read-aloud; Branch A) '
            + '(decision-table: sandhiEnabled=true with col2 → verbatim emit)', async () => {
            const out = listReadingsOf(realFinder, '一毛不拔', true);
            expect(out).toHaveLength(4);
            expect(out[0]).toBe('ㄧˋ');
            expect(out[1]).toBe('ㄇㄠˊ');
            expect(out[2]).toBe('ㄅㄨˋ');
            expect(out[3]).toBe('ㄅㄚˊ');
        });

        it('一毛不拔 OFF → ㄧ 本調 '
            + '(Branch A bypassed; col1 benDiao emitted)', async () => {
            const out = listReadingsOf(realFinder, '一毛不拔', false);
            expect(out).toHaveLength(4);
            expect(out[0]).toBe('ㄧ');  // 本調, not ㄧˋ
        });

        it('數一數二 ON == OFF → ㄕㄨˇ ㄧ ㄕㄨˇ ㄦˋ '
            + '(col2 == 本調 for this idiom — no 變; Branch A on, emits same as col1; '
            + 'mutation pin: if engine mis-applies generic sandhi, 一→ㄧˋ (wrong))', async () => {
            const outOn = listReadingsOf(realFinder, '數一數二', true);
            const outOff = listReadingsOf(realFinder, '數一數二', false);
            expect(outOn).toHaveLength(4);
            expect(outOn[1]).toBe('ㄧ');   // 一 stays 本調 (col2 == col1)
            expect(outOff[1]).toBe('ㄧ');  // col1 benDiao
            expect(outOn).toEqual(outOff); // same output — col2 == col1
        });

        it('一目十行 ON → ㄧˊ (col2 變調) '
            + '(Branch A: idiom readAloud ㄧˊ 二聲)', async () => {
            const out = listReadingsOf(realFinder, '一目十行', true);
            expect(out).toHaveLength(4);
            expect(out[0]).toBe('ㄧˊ');
        });

        // ── isNumberWord word-level guard (Branch B guard) ────────────────

        it('二十一世紀 ON → 一 stays ㄧ (isNumberWord guard) '
            + '(Branch B: predecessor word 二十 is all-numeral → 一 keeps 本調; '
            + 'mutation pin: removing isNumberWord guard → 一→ㄧˋ before 世)', async () => {
            const out = listReadingsOf(realFinder, '二十一世紀', true);
            expect(out).toHaveLength(5);
            expect(out[2]).toBe('ㄧ');   // 一 keeps 本調 — predecessor 十∈NUMBER_SET
        });

        it('第十一 ON → 一 stays ㄧ (isNumberWord guard) '
            + '(Branch B: predecessor word 十 is all-numeral)', async () => {
            // 第十一 → 第, 十, 一 each single-char
            // At position 2 (一): meta[1] has isNumberWord=true (十∈NUMBER_SET) → guard fires
            const out = listReadingsOf(realFinder, '第十一', true);
            expect(out).toHaveLength(3);
            expect(out[2]).toBe('ㄧ');  // 本調, guard kept it
        });

        it('統一一下 ON → 一 sequence: word-final ㄧ + sandhi ㄧˊ '
            + '(segmentation: 統一 word-final → no sandhi; 一下 第一個一 before 下→ㄒㄧㄚˋ '
            + '→ ㄧˊ; predecessor 統一 NOT a number word → guard does not fire; '
            + 'mutation pin: word-level guard mis-applied would keep both 一 at 本調)', async () => {
            const out = listReadingsOf(realFinder, '統一一下', true);
            expect(out).toHaveLength(4);
            expect(out[1]).toBe('ㄧ');   // 統一's word-final 一 → no sandhi
            expect(out[2]).toBe('ㄧˊ');  // 一下's 一 → sandhi before 下(4th)
        });

        it('系統一致 ON → 一→ㄧˊ (FMM 系統｜一致; predecessor 統∉NUMBER_SET) '
            + '(segmentation: FMM finds 系統 then 一致; 一致\'s 一 before 致(ㄓˋ 4th) → sandhi; '
            + 'mutation pin: if 系統 is not in the map, FMM falls back to per-char → '
            + '系統 not treated as a word → 統 precedes 一 → isNumberWord=false stays, '
            + 'but the key test is that 一致\'s 一 correctly sandhi\'s)', async () => {
            const out = listReadingsOf(realFinder, '系統一致', true);
            expect(out).toHaveLength(4);
            expect(out[2]).toBe('ㄧˊ');  // 一致's 一 → sandhi before 致(4th)
        });

        // ── readings picked from the text around a word ────────────────────

        it.each([
            // The sandhi reads the picked reading: 一 before ㄏㄤˊ (2nd tone) and ㄏㄨㄟˇ (3rd).
            ['一行字', ['ㄧˋ', 'ㄏㄤˊ', 'ㄗˋ']],
            ['一會兒', ['ㄧˋ', 'ㄏㄨㄟˇ', 'ㄦ']],
            ['換行', ['ㄏㄨㄢˋ', 'ㄏㄤˊ']],
            ['兩行', ['ㄌㄧㄤˇ', 'ㄏㄤˊ']],
        ])('%s → %j', (text, readings) => {
            expect(listReadingsOf(realFinder, text)).toEqual(readings);
        });

        it('picks them with the sandhi off too', () => {
            expect(listReadingsOf(realFinder, '一行字', false)).toEqual(['ㄧ', 'ㄏㄤˊ', 'ㄗˋ']);
        });

        it('a word that is the whole text keeps the reading of the table', () => {
            expect(listReadingsOf(realFinder, '還')).toEqual(['ㄏㄞˊ']);
            expect(listReadingsOf(realFinder, '同行')).toEqual(['ㄊㄨㄥˊ', 'ㄏㄤˊ']);
        });

        it.each([
            // The reading over the word in the book, not the one the table gives it.
            ['換行', 1, 1, ['ㄏㄤˊ']],
            ['把書還給他', 2, 1, ['ㄏㄨㄢˊ']],
            // The sandhi stays inside the word: no 一 or 不 changes by what follows it.
            ['一行字', 0, 1, ['ㄧ']],
            ['一定要去', 0, 2, ['ㄧˊ', 'ㄉㄧㄥˋ']],
            ['a行', 0, 1, ['']],
            // The read-aloud reading of the idiom before the word stays with the idiom.
            ['獨一無二的人', 5, 1, ['ㄖㄣˊ']],
        ])('a tapped word has the reading it has in the text: %s at %d, %d long → %j', (text, start, length, readings) => {
            expect(realFinder.findWordReadings(text, start, length)).toEqual(readings);
        });

        it('a tapped word has no reading before a table was loaded', () => {
            expect(buildReadingAidZhuyinReadingFinder().findWordReadings('換行', 1, 1)).toEqual([]);
        });

        it('a tap still finds the words the table cuts: 換行 is 換 and 行', () => {
            expect(realFinder.findToken('換行', 1)?.tappedWord.text).toBe('行');
        });

        // ── 成語典-gap idiom overrides ─────────────────────────────────────

        it('獨一無二 ON → ㄉㄨˊ ㄧ ㄨˊ ㄦˋ '
            + '(idiom override, Branch A: 一 stays ㄧ 本調; mutation pin: without '
            + 'the override the generic rule would sandhi 一→ㄧˊ before 無ˊ)', async () => {
            const out = listReadingsOf(realFinder, '獨一無二', true);
            expect(out).toHaveLength(4);
            expect(out[0]).toBe('ㄉㄨˊ');
            expect(out[1]).toBe('ㄧ');   // 一 stays 本調 (readAloud == benDiao)
            expect(out[2]).toBe('ㄨˊ');
            expect(out[3]).toBe('ㄦˋ');
        });

        it('說一不二 ON → ㄕㄨㄛ ㄧ ㄅㄨˊ ㄦˋ '
            + '(idiom override, Branch A: 不→ㄅㄨˊ already in col2)', async () => {
            const out = listReadingsOf(realFinder, '說一不二', true);
            expect(out).toHaveLength(4);
            expect(out[1]).toBe('ㄧ');   // 一 stays 本調
            expect(out[2]).toBe('ㄅㄨˊ'); // 不→ㄅㄨˊ from col2 (pre-sandhi'd)
        });

        it('說一不二 OFF → ㄕㄨㄛ ㄧ ㄅㄨˋ ㄦˋ '
            + '(Branch A bypassed by sandhiEnabled=false → col1 benDiao; '
            + '不 stays ㄅㄨˋ — no generic sandhi)', async () => {
            const out = listReadingsOf(realFinder, '說一不二', false);
            expect(out).toHaveLength(4);
            expect(out[2]).toBe('ㄅㄨˋ'); // 不 = 本調 (OFF)
        });

        it('殺一儆百 ON → ㄕㄚ ㄧ ㄐㄧㄥˇ ㄅㄞˇ '
            + '(idiom override, Branch A: 一 stays ㄧ 本調)', async () => {
            const out = listReadingsOf(realFinder, '殺一儆百', true);
            expect(out).toHaveLength(4);
            expect(out[1]).toBe('ㄧ');  // 一 stays 本調
        });
    });

    describe('the context rules fail to load', () => {
        it('the readings of the table are still given, and the failure is logged', async () => {
            const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            const finder = buildReadingAidZhuyinReadingFinder();
            const dictionaries = new FakeReadingDictionaries();
            dictionaries.serveTable(ZHUYIN_TABLE_PATH, '換\tㄏㄨㄢˋ\n行\tㄒㄧㄥˊ\n');
            for (const path of [
                EXTRA_ZHUYIN_TABLE_PATH, VARIANT_TABLE_PATH, EXTRA_VARIANT_TABLE_PATH, WORD_TABLE_PATH,
            ]) {
                dictionaries.serveTable(path, '');
            }
            dictionaries.install();

            await finder.loadTableAsync();
            dictionaries.restore();

            expect(listReadingsOf(finder, '換行')).toEqual(['ㄏㄨㄢˋ', 'ㄒㄧㄥˊ']);
            expect(errorSpy).toHaveBeenCalledTimes(1);
            expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('context rule load failed'));
            errorSpy.mockRestore();
        });
    });

    describe('the longer words fail to load', () => {
        it('the readings of the table are still given, and the failure is logged', async () => {
            const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
            const finder = buildReadingAidZhuyinReadingFinder();
            const dictionaries = new FakeReadingDictionaries();
            dictionaries.serveTable(ZHUYIN_TABLE_PATH, '嘮\tㄌㄠˊ\n叨\tㄉㄠ\n');
            for (const path of [
                EXTRA_ZHUYIN_TABLE_PATH, VARIANT_TABLE_PATH, EXTRA_VARIANT_TABLE_PATH, CONTEXT_TABLE_PATH,
            ]) {
                dictionaries.serveTable(path, '');
            }
            dictionaries.install();

            await finder.loadTableAsync();
            dictionaries.restore();

            expect(listReadingsOf(finder, '嘮嘮叨叨')).toEqual(['ㄌㄠˊ', 'ㄌㄠˊ', 'ㄉㄠ', 'ㄉㄠ']);
            expect(errorSpy).toHaveBeenCalledTimes(1);
            expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('word reading load failed'));
            errorSpy.mockRestore();
        });
    });

    describe('the shipped longer words', () => {
        let realFinder: ReadingAidZhReadingFinder;

        beforeAll(async () => {
            const [mapText, rulesText, wordsText] = [
                'taiwan_reading_map.txt', 'taiwan_context_rules.txt', 'taiwan_word_readings.txt',
            ].map((name) => fs.readFileSync(resolveRepoPath(`data/reading-map/${name}`), 'utf-8'));
            realFinder = await makeZhuyinFinder(mapText, rulesText, wordsText);
        });

        it.each([
            ['便嘮嘮叨叨纏夾不清', 1, ['ㄌㄠˊ', '˙ㄌㄠ', 'ㄉㄠ', 'ㄉㄠ']],
            ['那參將走了', 1, ['ㄘㄢ', 'ㄐㄧㄤˋ']],
            // The 一 is still changed by the tone 個 has on its own.
            ['有一個。', 1, ['ㄧˊ', '˙ㄍㄜ']],
            // 個人 is a word of the table; its 個 is still the one of 一個.
            ['有一個人', 1, ['ㄧˊ', '˙ㄍㄜ', 'ㄖㄣˊ']],
            // The dictionary's word, over the rules for 子.
            ['國子監前', 0, ['ㄍㄨㄛˊ', 'ㄗˇ', 'ㄐㄧㄢˋ']],
            // A rule for 罷 after 他 or 將 before 輩 gives way to the word too.
            ['他罷官回家', 1, ['ㄅㄚˋ', 'ㄍㄨㄢ']],
            ['歷代名將輩出', 2, ['ㄇㄧㄥˊ', 'ㄐㄧㄤˋ']],
            // 一場春夢 is an idiom with a read-aloud form of its own (ㄔㄤˇ).
            ['富貴一場春夢', 3, ['ㄔㄤˊ']],
            // Two words that only meet by chance are left out of the file.
            ['他說的是我', 2, ['˙ㄉㄜ', 'ㄕˋ']],
            // 任何 is a word of the table, so 在任 is never read out of it.
            ['在任何地方', 0, ['ㄗㄞˋ', 'ㄖㄣˋ', 'ㄏㄜˊ']],
        ])('%s from %d is read %j', (text, start, readings) => {
            expect(realFinder.findWordReadings(text, start, readings.length)).toEqual(readings);
        });

        it('every word is read as its line says', () => {
            // One that is not: the file is older than the table or the rules; generate it again.
            const lines = fs.readFileSync(resolveRepoPath('data/reading-map/taiwan_word_readings.txt'), 'utf-8')
                .split('\n').filter((line) => line !== '' && !line.startsWith('#'));
            const misread = lines.filter((line) => {
                const [word, reading] = line.split('\t');
                return listReadingsOf(realFinder, word, false).join(' ') !== reading;
            });

            expect(lines.length).toBeGreaterThan(10000);
            expect(misread).toEqual([]);
        });

        it('a tap still finds the words the table cuts: 嘮嘮叨叨 is 嘮, 嘮叨 and 叨', () => {
            expect(realFinder.findToken('嘮嘮叨叨', 1)?.tappedWord.text).toBe('嘮叨');
        });
    });

    describe('a Chinese group has no whole-word reading (Japanese only)', () => {
        it('every group of a Han text has wholeReading null', async () => {
            const finder = await makeZhuyinFinder(writeMapText(makeZhuyinPolyMap()));

            const groups = finder.findReadingGroups('銀行音樂', true);

            expect(groups.length).toBeGreaterThan(0);
            expect(groups.map((group) => group.wholeReading)).toEqual(groups.map(() => null));
        });
    });
});
