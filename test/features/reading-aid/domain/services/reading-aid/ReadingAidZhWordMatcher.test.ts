/**
 * Unit tests for `ReadingAidZhWordMatcher`
 * (src/features/reading-aid/domain/services/reading-aid/ReadingAidZhWordMatcher.ts) — the longest-
 * word matching and the 成語典 read-aloud forms, shared by the zhuyin and the
 * pinyin Finder; the matcher no longer turns readings into display form or
 * applies 一/不 sandhi (`ReadingAidPinyinToneReader`, `ReadingAidToneSandhiRule`).
 *
 * The blocks below that read readings (table parsing, the guard of a number
 * word before 一, the sandhi switch, the mode contract) are the ones that use
 * both notations; each runs through the zhuyin and the pinyin Finder.
 * `findToken` is the tap-to-lookup word boundary; the matcher keeps no table
 * and knows no reading mode: each call is handed the table.
 *
 * Shapes these tests assume: see `ReadingAidZhReadingFinder.zhuyin.test.ts`; a
 * table is built with `wordMatcher.buildTable(map)` or parsed with
 * `wordMatcher.parseTable(text)`.
 */

import {
    makePinyinFinder, makePolyMap, makeZhuyinFinder, listReadingsOf, writeMapText,
} from '../../../../../support/ReadingFinderFixtures';
import { ReadingAidZhVariantMapper } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhVariantMapper';
import { ReadingAidZhWordMatcher } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhWordMatcher';
import { ReadingAidToneSandhiEntity } from '@src/features/reading-aid/domain/entities/ReadingAidToneSandhiEntity';
import { ReadingAidZhVariantTableEntity } from '@src/features/reading-aid/domain/entities/ReadingAidZhVariantTableEntity';
import { ReadingAidBookWordEntity } from '@src/features/reading-aid/domain/entities/ReadingAidBookWordEntity';
import { ReadingAidZhWordMatchEntity } from '@src/features/reading-aid/domain/entities/ReadingAidZhWordMatchEntity';

const NO_VARIANTS = new ReadingAidZhVariantTableEntity(new Map());

describe('ReadingAidZhWordMatcher', () => {
    const wordMatcher = new ReadingAidZhWordMatcher(new ReadingAidZhVariantMapper());

    // ── variants: which spelling wins ──

    describe('match — variant characters', () => {
        const variants = new ReadingAidZhVariantTableEntity(new Map([['乙', ['甲']]]));

        it('at the same length the spelling of the book wins over the standard one', () => {
            const table = wordMatcher.buildTable(new Map([['甲丙', 'a b'], ['乙丙', 'c d']]));
            expect(wordMatcher.match(table, variants, '乙丙').syllables).toEqual(['c', 'd']);
            expect(wordMatcher.listStandardForms(table, variants, '乙丙')).toEqual([]);
        });

        it('a longer word in the standard spelling wins over a shorter one as spelled', () => {
            const table = wordMatcher.buildTable(new Map([['甲丙丁', 'a b c'], ['乙丙', 'd e']]));
            expect(wordMatcher.match(table, variants, '乙丙丁').syllables).toEqual(['a', 'b', 'c']);
        });
    });

    // ── parseTable: parsing (equivalence partitioning + error guessing) ──

    describe('parseTable — map-text parsing '
        + '(equivalence partitioning + error guessing)', () => {

        it('lines starting with "#" are skipped — they do not '
            + 'become map entries (error guessing: header-line guard)', async () => {
            const text = '# CC-CEDICT reading map\n行\txing2\n';
            const pinyinFinder = await makePinyinFinder(text);

            const out = listReadingsOf(pinyinFinder, '行');
            expect(out.length).toBe(1);
            expect(out[0]).toBe('xíng');
        });

        it('blank lines are skipped '
            + '(error guessing: blank-line guard)', async () => {
            const text = '\n\n行\txing2\n\n';
            const pinyinFinder = await makePinyinFinder(text);

            const out = listReadingsOf(pinyinFinder, '行');
            expect(out).toHaveLength(1);
            expect(out[0]).toBe('xíng');
        });

        it('tab is the field delimiter — splits on the FIRST tab '
            + '(error guessing: tab-split)', async () => {
            const text = '行\txing2\n';
            const pinyinFinder = await makePinyinFinder(text);

            const out = listReadingsOf(pinyinFinder, '行');
            expect(out[0]).toBe('xíng');
        });

        it('multi-character surface keys are supported '
            + '(equivalence partitioning: 2-char word entry)', async () => {
            const text = '行\txing2\n銀行\tyin2 hang2\n';
            const pinyinFinder = await makePinyinFinder(text);

            const out = listReadingsOf(pinyinFinder, '銀行');
            // FMM picks "銀行" (length 2) over each char default.
            expect(out.length).toBe(2);
            expect(out[0]).toBe('yín');
            expect(out[1]).toBe('háng');
        });

        it('empty map text produces an engine that returns empty '
            + 'readings for all Han chars (boundary: zero-entry map)', async () => {
            const pinyinFinder = await makePinyinFinder('');

            const out = listReadingsOf(pinyinFinder, '漢');
            expect(out).toEqual(['']);
        });

        it('malformed line (no tab) → console.warn + skip, '
            + 'the entry does not appear in the map '
            + '(error guessing: malformed-entry recovery)', async () => {
            const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
            // "行xing2" has no tab separator.
            const text = '行xing2\n音\tyin1\n';
            const pinyinFinder = await makePinyinFinder(text);

            // Malformed "行xing2" must NOT be in the map.
            const outHang = listReadingsOf(pinyinFinder, '行');
            expect(outHang[0]).toBe(''); // not in map → unknown

            // Valid "音\tyin1" must be present.
            const outYin = listReadingsOf(pinyinFinder, '音');
            expect(outYin[0]).toBe('yīn');

            // console.warn must have been called for the malformed line.
            expect(warnSpy).toHaveBeenCalled();
            warnSpy.mockRestore();
        });

        it('TaiwanZhuyin parseTable emits stored 注音 verbatim '
            + '(mode contract: no conversion applied)', async () => {
            const text = '行\tㄒㄧㄥˊ\n銀行\tㄧㄣˊ ㄏㄤˊ\n';
            const zhuyinFinder = await makeZhuyinFinder(text);

            const out = listReadingsOf(zhuyinFinder, '行');
            expect(out[0]).toBe('ㄒㄧㄥˊ');
        });
    });


    // ── mode contract: TaiwanZhuyin vs HanyuPinyin ──────────────────

    describe('mode contract — TaiwanZhuyin emits verbatim; '
        + 'HanyuPinyin converts to symbol (decision-table)', () => {

        it('same map entry "yin2" dispatched differently by mode — '
            + 'HanyuPinyin gives "yín", TaiwanZhuyin gives "yin2" verbatim '
            + '(mutation pin: swapping mode paths would silently emit '
            + 'wrong output for each mode)', async () => {
            const map = new Map([['銀', 'yin2']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));

            expect(listReadingsOf(pinyinFinder, '銀')[0]).toBe('yín');
            // TaiwanZhuyin emits stored value verbatim — 'yin2' is stored
            expect(listReadingsOf(zhuyinFinder, '銀')[0]).toBe('yin2');
        });
    });


    // ── 一 guard: ordinal/number predecessors → 本調 (keepsYiBaseTone) ──────

    describe('一 guard: ordinal/number predecessor keeps 本調 (keepsYiBaseTone)', () => {

        it('第一 + 4th-tone next → 一 stays yi1 (本調) '
            + '(guard: 第 is in YI_BASE_TONE_PREDECESSORS; mutation pin: '
            + '一 sandhi\'d = guard branch skipped)', async () => {
            // 定 = ding4 (4th); without the guard 一 would become yi2
            const map = new Map([['第', 'di4'], ['一', 'yi1'], ['定', 'ding4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '第一定');
            expect(out).toHaveLength(3);
            expect(out[1]).toBe('yī');  // 第一 → 一 keeps 本調
        });

        it('十一 + 4th-tone next → 一 stays ㄧ (本調), TaiwanZhuyin '
            + '(guard: 十 predecessor)', async () => {
            const map = new Map([['十', 'ㄕˊ'], ['一', 'ㄧ'], ['定', 'ㄉㄧㄥˋ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '十一定');
            expect(out).toHaveLength(3);
            expect(out[1]).toBe('ㄧ');
        });

        it('二十一 — middle 一 (preceded by 十) stays 本調 '
            + '(guard: 十 predecessor)', async () => {
            const map = new Map([['二', 'er4'], ['十', 'shi2'], ['一', 'yi1'], ['天', 'tian1']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '二十一天');
            expect(out).toHaveLength(4);
            expect(out[2]).toBe('yī');  // 一 preceded by 十 → kept
        });

        it('萬一 + 1st-tone next → 一 stays 本調 '
            + '(guard: 萬 predecessor)', async () => {
            const map = new Map([['萬', 'wan4'], ['一', 'yi1'], ['天', 'tian1']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '萬一天');
            expect(out).toHaveLength(3);
            expect(out[1]).toBe('yī');
        });
    });


    // ── sandhiEnabled=false check ─────────────────────────────────────────────
    //
    // readingsFor(text, false) must return base-tone readings for both 一 and 不
    // regardless of following tone.

    describe('sandhiEnabled=false: no sandhi fires for 一 or 不', () => {

        it('readingsFor("一定", false) → 一=yī (no sandhi) '
            + '(check: sandhiEnabled=false suppresses all tone sandhi)', async () => {
            const map = new Map([['一', 'yi1'], ['定', 'ding4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '一定', false);
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('yī');
        });

        it('readingsFor("不定", false) → 不=bù (no sandhi) '
            + '(check: sandhiEnabled=false also suppresses 不 sandhi)', async () => {
            const map = new Map([['不', 'bu4'], ['定', 'ding4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const out = listReadingsOf(pinyinFinder, '不定', false);
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('bù');
        });

        it('readingsFor("一定", true) vs ("一定", false) differ '
            + '(mutation sensitivity: sandhiEnabled param must reach _applyToneSandhi)', async () => {
            const map = new Map([['一', 'yi1'], ['定', 'ding4']]);
            const pinyinFinder = await makePinyinFinder(writeMapText(map));
            const withSandhi = listReadingsOf(pinyinFinder, '一定', true);
            const noSandhi = listReadingsOf(pinyinFinder, '一定', false);
            expect(withSandhi[0]).not.toBe(noSandhi[0]);
        });

        it('readingsFor("一定", false) TaiwanZhuyin → ㄧ (本調) '
            + '(check: TaiwanZhuyin mode; sandhiEnabled=false)', async () => {
            const map = new Map([['一', 'ㄧ'], ['定', 'ㄉㄧㄥˋ']]);
            const zhuyinFinder = await makeZhuyinFinder(writeMapText(map));
            const out = listReadingsOf(zhuyinFinder, '一定', false);
            expect(out).toHaveLength(2);
            expect(out[0]).toBe('ㄧ');
        });
    });

    // ── findToken: word-boundary lookup for tap-to-lookup (whole-word lookup) ──────
    //
    // `findToken(table, variants, text, offset)` is the read-only forward-maximum-matching word-
    // boundary API added for tap-to-lookup. It reuses the same `readings` +
    // `prefixes` of the table the overlay's `match` walks, so word boundaries are
    // identical between the two paths.
    //
    // Contract (from source, ReadingAidZhWordMatcher.ts §findToken):
    //   - Returns null when: offset < 0 OR offset >= text.length OR
    //     text[offset] is not Han (per HAN_CHAR regex).
    //   - Walks FMM from text start, finds the token whose span covers offset.
    //   - A Han char with no map entry → {start, length:1, surface:char}
    //     (a single char is still a valid dictionary headword).
    //   - The surface field always equals text.slice(start, start + length).
    //
    // Test design techniques:
    //   - **Boundary value analysis** — offset −1, 0, mid-word last-word-char,
    //     past-end; empty string.
    //   - **Decision-table** — (Han/non-Han at offset) × (in-map word / lone char
    //     / unknown Han) × (offset in range / out of range).
    //   - **Equivalence partitioning** — 4 input classes: Han in a multi-char
    //     word (first or mid), Han lone char (in map, no longer prefix), Han
    //     unknown (not in map), non-Han / OOB.
    //   - **Error guessing** — offset < 0, offset = text.length (past end),
    //     empty text, non-Han at valid offset, multiple consecutive words.
    //   - **Mutation sensitivity** — surface must equal text.slice(start, start+length)
    //     (a wrong-start or wrong-length bug shifts the popover anchor and
    //     sends the wrong headword).

    describe('findToken — word-boundary lookup for tap-to-lookup '
        + '(boundary value + decision-table + error guessing)', () => {

        const table = wordMatcher.buildTable(makePolyMap());

        // ── Null / out-of-range cases ────────────────────────────────────────

        it('offset < 0 → null '
            + '(boundary: below-range guard)', () => {
            expect(wordMatcher.findToken(table, NO_VARIANTS, '銀行', -1)).toBeNull();
        });

        it('offset === text.length → null '
            + '(boundary: past-end; offset=2 on a 2-char string)', () => {
            expect(wordMatcher.findToken(table, NO_VARIANTS, '銀行', 2)).toBeNull();
        });

        it('empty string, offset 0 → null '
            + '(boundary: empty text; offset >= length fires)', () => {
            expect(wordMatcher.findToken(table, NO_VARIANTS, '', 0)).toBeNull();
        });

        it('non-Han char at valid offset → null '
            + '(equivalence: non-Han guard; mutation pin: skipping the Han '
            + 'guard would walk the FMM and may return a spurious token)', () => {
            // Offset 0 is "A" — non-Han, even though Han chars follow.
            expect(wordMatcher.findToken(table, NO_VARIANTS, 'A銀行', 0)).toBeNull();
        });

        // ── In-map word: offset at first character ────────────────────────────

        it('offset 0 of a 2-char map word → returns the whole token '
            + '{start:0, length:2, surface:"銀行"} '
            + '(happy path; mutation pin: returning per-char gives length:1 '
            + 'and sends the wrong single-char headword to the popover)', () => {
            const result = wordMatcher.findToken(table, NO_VARIANTS, '銀行', 0);
            expect(result).not.toBeNull();
            expect(result!.tappedWord.start).toBe(0);
            expect(result!.tappedWord.text.length).toBe(2);
            expect(result!.tappedWord.text).toBe('銀行');
        });

        // ── In-map word: offset mid-word (second char) ────────────────────────

        it('offset at the second char of a 2-char word → still returns '
            + 'the whole token {start:0, length:2, surface:"銀行"} '
            + '(boundary: mid-word; mutation pin: using offset as start would '
            + 'give start:1 instead of the word boundary start:0)', () => {
            const result = wordMatcher.findToken(table, NO_VARIANTS, '銀行', 1);
            expect(result).not.toBeNull();
            expect(result!.tappedWord.start).toBe(0);
            expect(result!.tappedWord.text.length).toBe(2);
            expect(result!.tappedWord.text).toBe('銀行');
        });

        // ── Lone Han char: in map but no longer word covers offset ────────────

        it('Han char in the map with no following char that forms '
            + 'a multi-char entry → single-char token {start:0, length:1} '
            + '(equivalence: single-char FMM match)', () => {
            // '音' is in makePolyMap() as a single-char entry.
            // '音A' has no 2-char map key → matchLen=1.
            const result = wordMatcher.findToken(table, NO_VARIANTS, '音A', 0);
            expect(result).not.toBeNull();
            expect(result!.tappedWord.start).toBe(0);
            expect(result!.tappedWord.text.length).toBe(1);
            expect(result!.tappedWord.text).toBe('音');
        });

        // ── Han char not in the map at all ───────────────────────────────────

        it('Han char with no map entry → single-char token '
            + '(equivalence: unknown Han is still a valid dictionary headword; '
            + 'mutation pin: returning null would silently suppress the lookup '
            + 'for rare / domain-specific characters)', () => {
            // '龰' is not in makePolyMap().
            const result = wordMatcher.findToken(table, NO_VARIANTS, '龰', 0);
            expect(result).not.toBeNull();
            expect(result!.tappedWord.start).toBe(0);
            expect(result!.tappedWord.text.length).toBe(1);
            expect(result!.tappedWord.text).toBe('龰');
        });

        // ── Non-Han prefix + Han word: correct start (FMM skips non-Han) ──────

        it('non-Han prefix "A" then 2-char Han word; '
            + 'offset 1 (first Han char) → {start:1, length:2, surface:"銀行"} '
            + '(boundary: FMM skips the non-Han code unit; start must be 1, '
            + 'not 0)', () => {
            const result = wordMatcher.findToken(table, NO_VARIANTS, 'A銀行', 1);
            expect(result).not.toBeNull();
            expect(result!.tappedWord.start).toBe(1);
            expect(result!.tappedWord.text.length).toBe(2);
            expect(result!.tappedWord.text).toBe('銀行');
        });

        // ── Multi-word text: offset in second word ────────────────────────────

        it('two consecutive 2-char words "音樂銀行"; offset 2 → '
            + 'second word {start:2, length:2, surface:"銀行"} '
            + '(equivalence: FMM walk correctly advances past the first word)', () => {
            const result = wordMatcher.findToken(table, NO_VARIANTS, '音樂銀行', 2);
            expect(result).not.toBeNull();
            expect(result!.tappedWord.start).toBe(2);
            expect(result!.tappedWord.text.length).toBe(2);
            expect(result!.tappedWord.text).toBe('銀行');
        });

        // ── Offset at last index of the string ───────────────────────────────

        it('offset at last index of "音樂銀行" (index 3, second '
            + 'char of "銀行") → {start:2, length:2, surface:"銀行"}; '
            + 'no off-by-one at string end '
            + '(boundary: last index; mutation pin: step overflow would '
            + 'give OOB array access)', () => {
            const result = wordMatcher.findToken(table, NO_VARIANTS, '音樂銀行', 3);
            expect(result).not.toBeNull();
            expect(result!.tappedWord.start).toBe(2);
            expect(result!.tappedWord.text.length).toBe(2);
            expect(result!.tappedWord.text).toBe('銀行');
        });

        // ── surface === text.slice(start, start + length) ─────────────────────

        it('surface always equals text.slice(start, start+length) '
            + '(mutation sensitivity: an independent-derivation bug in surface '
            + 'would send the wrong headword to the dictionary popover)', () => {
            const text = '因為還有';
            // '因為' is in makePolyMap() — FMM picks it at offset 0.
            const result = wordMatcher.findToken(table, NO_VARIANTS, text, 0);
            expect(result).not.toBeNull();
            expect(result!.tappedWord.text).toBe(text.slice(result!.tappedWord.start, result!.tappedWord.start + result!.tappedWord.text.length));
        });
    });

    describe('match — a table word with fewer syllables than characters', () => {
        it('the characters past the last syllable read as nothing', () => {
            const table = wordMatcher.buildTable(new Map([['銀行', 'yin2']]));

            expect(wordMatcher.match(table, NO_VARIANTS, '銀行').syllables).toEqual(['yin2', '']);
        });
    });

    // ── Straight at the matcher: what the Finders' tests cannot tell apart ──

    describe('parseTable — which lines are data and which are recovered from', () => {
        let warnSpy: jest.SpyInstance;

        beforeEach(() => {
            warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        });

        afterEach(() => {
            warnSpy.mockRestore();
        });

        it('header and blank lines are skipped without a warning, and a line that only starts with # is no entry', () => {
            const table = wordMatcher.parseTable('# header\n\n行\txing2\n#行\tzzz\n');

            expect(warnSpy).not.toHaveBeenCalled();
            expect(wordMatcher.findCitationSyllable(table, '行')).toBe('xing2');
            expect(wordMatcher.findCitationSyllable(table, '#行')).toBe('');
        });

        it.each([
            ['no tab', '行xing2'],
            ['an empty surface', '\txing2'],
            ['an empty 本調', '行\t'],
        ])('a line with %s is skipped with one warning and the next line still counts', (_name, line) => {
            const table = wordMatcher.parseTable(`${line}\n音\tyin1\n`);

            expect(warnSpy).toHaveBeenCalledTimes(1);
            expect(wordMatcher.findCitationSyllable(table, '行')).toBe('');
            expect(wordMatcher.findCitationSyllable(table, '')).toBe('');
            expect(wordMatcher.findCitationSyllable(table, '音')).toBe('yin1');
        });

        it('the warning of a skipped line names the line cut at 20 characters and nothing after it', () => {
            const line = `行${'x'.repeat(30)}`;

            wordMatcher.parseTable(`${line}\n`);

            expect(warnSpy).toHaveBeenCalledWith(
                `[ReadingAidZhWordMatcher] malformed reading-map line skipped: ${line.slice(0, 20)}`,
            );
        });

        it('a line without a col2, or with an empty one, has no read-aloud form and no warning', () => {
            const table = wordMatcher.parseTable('行\txing2\n銀行\tyin2 hang2\t\n');

            expect(warnSpy).not.toHaveBeenCalled();
            expect(wordMatcher.match(table, NO_VARIANTS, '行').metas.map((meta) => meta.readAloud)).toEqual([undefined]);
            expect(wordMatcher.match(table, NO_VARIANTS, '銀行').metas.map((meta) => meta.readAloud)).toEqual([undefined, undefined]);
        });

        it('a well-formed col2 is each character\'s read-aloud syllable', () => {
            const table = wordMatcher.parseTable('一定\tyi1 ding4\tyi2 ding4\n');

            expect(warnSpy).not.toHaveBeenCalled();
            expect(wordMatcher.match(table, NO_VARIANTS, '一定').metas.map((meta) => meta.readAloud)).toEqual(['yi2', 'ding4']);
        });

        it('a col2 with the wrong number of syllables is dropped with a warning that names the surface', () => {
            const table = wordMatcher.parseTable('一定\tyi1 ding4\tyi2\n');

            expect(warnSpy).toHaveBeenCalledWith('[ReadingAidZhWordMatcher] malformed read-aloud (col2) dropped for 一定');
            expect(wordMatcher.match(table, NO_VARIANTS, '一定').metas.map((meta) => meta.readAloud)).toEqual([undefined, undefined]);
        });
    });

    describe('match — one entry per UTF-16 unit', () => {
        it('each unit of the text has one syllable and one context, none past the end', () => {
            const table = wordMatcher.buildTable(new Map([['行', 'xing2']]));

            expect(wordMatcher.match(table, NO_VARIANTS, '行').syllables).toEqual(['xing2']);
            expect(wordMatcher.match(table, NO_VARIANTS, '行').metas).toHaveLength(1);
            expect(wordMatcher.match(table, NO_VARIANTS, '').syllables).toEqual([]);
        });

        it('a unit that is not Han has no syllable and a context of no word, not final, not a number word, no read-aloud', () => {
            const table = wordMatcher.buildTable(new Map([['行', 'xing2']]));

            const { syllables, metas } = wordMatcher.match(table, NO_VARIANTS, 'a行');

            expect(syllables).toEqual(['', 'xing2']);
            expect(metas[0]).toEqual(new ReadingAidToneSandhiEntity(0, false, false, undefined));
        });

        it('a key that is not Han never matches the text that spells it', () => {
            const table = wordMatcher.buildTable(new Map([['a', 'x']]));

            expect(wordMatcher.match(table, NO_VARIANTS, 'a').syllables).toEqual(['']);
            expect(wordMatcher.findToken(table, NO_VARIANTS, 'a', 0)).toBeNull();
        });
    });

    describe('findToken — the words beside the tapped one', () => {
        const table = wordMatcher.buildTable(new Map([['甲乙', 'a b']]));

        /** The texts of the words found at [offset] of [text], the tapped one in brackets. */
        function listWordsAt(text: string, offset: number): string[] {
            const match = wordMatcher.findToken(table, NO_VARIANTS, text, offset)!;
            return match.words.map((word, i) => (i === match.tappedIndex ? `[${word.text}]` : word.text));
        }

        it('are seven on each side at most, the nearest', () => {
            const text = '一二三四五六七八丙九十百千萬億兆京';

            expect(listWordsAt(text, 8)).toEqual([...'二三四五六七八', '[丙]', ...'九十百千萬億兆']);
            expect(listWordsAt(text, 7)).toEqual([...'一二三四五六七', '[八]', ...'丙九十百千萬億']);
        });

        it.each(['，', '。', '「', 'a', '1', ' ', 'の', '々', '😀'])('stop at %p, on both sides', (mark) => {
            expect(listWordsAt(`丁${mark}丙甲乙戊${mark}己`, 2 + mark.length)).toEqual(['丙', '[甲乙]', '戊']);
        });

        it.each([1, 2])('a tap on unit %i of a Han character of two finds the whole character', (offset) => {
            expect(listWordsAt('丙𠮷丁', offset)).toEqual(['丙', '[𠮷]', '丁']);
        });

        it.each([1, 2])('a tap on unit %i of an emoji finds no word', (offset) => {
            expect(wordMatcher.findToken(table, NO_VARIANTS, '丙😀丙', offset)).toBeNull();
        });

        it('are split as the text is read from its start, and know where they start', () => {
            const match = wordMatcher.findToken(table, NO_VARIANTS, '，丙甲乙', 1)!;

            expect(match.words).toEqual([
                new ReadingAidBookWordEntity(1, '丙', []),
                new ReadingAidBookWordEntity(2, '甲乙', []),
            ]);
        });
    });

    describe('findToken — the walk to the tapped offset', () => {
        it('a tap on a character that is not Han finds no word, in the middle of Han text too', () => {
            const table = wordMatcher.buildTable(new Map([['行', 'xing2']]));

            expect(wordMatcher.findToken(table, NO_VARIANTS, 'a行', 0)).toBeNull();
            expect(wordMatcher.findToken(table, NO_VARIANTS, '行a行', 1)).toBeNull();
        });

        it('a tap before the text or at its end finds no word', () => {
            const table = wordMatcher.buildTable(new Map([['行', 'xing2']]));

            expect(wordMatcher.findToken(table, NO_VARIANTS, '行', -1)).toBeNull();
            expect(wordMatcher.findToken(table, NO_VARIANTS, '行', 1)).toBeNull();
            expect(wordMatcher.findToken(table, NO_VARIANTS, '行', 2)).toBeNull();
        });

        it('the last character after an unknown one is the one-character word, not a longer one cut short by the end', () => {
            const table = wordMatcher.buildTable(new Map([['乙', 'b'], ['甲乙', 'ab']]));

            expect(wordMatcher.findToken(table, NO_VARIANTS, '丙乙', 1)).toEqual(new ReadingAidZhWordMatchEntity([
                new ReadingAidBookWordEntity(0, '丙', []),
                new ReadingAidBookWordEntity(1, '乙', []),
            ], 1));
        });
    });

    describe('applyWordReadings: neighbouring matched words that make a longer one', () => {
        const table = wordMatcher.buildTable(new Map([
            ['甲', 'a'], ['乙', 'b'], ['丙', 'c'], ['丁', 'd'], ['乙丙', 'b c'],
        ]));

        /** The syllables of [text] after the words of [wordText] were applied. */
        function applyWords(wordText: string, text: string): string[] {
            const { syllables, metas } = wordMatcher.match(table, NO_VARIANTS, text);
            wordMatcher.applyWordReadings(wordMatcher.parseTable(wordText), text, syllables, metas);
            return syllables;
        }

        it.each([
            ['a word of two matched words takes its own reading', '甲丁\tA D\n', '丁甲丁丁', ['d', 'A', 'D', 'd']],
            ['a matched word of two characters is one part', '甲乙丙\tA B C\n', '甲乙丙丁', ['A', 'B', 'C', 'd']],
            ['the longest word wins', '甲丁\tA D\n甲丁甲\tX Y Z\n', '甲丁甲', ['X', 'Y', 'Z']],
            ['a shorter word is kept when the longer one does not follow', '甲丁\tA D\n甲丁甲\tX Y Z\n', '甲丁乙', ['A', 'D', 'b']],
            ['a word is found past a length no word has', '甲丁甲丁\tW X Y Z\n', '甲丁甲丁', ['W', 'X', 'Y', 'Z']],
            ['a word that ends inside a matched one is not found', '甲乙\tA B\n', '甲乙丙', ['a', 'b', 'c']],
            ['a word that starts inside a matched one is not found', '丙丁\tC D\n', '乙丙丁', ['b', 'c', 'd']],
            ['the next word starts after the one found', '甲丁\tA D\n丁甲\tX Y\n', '甲丁甲丁', ['A', 'D', 'A', 'D']],
            ['a matched word by itself is left alone', '甲\tA\n', '甲', ['a']],
            ['characters that are not Han are stepped over', '甲丁\tA D\n', 'x甲，甲丁', ['', 'a', '', 'A', 'D']],
            ['a word with fewer syllables than characters is not applied', '甲丁\tA\n', '甲丁乙', ['a', 'd', 'b']],
            ['without words nothing changes', '', '甲丁', ['a', 'd']],
        ])('%s', (_, wordText, text, expected) => {
            expect(applyWords(wordText, text)).toEqual(expected);
        });

        it('the read-aloud form of an idiom goes where a longer word is applied, and stays elsewhere', () => {
            const idiomTable = wordMatcher.parseTable('甲\ta\n乙丙\tb c\tB C\n');
            const text = '甲乙丙乙丙';
            const { syllables, metas } = wordMatcher.match(idiomTable, NO_VARIANTS, text);
            const cut = metas.map(({ matchLen, isWordFinal, isNumberWord }) => [matchLen, isWordFinal, isNumberWord]);

            wordMatcher.applyWordReadings(wordMatcher.parseTable('甲乙丙\tX Y Z\n'), text, syllables, metas);

            expect(syllables).toEqual(['X', 'Y', 'Z', 'b', 'c']);
            expect(metas.map((meta) => meta.readAloud)).toEqual([undefined, undefined, undefined, 'B', 'C']);
            expect(metas.map(({ matchLen, isWordFinal, isNumberWord }) => [matchLen, isWordFinal, isNumberWord]))
                .toEqual(cut);
        });
    });
});
