/**
 * Unit tests for `ReadingAidZhuyinToneReader`
 * (src/features/reading-aid/domain/services/ReadingAidZhuyinToneReader.ts) — the
 * 注音 tone reader: the tone of a STORED
 * (pre-display) 教育部 syllable and the forms 一/不 sandhi swaps in
 * (the same inputs and expected values the reader pinned in
 * `TaiwanZhuyin` mode, now on a class of its own that takes no mode).
 *
 *   readTone(syllable) — trailing ˊ → 2, ˇ → 3, ˋ → 4; bare → 1;
 *                      leading ˙ → 0; empty → 0.
 *   isBuBase / spellBuSecondTone / isYiBase / spellYiSecondTone / spellYiFourthTone — the
 *   base 不 `ㄅㄨˋ`, 一 `ㄧ` and their sandhi forms `ㄅㄨˊ`, `ㄧˊ`, `ㄧˋ`.
 *
 * `ReadingAidToneSandhiRule` and `ReadingAidZhReadingFinder` take it or the
 * other notation's tone reader, which has the same methods; its
 * `convertToDisplay` is tested with the Finder.
 */

import { ReadingAidZhuyinToneReader } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidZhuyinToneReader';

describe('ReadingAidZhuyinToneReader primitives', () => {

    // ── readTone: TaiwanZhuyin mode ──────────────────────────────────────

    describe('readTone — TaiwanZhuyin mode (decision-table × equivalence)', () => {

        it('trailing ˊ → tone 2 '
            + '(decision-table: ˊ row)', () => {
            expect(new ReadingAidZhuyinToneReader().readTone('ㄕˊ')).toBe(2);
        });

        it('trailing ˇ → tone 3', () => {
            expect(new ReadingAidZhuyinToneReader().readTone('ㄏㄠˇ')).toBe(3);
        });

        it('trailing ˋ → tone 4 '
            + '(mutation pin: mapping ˋ→3 instead of 4 breaks 不 sandhi '
            + 'firing — the critical predecessor is 4th-tone)', () => {
            expect(new ReadingAidZhuyinToneReader().readTone('ㄕˋ')).toBe(4);
        });

        it('trailing ˋ on 不 itself → tone 4 '
            + '(isBuBase zhuyin; also exercising ˋ on the candidate char)', () => {
            expect(new ReadingAidZhuyinToneReader().readTone('ㄅㄨˋ')).toBe(4);
        });

        it('bare zhuyin (no tone mark) → tone 1 '
            + '(equivalence: bare = 1st tone in 注音 convention; '
            + 'mutation pin: returning 0 would misread 好/起 as 輕聲 '
            + 'and skip the citation fallback)', () => {
            expect(new ReadingAidZhuyinToneReader().readTone('ㄇㄚ')).toBe(1);
        });

        it('leading ˙ (教育部 neutral) → tone 0 '
            + '(equivalence: neutral class; mutation pin: returning 1 '
            + 'would fire sandhi for any 輕聲-next syllable)', () => {
            expect(new ReadingAidZhuyinToneReader().readTone('˙ㄌㄜ')).toBe(0);
        });

        it('empty string → tone 0 '
            + '(boundary: zero-length)', () => {
            expect(new ReadingAidZhuyinToneReader().readTone('')).toBe(0);
        });

        it('bare single-symbol zhuyin (ㄥ alone) → tone 1 '
            + '(boundary: shortest possible non-empty, no mark)', () => {
            expect(new ReadingAidZhuyinToneReader().readTone('ㄥ')).toBe(1);
        });
    });


    // ── readTone: mode independence ──────────────────────────────────────

    describe('readTone — modes are isolated '
        + '(error guessing: wrong mode passed)', () => {

        it('pinyin-shaped string "bu4" via TaiwanZhuyin → tone 1 '
            + '(splitZhuyin finds no leading-˙, no trailing mark → bare → 1; '
            + 'not a crash or spurious 4)', () => {
            // "bu4" ends with "4" which is not a TONE_MARKS member, and does
            // not start with ˙ — so splitZhuyin returns { base:"bu4", tone:"" } → 1.
            // This pins that the two modes don't cross-contaminate.
            expect(new ReadingAidZhuyinToneReader().readTone('bu4')).toBe(1);
        });
    });


    // ── isBuBase ─────────────────────────────────────────────────────────

    describe('isBuBase (decision-table: mode × syllable)', () => {

        it('"ㄅㄨˋ" via TaiwanZhuyin → true '
            + '(positive zhuyin case)', () => {
            expect(new ReadingAidZhuyinToneReader().isBuBase('ㄅㄨˋ')).toBe(true);
        });

        it('"ㄅㄨˊ" via TaiwanZhuyin → false '
            + '(already 二聲; not the base)', () => {
            expect(new ReadingAidZhuyinToneReader().isBuBase('ㄅㄨˊ')).toBe(false);
        });

        it('"ㄕˋ" via TaiwanZhuyin → false '
            + '(是 — 4th tone, but not 不)', () => {
            expect(new ReadingAidZhuyinToneReader().isBuBase('ㄕˋ')).toBe(false);
        });

        it('empty string via TaiwanZhuyin → false '
            + '(boundary: zero-length)', () => {
            expect(new ReadingAidZhuyinToneReader().isBuBase('')).toBe(false);
        });
    });


    // ── spellBuSecondTone ─────────────────────────────────────────────────────

    describe('spellBuSecondTone (decision-table: mode)', () => {

        it('TaiwanZhuyin → "ㄅㄨˊ" '
            + '(mutation pin: "ㄅㄨˋ" would leave sandhi unchanged)', () => {
            expect(new ReadingAidZhuyinToneReader().spellBuSecondTone()).toBe('ㄅㄨˊ');
        });
    });


    // ── isYiBase ──────────────────────────────────────────────────────────
    //
    // Decision table: mode × syllable.
    // Only the BASE 一 (yi1 / bare-ㄧ) qualifies; any other form returns false.

    describe('isYiBase (decision-table: mode × syllable)', () => {

        it('"ㄧ" (bare zhuyin, tone 1) via TaiwanZhuyin → true '
            + '(positive zhuyin case; bare = 1st tone in 教育部 convention; '
            + 'mutation pin: "ㄧˊ" returns false)', () => {
            expect(new ReadingAidZhuyinToneReader().isYiBase('ㄧ')).toBe(true);
        });

        it('"ㄧˊ" via TaiwanZhuyin → false '
            + '(already 二聲 — not the base)', () => {
            expect(new ReadingAidZhuyinToneReader().isYiBase('ㄧˊ')).toBe(false);
        });

        it('"ㄧˋ" via TaiwanZhuyin → false '
            + '(already 四聲 — not the base)', () => {
            expect(new ReadingAidZhuyinToneReader().isYiBase('ㄧˋ')).toBe(false);
        });

        it('"ㄅㄨˋ" via TaiwanZhuyin → false '
            + '(不 — different character entirely)', () => {
            expect(new ReadingAidZhuyinToneReader().isYiBase('ㄅㄨˋ')).toBe(false);
        });

        it('empty string via TaiwanZhuyin → false '
            + '(boundary: zero-length)', () => {
            expect(new ReadingAidZhuyinToneReader().isYiBase('')).toBe(false);
        });
    });


    // ── spellYiSecondTone ─────────────────────────────────────────────────────

    describe('spellYiSecondTone (decision-table: mode)', () => {

        it('TaiwanZhuyin → "ㄧˊ" '
            + '(mutation pin: "ㄧˋ" would give 四聲 not 二聲)', () => {
            expect(new ReadingAidZhuyinToneReader().spellYiSecondTone()).toBe('ㄧˊ');
        });
    });


    // ── spellYiFourthTone ─────────────────────────────────────────────────────

    describe('spellYiFourthTone (decision-table: mode)', () => {

        it('TaiwanZhuyin → "ㄧˋ" '
            + '(mutation pin: "ㄧˊ" would give 二聲 not 四聲)', () => {
            expect(new ReadingAidZhuyinToneReader().spellYiFourthTone()).toBe('ㄧˋ');
        });
    });
});

describe('ReadingAidZhuyinToneReader: the two 一 sandhi forms differ', () => {
    it('一 sandhi to the fourth tone is not the second-tone form', () => {
        const reader = new ReadingAidZhuyinToneReader();

        expect(reader.spellYiFourthTone()).toBe('ㄧˋ');
        expect(reader.spellYiFourthTone()).not.toBe(reader.spellYiSecondTone());
    });
});
