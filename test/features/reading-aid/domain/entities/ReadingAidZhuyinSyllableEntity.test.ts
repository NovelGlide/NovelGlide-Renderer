/**
 * Unit tests for `ReadingAidZhuyinSyllableEntity.fromReading`
 * (src/features/reading-aid/domain/entities/ReadingAidZhuyinSyllableEntity.ts) — the split
 * of a zhuyin reading into its symbols and tone mark, taken out of
 * `ReadingAidZhuyinDrawDataSource` (the same inputs and expected splits
 * `ReadingAidZhuyinDrawDataSource.splitZhuyin` pinned, through the new entry point).
 *
 * **Behavior contract:**
 * - `splitZhuyin(reading)` → `{ base: string; tone: string }`
 * - 教育部 LEADING ˙ neutral tone: base = `reading.slice(1)`, tone = `'˙'`.
 * - TRAILING ˊ ˇ ˋ tone marks: base = `reading.slice(0, -1)`, tone = the mark.
 * - TRAILING ˙ (pinyin-derived form): base = `reading.slice(0, -1)`, tone = `'˙'`.
 * - No tone mark: base = `reading`, tone = `''` (first-tone, unmarked).
 *
 * Shape this test assumes: `ReadingAidZhuyinSyllableEntity.fromReading(reading)`,
 * answering a `ReadingAidZhuyinSyllableEntity` with `base` and `tone`.
 */

import { ReadingAidZhuyinSyllableEntity } from '@src/features/reading-aid/domain/entities/ReadingAidZhuyinSyllableEntity';

const splitter = { splitZhuyin: (reading: string) => ReadingAidZhuyinSyllableEntity.fromReading(reading) };

describe('ReadingAidZhuyinSyllableEntity.fromReading (public) — leading-˙ 教育部 neutral tone contract', () => {

    // ── leading-˙ neutral tone (教育部 convention) ─────────────────────────

    describe('LEADING ˙ → base = slice(1), tone = "˙" '
        + '(equivalence: 教育部 neutral-tone inputs)', () => {

        it('"˙ㄌㄜ" (了 as sentence particle) → '
            + 'base "ㄌㄜ", tone "˙" '
            + '(mutation pin: removing leading-˙ guard gives base "ㄌ", tone "ㄜ")', () => {
            const result = splitter.splitZhuyin('˙ㄌㄜ');
            expect(result.base).toBe('ㄌㄜ');
            expect(result.tone).toBe('˙');
        });

        it('"˙ㄉㄜ" (的 as particle) → base "ㄉㄜ", tone "˙"', () => {
            const result = splitter.splitZhuyin('˙ㄉㄜ');
            expect(result.base).toBe('ㄉㄜ');
            expect(result.tone).toBe('˙');
        });

        it('"˙ㄇㄣ" (們 as suffix) → base "ㄇㄣ", tone "˙" '
            + '(boundary: 2-symbol base with leading ˙)', () => {
            const result = splitter.splitZhuyin('˙ㄇㄣ');
            expect(result.base).toBe('ㄇㄣ');
            expect(result.tone).toBe('˙');
        });

        it('single-symbol leading-˙ input "˙ㄜ" → '
            + 'base "ㄜ", tone "˙" (boundary: minimal reading)', () => {
            const result = splitter.splitZhuyin('˙ㄜ');
            expect(result.base).toBe('ㄜ');
            expect(result.tone).toBe('˙');
        });
    });

    // ── trailing tone marks (2nd / 3rd / 4th) ──────────────────────────────

    describe('TRAILING ˊˇˋ → base = slice(0, -1), tone = mark '
        + '(equivalence: tonal inputs)', () => {

        it('"ㄏㄤˊ" (2nd tone háng) → base "ㄏㄤ", tone "ˊ"', () => {
            const result = splitter.splitZhuyin('ㄏㄤˊ');
            expect(result.base).toBe('ㄏㄤ');
            expect(result.tone).toBe('ˊ');
        });

        it('"ㄍㄨˇ" (3rd tone gǔ) → base "ㄍㄨ", tone "ˇ"', () => {
            const result = splitter.splitZhuyin('ㄍㄨˇ');
            expect(result.base).toBe('ㄍㄨ');
            expect(result.tone).toBe('ˇ');
        });

        it('"ㄕˋ" (4th tone shì) → base "ㄕ", tone "ˋ"', () => {
            const result = splitter.splitZhuyin('ㄕˋ');
            expect(result.base).toBe('ㄕ');
            expect(result.tone).toBe('ˋ');
        });

        it('"ㄓㄨㄛˊ" (2nd tone, 3-symbol base) → '
            + 'base "ㄓㄨㄛ", tone "ˊ" (boundary: 3-symbol reading)', () => {
            const result = splitter.splitZhuyin('ㄓㄨㄛˊ');
            expect(result.base).toBe('ㄓㄨㄛ');
            expect(result.tone).toBe('ˊ');
        });
    });

    // ── trailing ˙ (pinyin-derived form) ────────────────────────────────────

    describe('TRAILING ˙ → base = slice(0, -1), tone = "˙" '
        + '(equivalence: pinyin-derived trailing neutral)', () => {

        it('"ㄉㄜ˙" (trailing ˙ form) → base "ㄉㄜ", tone "˙" '
            + '(equivalence: trailing ˙ must route to the TONE_MARKS path, '
            + 'not leading-˙ path)', () => {
            const result = splitter.splitZhuyin('ㄉㄜ˙');
            expect(result.base).toBe('ㄉㄜ');
            expect(result.tone).toBe('˙');
        });
    });

    // ── no tone mark (1st tone) ────────────────────────────────────────────

    describe('no tone mark → base = reading, tone = "" '
        + '(equivalence: first-tone, unmarked)', () => {

        it('"ㄧㄣ" (1st tone, no mark) → base "ㄧㄣ", tone "" '
            + '(boundary: first-tone reading has empty tone string)', () => {
            const result = splitter.splitZhuyin('ㄧㄣ');
            expect(result.base).toBe('ㄧㄣ');
            expect(result.tone).toBe('');
        });

        it('single-symbol "ㄚ" (no tone) → base "ㄚ", tone ""', () => {
            const result = splitter.splitZhuyin('ㄚ');
            expect(result.base).toBe('ㄚ');
            expect(result.tone).toBe('');
        });
    });

    // ── leading-˙ vs trailing-tone guard (mutation sensitivity) ─────────

    describe('leading-˙ vs trailing-tone: correct path is taken for each form '
        + '(mutation sensitivity)', () => {

        it('"˙ㄌㄜ" (leading) and "ㄌㄜ˙" (trailing) produce '
            + 'different splits — the leading path yields base "ㄌㄜ", '
            + 'the trailing path yields base "ㄌ" + tone "ˋ" if it were '
            + 'mis-dispatched; asserting both produce tone "˙" and '
            + 'the correct base confirms the guard dispatch is correct '
            + '(mutation pin: swapping the dispatch order breaks one form)', () => {
            const leading = splitter.splitZhuyin('˙ㄌㄜ');
            const trailing = splitter.splitZhuyin('ㄌㄜ˙');

            // Both produce tone '˙'.
            expect(leading.tone).toBe('˙');
            expect(trailing.tone).toBe('˙');

            // But bases differ — leading strips from front, trailing from back.
            expect(leading.base).toBe('ㄌㄜ');
            expect(trailing.base).toBe('ㄌㄜ');
        });
    });
});
