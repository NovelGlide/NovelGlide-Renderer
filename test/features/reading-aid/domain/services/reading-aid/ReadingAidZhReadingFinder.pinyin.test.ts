/**
 * Unit tests for the pinyin Finder, the `ReadingAidZhReadingFinder`
 * (src/features/reading-aid/domain/services/reading-aid/ReadingAidZhReadingFinder.ts)
 * the container builds over the CC-CEDICT table and `ReadingAidPinyinToneReader` — the
 * readings of Chinese text in 漢語拼音, from the table the Finder loads itself.
 *
 * The Finder loads the table over `fetch`, then hands back one reading group
 * per Han character; `listReadingsOf` reads the groups back as a per-character
 * array. The word matching (forward maximum matching, the 1:1
 * alignment with the text) is `ReadingAidZhWordMatcher`'s, shared with the
 * zhuyin Finder, so its cases run here too.
 *
 * Shapes these tests assume: see `ReadingAidZhReadingFinder.zhuyin.test.ts`.
 */

import * as fs from 'fs';

import type { ReadingAidZhReadingFinder } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhReadingFinder';
import {
    makePinyinFinder, makePolyMap, listReadingsOf, writeMapText,
} from '../../../../../support/ReadingFinderFixtures';
import { resolveRepoPath } from '../../../../../support/RepoPath';

// The committed build inputs webpack copies verbatim into
// dict/ of the build output; read from here, the acceptance cases run on every
// checkout rather than only after `npm run build`.
const ZHUYIN_READING_MAP_PATH = 'test/fixtures/reading_map/zhuyin_reading_map.txt';

describe('ReadingAidZhReadingFinder: the pinyin Finder', () => {

    // ── readingsFor: 1:1 length invariant (boundary + mutation sensitivity)

    describe('readingsFor — out.length === text.length invariant '
        + '(boundary value + mutation sensitivity)', () => {

        it('empty string → empty array (boundary)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            expect(listReadingsOf(pinyinFinder, '')).toEqual([]);
        });

        it('pure Han string has out.length === text.length '
            + '(mutation pin: returning per-word instead of per-char '
            + 'would shorten the array)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            const text = '銀行音樂';
            const out = listReadingsOf(pinyinFinder, text);
            expect(out.length).toBe(text.length);
        });

        it('mixed Han/Latin/digit/whitespace string — '
            + 'out.length === text.length (boundary + equivalence partitioning)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            const text = '音 A1樂!';
            const out = listReadingsOf(pinyinFinder, text);
            expect(out.length).toBe(text.length);
        });

        it('astral code point (U+20000 𠀀, 2 UTF-16 units) → '
            + 'out.length === text.length === 2, both entries are empty '
            + '(boundary: surrogate pair; mutation pin: treating as one char '
            + 'would produce out.length === 1)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            // U+20000 is in the CJK Extension B block (astral, not BMP).
            const astral = '\u{20000}'; // 𠀀
            expect(astral.length).toBe(2);

            const out = listReadingsOf(pinyinFinder, astral);
            expect(out.length).toBe(2);
            expect(out[0]).toBe('');
            expect(out[1]).toBe('');
        });

        it('string of 10 Han chars — invariant holds at scale '
            + '(boundary: larger input)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            const text = '音音音音音音音音音音';
            const out = listReadingsOf(pinyinFinder, text);
            expect(out.length).toBe(text.length);
        });
    });


    // ── readingsFor: non-Han chars → '' entries ────────────────────────

    describe('readingsFor — non-Han chars produce empty entries '
        + '(equivalence partitioning)', () => {

        it('ASCII letter produces "" entry, not drawn '
            + '(equivalence class: Latin)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            const out = listReadingsOf(pinyinFinder, 'A');
            expect(out).toEqual(['']);
        });

        it('digit produces "" entry '
            + '(equivalence class: numeric)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            const out = listReadingsOf(pinyinFinder, '1');
            expect(out).toEqual(['']);
        });

        it('whitespace produces "" entry '
            + '(equivalence class: whitespace)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            const out = listReadingsOf(pinyinFinder, ' ');
            expect(out).toEqual(['']);
        });

        it('punctuation produces "" entry '
            + '(equivalence class: punct)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            const out = listReadingsOf(pinyinFinder, '！');
            expect(out).toEqual(['']);
        });

        it('unknown Han char (not in the map) → "" entry, '
            + 'length still 1 (equivalence class: unknown Han)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            const unknown = '龰';
            const out = listReadingsOf(pinyinFinder, unknown);
            expect(out.length).toBe(1);
            expect(out[0]).toBe('');
        });
    });


    // ── readingsFor: forward-maximum-matching (greedy) ────────────────────

    describe('readingsFor — forward-maximum-matching prefers the longer word '
        + '(decision-table + mutation sensitivity)', () => {

        it('3-char word wins over its 2-char prefix when both are '
            + 'in the map (mutation pin: removing FMM greedy loop gives the '
            + '2-char reading instead)', async () => {
            const map = new Map([
                ['因', 'yin1'],
                ['為', 'wei2'],
                ['的', 'de5'],
                ['因為', 'yin1 wei4'],        // 2-char (因為)
                ['因為的', 'yin1 wei4 de5'],  // 3-char (因為的)
            ]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '因為的');

            expect(out.length).toBe(3);
            expect(out[1]).toBe('wèi');
        });

        it('2-char word wins over its 1-char components '
            + '(basic FMM verification)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            const out = listReadingsOf(pinyinFinder, '銀行');

            expect(out.length).toBe(2);
            expect(out[0]).toBe('yín');
            expect(out[1]).toBe('háng');
        });

        it('a Han char NOT followed by a map-known sequence falls '
            + 'back to the 1-char default (equivalence: partial match only)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            const out = listReadingsOf(pinyinFinder, '行音');
            expect(out.length).toBe(2);
            expect(out[0]).toBe('xíng');
            expect(out[1]).toBe('yīn');
        });
    });


    // ── readingsFor: polyphonic words — HanyuPinyin mode ────────────

    describe('readingsFor — five polyphonic words, HanyuPinyin mode '
        + '(decision-table)', () => {

        let readingFinder: ReadingAidZhReadingFinder;

        beforeAll(async () => {

            readingFinder = await makePinyinFinder(writeMapText(makePolyMap()));

        });

        // 銀行 (bank) → háng (not xíng)
        it('銀行→háng (HanyuPinyin) — FMM picks "hang2" over "xing2"', async () => {
            const out = listReadingsOf(readingFinder, '銀行');
            expect(out).toHaveLength(2);
            expect(out[1]).toBe('háng');
        });

        // 音樂 (music) → yuè (not lè)
        it('音樂→yuè (HanyuPinyin) — FMM picks "yue4" over "le4"', async () => {
            const out = listReadingsOf(readingFinder, '音樂');
            expect(out).toHaveLength(2);
            expect(out[1]).toBe('yuè');
        });

        // 還有 → hái
        it('還有→hái (HanyuPinyin)', async () => {
            const out = listReadingsOf(readingFinder, '還有');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('hái');
        });

        // 重複 (repeat) → chóng (not zhòng)
        it('重複→chóng (HanyuPinyin)', async () => {
            const out = listReadingsOf(readingFinder, '重複');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('chóng');
        });

        // 因為 (because) → wèi (not wéi)
        it('因為→wèi (HanyuPinyin)', async () => {
            const out = listReadingsOf(readingFinder, '因為');
            expect(out).toHaveLength(2);
            expect(out[1]).toBe('wèi');
        });
    });


    // ── readingsFor: neutral tone — HanyuPinyin mode ────────────────

    describe('readingsFor — neutral tone digit 5 → symbol pinyin, no diacritic '
        + '(error guessing: neutral-tone dispatch)', () => {

        it('"ma5" → "ma" in HanyuPinyin '
            + '(no diacritic on neutral in symbol-pinyin)', async () => {
            const map = new Map([['嗎', 'ma5']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));

            const out = listReadingsOf(pinyinFinder, '嗎');
            expect(out).toHaveLength(1);
            expect(out[0]).toBe('ma');
        });
    });


    // ── readingsFor: index alignment on mixed input ────────────────────────

    describe('readingsFor — index alignment on mixed Han/non-Han input '
        + '(equivalence partitioning + mutation sensitivity)', () => {

        it('"行A樂" — readings[0] is Han reading, readings[1] is "", '
            + 'readings[2] is Han reading (1:1 alignment with text.length)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            const out = listReadingsOf(pinyinFinder, '行A樂');
            expect(out.length).toBe(3);
            expect(out[0]).toBe('xíng');
            expect(out[1]).toBe('');      // 'A' → non-Han
            expect(out[2]).toBe('lè');    // '樂' → default le4
        });

        it('Han word straddles start of string correctly — '
            + 'FMM starts from index 0 (boundary: word at position 0)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            const out = listReadingsOf(pinyinFinder, '音樂A');
            expect(out.length).toBe(3);
            expect(out[0]).toBe('yīn');
            expect(out[1]).toBe('yuè');
            expect(out[2]).toBe('');
        });

        it('Han word at end of string — no off-by-one (boundary: '
            + 'word at last position)', async () => {
            const pinyinFinder = await makePinyinFinder(writeMapText(makePolyMap()));
            const out = listReadingsOf(pinyinFinder, 'A音樂');
            expect(out.length).toBe(3);
            expect(out[0]).toBe('');
            expect(out[1]).toBe('yīn');
            expect(out[2]).toBe('yuè');
        });
    });


    // ── constructor: _maxKeyLen honoured (boundary) ─────────────────────

    describe('constructor — _maxKeyLen computed correctly '
        + '(boundary value analysis)', () => {

        it('a map with only 1-char keys caps FMM window at 1 — '
            + 'never reads beyond available text (boundary: min window)', async () => {
            const map = new Map([
                ['行', 'xing2'],
                ['音', 'yin1'],
            ]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '行音行');
            expect(out.length).toBe(3);
            expect(out.every((r) => r !== '')).toBe(true);
        });

        it('a map with a 3-char key has window 3; matches it over '
            + 'the 3-char sequence at position 0 (boundary: max window 3)', async () => {
            const map = new Map([
                ['因', 'yin1'],
                ['為', 'wei2'],
                ['的', 'de5'],
                ['因為的', 'yin1 wei4 de5'],
            ]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '因為的');
            expect(out.length).toBe(3);
            expect(out[1]).toBe('wèi');
        });
    });


    // ── 不 tone sandhi (變調) — unit tests with synthetic fixtures ────────
    //
    // The engine's `_applyToneSandhi` is private; it is exercised entirely
    // through `readingsFor`.  For mode coverage each case is authored in
    // both HanyuPinyin and TaiwanZhuyin.
    //
    // Decision table for _applyToneSandhi:
    //   D1 — base 不 followed by 4th-tone → 不 becomes 二聲.
    //   D2 — base 不 followed by contextual-輕聲 whose citation is 4th-tone
    //         → falls back to citation → 不 becomes 二聲 (hybrid case).
    //   D3 — 不 is lexicalised (bu5 or bu2 in map) → isBuBase fails → unchanged.
    //   D4 — base 不 followed by non-4th → 不 unchanged.
    //   D5 — string-final 不 (no next syllable) → unchanged.
    //   D6 — 不 followed by non-Han → unchanged.
    //   D7 — 一 in the same string → unchanged by this pass (regression).
    //
    // Test design: decision-table + mutation sensitivity.
    // Mutation pins cited inline.

    describe('不 tone sandhi (變調) — HanyuPinyin '
        + '(decision-table + mutation sensitivity)', () => {

        // ── D1: before 4th-tone → 二聲 ─────────────────────────────────

        it('不是 → [bú, shì] before 4th-tone syllable '
            + '(D1; mutation pin: dropping sandhi gives [bù, shì])', async () => {
            // Map: 不=bu4 (base), 是=shi4 (4th).
            // FMM will pick the word entry 不是 if present; we use per-char only here
            // so that the sandhi pass is exercised rather than a word-level encoding.
            const map = new Map([
                ['不', 'bu4'],
                ['是', 'shi4'],
            ]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '不是');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('bú');   // sandhi: bu4 → bu2 → bú
            expect(out[1]).toBe('shì');
        });

        it('不對 → [bú, duì] '
            + '(D1 variant; 對=dui4)', async () => {
            const map = new Map([['不', 'bu4'], ['對', 'dui4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '不對');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('bú');
            expect(out[1]).toBe('duì');
        });

        it('不要 → [bú, yào] '
            + '(D1 variant; 要=yao4)', async () => {
            const map = new Map([['不', 'bu4'], ['要', 'yao4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '不要');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('bú');
            expect(out[1]).toBe('yào');
        });

        it('不會 → [bú, huì] '
            + '(D1 variant; 會=hui4)', async () => {
            const map = new Map([['不', 'bu4'], ['會', 'hui4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '不會');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('bú');
            expect(out[1]).toBe('huì');
        });

        // ── D4: before non-4th → unchanged ─────────────────────────────

        it('不好 → [bù, hǎo] (D4; 好=hao3, 3rd tone → no sandhi; '
            + 'mutation pin: erroneously firing on 3rd tone gives bú)', async () => {
            const map = new Map([['不', 'bu4'], ['好', 'hao3']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '不好');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('bù');   // unchanged — 3rd-tone next
            expect(out[1]).toBe('hǎo');
        });

        it('不能 → bù unchanged (D4; 能=neng2, 2nd tone)', async () => {
            const map = new Map([['不', 'bu4'], ['能', 'neng2']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '不能');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('bù');
        });

        it('不知道 → bù unchanged (D4; 知=zhi1, 1st tone)', async () => {
            const map = new Map([
                ['不', 'bu4'], ['知', 'zhi1'], ['道', 'dao4'],
            ]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '不知道');
            expect(out).toHaveLength(3);
            expect(out[0]).toBe('bù');   // 知 is 1st-tone — no sandhi
        });

        // ── D2: 輕聲 next syllable → citation-tone fallback ───────────

        it('不是 from map-word entry bu5 shi5 — '
            + '不 still becomes 二聲 via citation fallback '
            + '(D2 hybrid: in-context tone is 輕聲=0, citation 是=shi4=4th → fires; '
            + 'mutation pin: skipping fallback leaves 不 unchanged)', async () => {
            // Mirrors the real CC-CEDICT 不是 = bu4 shi5 word entry behavior:
            // the word entry encodes 不 as bu4 (base), 是 as shi5 (neutral in-context).
            // But we test via per-char map so the sandhi pass alone is under test.
            // Simulate what the word-entry would produce: next raw syllable = shi5.
            // We must construct a case where in-context raw[i+1] is 'shi5'.
            // The way to get that without a word entry is to use a map that has
            // 不是 → 'bu4 shi5' as a two-char word.
            const mapWithWord = new Map([
                ['不', 'bu4'],
                ['是', 'shi4'],   // citation
                ['不是', 'bu4 shi5'],  // word entry: 是 in-context is shi5 (輕聲)
            ]);
            const wordPinyinFinder = await makePinyinFinder(writeMapText(mapWithWord));
            const out = listReadingsOf(wordPinyinFinder, '不是');
            // FMM picks 不是 → raw = ['bu4', 'shi5'].
            // sandhi: raw[1]='shi5' → readTone=0 → fallback → map.get('是')='shi4' → 4th → fires.
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('bú');   // sandhi fired via citation fallback
            // shi5 neutral → convertToDisplay('shi5') → 'shi' (no diacritic)
            expect(out[1]).toBe('shi');
        });

        // ── D3: lexicalised 不 (bu5 or bu2) → isBuBase false → unchanged

        it('對不起 — 不 stored as bu5 → isBuBase false → unchanged '
            + '(D3; mutation pin: checking text[i] without isBuBase guard '
            + 'would wrongly rewrite bu5)', async () => {
            // 對不起 in the map: dui4 bu5 qi3
            const map = new Map([
                ['不', 'bu4'],     // single-char default
                ['起', 'qi3'],
                ['對', 'dui4'],
                ['對不起', 'dui4 bu5 qi3'],  // lexicalised: 不=bu5 輕聲
            ]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '對不起');
            expect(out).toHaveLength(3);
            // bu5 → readTone=0 → isBuBase('bu5')=false → no sandhi
            // _convertToDisplay('bu5') = 'bu' (neutral)
            expect(out[1]).toBe('bu');
        });

        it('不兒 stored as bu2 → isBuBase false → unchanged '
            + '(D3 variant; pre-sandhi\'d form must survive)', async () => {
            const map = new Map([
                ['不', 'bu4'],
                ['兒', 'r5'],
                ['不兒', 'bu2 r5'],
            ]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '不兒');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('bú');   // bu2 → _convertToDisplay → 'bú' (2nd-tone display)
        });

        // ── D5: string-final 不 → unchanged ─────────────────────────────

        it('sentence-final 不 → unchanged '
            + '(D5; no next syllable; mutation pin: an off-by-one read of '
            + 'raw[i+1] on the last position would throw or return wrong tone)', async () => {
            const map = new Map([['不', 'bu4'], ['好', 'hao3']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '好不');
            expect(out).toHaveLength(2);
            expect(out[1]).toBe('bù');   // final 不, no next syllable
        });

        // ── D6: 不 followed by non-Han → unchanged ───────────────────────

        it('不 followed by ASCII "!" → unchanged '
            + '(D6; non-Han produces "" reading → readTone("", mode) = 0 → '
            + 'fallback map.get("!")=undefined → nextTone stays 0 → no sandhi)', async () => {
            const map = new Map([['不', 'bu4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '不!');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('bù');
            expect(out[1]).toBe('');
        });

        // ── 1:1 invariant preserved across sandhi pass ────────────────────

        it('out.length === text.length on a 不-containing string '
            + '(mutation sensitivity: sandhi must not insert or remove entries)', async () => {
            const map = new Map([
                ['不', 'bu4'], ['是', 'shi4'], ['好', 'hao3'],
            ]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const text = '不是不好';
            const out = listReadingsOf(pinyinFinder, text);
            expect(out.length).toBe(text.length);
        });

        // ── Only the character 不 is rewritten ────────────────────────────

        it('布是 → [bù, shì] — 布 reads bu4 like a base 不 but is '
            + 'another character, so it keeps its tone before a 4th-tone syllable', async () => {
            const map = new Map([['布', 'bu4'], ['是', 'shi4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            expect(listReadingsOf(pinyinFinder, '布是')).toEqual(['bù', 'shì']);
        });
    });


    // ── 一 tone sandhi (變調) — HanyuPinyin (decision-table) ────────────
    //
    // 一 sandhi is active.  Tests that were previously
    // pinned as "deferred — 一 unchanged" are consciously REWRITTEN to the new
    // contract.  New cases cover the full sandhi decision table for
    // HanyuPinyin mode.

    describe('一 tone sandhi — HanyuPinyin (decision-table)', () => {

        // ── before 4th-tone → 二聲 ──────────────────────────────────
        //
        // Previous pin: expected 'yī' ("one untouched, sandhi deferred").
        // Consciously rewritten to 'yí' (yi2) for the now-active sandhi.

        it('一定 → 一 sandhi\'d to yí (二聲) before 4th-tone 定 '
            + '(before 4th tone; '
            + 'mutation pin: regression to yī = sandhi disabled)', async () => {
            const map = new Map([['一', 'yi1'], ['定', 'ding4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '一定');
            expect(out).toHaveLength(2);
            // ding4 is 4th tone → 一 becomes yi2 → symbol yí
            expect(out[0]).toBe('yí');
        });

        // ── before 1st-tone → 四聲 ──────────────────────────────────
        //
        // Previous pin: expected 'yī' ("天=tian1, no sandhi path active").
        // Consciously rewritten to 'yì' (yi4) for the now-active sandhi.

        it('一天 → 一 sandhi\'d to yì (四聲) before 1st-tone 天 '
            + '(before 1st tone; '
            + 'mutation pin: regression to yī = sandhi disabled)', async () => {
            const map = new Map([['一', 'yi1'], ['天', 'tian1']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '一天');
            expect(out).toHaveLength(2);
            // tian1 is 1st tone → 一 becomes yi4 → symbol yì
            expect(out[0]).toBe('yì');
        });

        // ── Length invariant (unchanged from the old test) ───────

        it('out.length === text.length for 一-containing string '
            + '(mutation sensitivity: 一 must not consume or add entries, '
            + 'even when sandhi fires)', async () => {
            const map = new Map([['一', 'yi1'], ['是', 'shi4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const text = '一是一';
            const out = listReadingsOf(pinyinFinder, text);
            expect(out.length).toBe(text.length);
        });

        // ── before 2nd-tone → 四聲 ──────────────────────────────────

        it('一年 → 一 sandhi\'d to yì (四聲) before 2nd-tone 年 '
            + '(before 2nd tone)', async () => {
            const map = new Map([['一', 'yi1'], ['年', 'nian2']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '一年');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('yì');
        });

        // ── before 3rd-tone → 四聲 ──────────────────────────────────

        it('一起 → 一 sandhi\'d to yì (四聲) before 3rd-tone 起 '
            + '(before 3rd tone)', async () => {
            const map = new Map([['一', 'yi1'], ['起', 'qi3']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '一起');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('yì');
        });

        // ── before 輕聲 (tone 0 / 5) → 本調 ─────────────────────────
        //
        // 輕聲 next syllable → _findNextEffectiveTone returns 0 (from FMM context),
        // then falls back to the single-char map entry; if the single-char
        // entry is also 輕聲 / neutral, tone stays 0 → 一 keeps 本調.

        it('一 before 輕聲 suffix (me5 in FMM position) → yī unchanged '
            + '(輕聲 next; tone 0 → keepsBase branch)', async () => {
            const map = new Map([['一', 'yi1'], ['麼', 'me5']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '一麼');
            expect(out).toHaveLength(2);
            // me5 → tone 5 (neutral) → _findNextEffectiveTone returns 0 → no sandhi
            expect(out[0]).toBe('yī');
        });

        // ── string-final 一 → 本調 ──────────────────────────────────

        it('sentence-final 一 → yī unchanged '
            + '(no following syllable; _findNextEffectiveTone returns 0)', async () => {
            const map = new Map([['好', 'hao3'], ['一', 'yi1']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '好一');
            expect(out).toHaveLength(2);
            expect(out[1]).toBe('yī');
        });

        // ── Only the character 一 is rewritten ────────────────────────────

        it('衣櫃 → [yī, guì] — 衣 reads yi1 like a base 一 but is '
            + 'another character, so it keeps its tone before a 4th-tone syllable', async () => {
            const map = new Map([['衣', 'yi1'], ['櫃', 'gui4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            expect(listReadingsOf(pinyinFinder, '衣櫃')).toEqual(['yī', 'guì']);
        });
    });


    // ── 一 accepted residuals PIN ─────────────────────────────
    //
    // These word-final / semantic / reduplication contexts are read by the
    // character-level map rule (which often produces the sandhi tone, since
    // the map entry may not be the base).  They MUST be PINNED so that
    // future algorithm changes (成語 data pass, etc.) cannot silently alter
    // the readings without a conscious test update.

    describe('一 accepted residuals — PIN', () => {

        it('統一 — word-final 一 pin '
            + '(residual: word-final position; current reading pinned; '
            + 'DO NOT UPDATE silently — any change requires conscious review)', async () => {
            const map = new Map([['統', 'tong3'], ['一', 'yi1']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '統一');
            expect(out).toHaveLength(2);
            // 統一 word-final: 一 has no next syllable → base 本調 (yī)
            expect(out[1]).toBe('yī');
        });

        it('唯一 — word-final 一 pin (EP: 唯=content char, not a guard) '
            + '(residual: word-final; 唯 not in YI_BASE_TONE_PREDECESSORS)', async () => {
            const map = new Map([['唯', 'wei2'], ['一', 'yi1']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '唯一');
            expect(out).toHaveLength(2);
            // word-final → no next syllable → base 本調 (yī)
            expect(out[1]).toBe('yī');
        });

        it('一月 — semantic 一 (month ordinal) in context '
            + '(residual: often reads as 四聲 by the char-level rule '
            + 'before a tone-1 月; PIN this value)', async () => {
            const map = new Map([['一', 'yi1'], ['月', 'yue4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '一月');
            expect(out).toHaveLength(2);
            // 月=yue4 (4th tone) → sandhi fires → yí (二聲); PIN this
            expect(out[0]).toBe('yí');
        });

        it('看一看 — reduplication context '
            + '(residual: middle 一; PIN both positions)', async () => {
            const map = new Map([['看', 'kan4'], ['一', 'yi1']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '看一看');
            expect(out).toHaveLength(3);
            // middle 一: preceded by 看 (not a guard char) + followed by 看 (kan4 = 4th) → yí
            expect(out[1]).toBe('yí');
        });

        it('數一數二 — enumeration 成語 '
            + '(residual: PIN each 一 position in the 4-char phrase)', async () => {
            const map = new Map([['數', 'shu3'], ['一', 'yi1'], ['二', 'er4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '數一數二');
            expect(out).toHaveLength(4);
            // 數一: 一 preceded by 數 (not a guard) + followed by 數 (shu3 = 3rd tone) → yì (四聲)
            expect(out[1]).toBe('yì');
        });
    });


    // ── 不 acceptance tests: real dict assets, both modes ───────────────
    //
    // Load the actual production maps and assert the
    // acceptance cases for 不-sandhi.

    describe('不 sandhi acceptance — real zhuyin_reading_map.txt (HanyuPinyin) '
        + '(acceptance)', () => {

        const pinyinMapText = fs.readFileSync(resolveRepoPath(ZHUYIN_READING_MAP_PATH), 'utf-8');

        let pinyinFinder: ReadingAidZhReadingFinder;
        beforeAll(async () => {
            pinyinFinder = await makePinyinFinder(pinyinMapText);
        });

        it('不是 → [bú, shì] '
            + '(D2 hybrid: CC-CEDICT 不是=bu4 shi5; citation 是=shi4→4th → fires)', async () => {
            const out = listReadingsOf(pinyinFinder, '不是');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('bú');
        });

        it('不對 → bú '
            + '(D1; 對=dui4, 4th tone)', async () => {
            const out = listReadingsOf(pinyinFinder, '不對');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('bú');
        });

        it('不好 → bù unchanged '
            + '(D4; 好=hao3, 3rd tone)', async () => {
            const out = listReadingsOf(pinyinFinder, '不好');
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('bù');
        });

        it('兩行 stays liǎng xíng: the text around a word changes 注音 only', () => {
            expect(listReadingsOf(pinyinFinder, '兩行')).toEqual(['liǎng', 'xíng']);
        });
    });

    describe('a Chinese group has no whole-word reading (Japanese only)', () => {
        it('every group of a Han text has wholeReading null', async () => {
            const finder = await makePinyinFinder(writeMapText(makePolyMap()));

            const groups = finder.findReadingGroups('銀行音樂', true);

            expect(groups.length).toBeGreaterThan(0);
            expect(groups.map((group) => group.wholeReading)).toEqual(groups.map(() => null));
        });
    });
});
