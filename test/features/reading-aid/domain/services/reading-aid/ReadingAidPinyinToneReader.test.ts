/**
 * Unit tests for `ReadingAidPinyinToneReader`
 * (src/features/reading-aid/domain/services/ReadingAidPinyinToneReader.ts) — the
 * pinyin tone reader: the tone of a STORED
 * (pre-display) CC-CEDICT syllable and the forms 一/不 sandhi swaps in
 * (the same inputs and expected values the reader pinned in
 * `HanyuPinyin` mode, now on a class of its own that takes no mode).
 *
 *   readTone(syllable) — trailing digit 1–4 → that tone;
 *                      `5` / `0` / no digit / empty → 0.
 *   isBuBase / spellBuSecondTone / isYiBase / spellYiSecondTone / spellYiFourthTone — the
 *   base 不 `bu4`, 一 `yi1` and their sandhi forms `bu2`, `yi2`, `yi4`.
 *
 * `ReadingAidToneSandhiRule` and `ReadingAidZhReadingFinder` take it or the
 * other notation's tone reader, which has the same methods; its
 * `convertToDisplay` is in `ReadingAidPinyinToneReader.convertToDisplay.test.ts`.
 */

import { ReadingAidPinyinToneReader } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidPinyinToneReader';

describe('ReadingAidPinyinToneReader primitives', () => {

    // ── readTone: HanyuPinyin mode ────────────────────────────────────

    describe('readTone — HanyuPinyin mode (decision-table × equivalence)', () => {

        it('digit 1 → tone 1 '
            + '(decision-table: tone-1 row; mutation pin: '
            + 'flipping tone path to return 0 breaks this)', () => {
            expect(new ReadingAidPinyinToneReader().readTone('bu1')).toBe(1);
        });

        it('digit 2 → tone 2', () => {
            expect(new ReadingAidPinyinToneReader().readTone('shi2')).toBe(2);
        });

        it('digit 3 → tone 3', () => {
            expect(new ReadingAidPinyinToneReader().readTone('hao3')).toBe(3);
        });

        it('digit 4 → tone 4 '
            + '(boundary: the highest toned value)', () => {
            expect(new ReadingAidPinyinToneReader().readTone('bu4')).toBe(4);
        });

        it('digit 5 → 0 (neutral / 輕聲) '
            + '(equivalence: neutral class; mutation pin: returning 5 breaks '
            + 'the 輕聲-fallback path in _applyToneSandhi)', () => {
            expect(new ReadingAidPinyinToneReader().readTone('shi5')).toBe(0);
        });

        it('digit 0 → 0 (alternate neutral form) '
            + '(boundary: just below 1)', () => {
            expect(new ReadingAidPinyinToneReader().readTone('de0')).toBe(0);
        });

        it('no digit → 0 '
            + '(equivalence: digit-absent → neutral; '
            + 'mutation pin: returning 1 would fire sandhi on every unmarked syllable)', () => {
            expect(new ReadingAidPinyinToneReader().readTone('de')).toBe(0);
        });

        it('empty string → 0 '
            + '(boundary: zero-length; the conservative "no sandhi" signal)', () => {
            expect(new ReadingAidPinyinToneReader().readTone('')).toBe(0);
        });
    });


    // ── isBuBase ─────────────────────────────────────────────────────────

    describe('isBuBase (decision-table: mode × syllable)', () => {

        it('"bu4" via HanyuPinyin → true '
            + '(positive case; mutation pin: "bu2" returns false)', () => {
            expect(new ReadingAidPinyinToneReader().isBuBase('bu4')).toBe(true);
        });

        it('"bu2" via HanyuPinyin → false '
            + '(already-sandhi\'d form is NOT the base; '
            + 'mutation pin: a loose-digit check would wrongly return true)', () => {
            expect(new ReadingAidPinyinToneReader().isBuBase('bu2')).toBe(false);
        });

        it('"bu5" via HanyuPinyin → false '
            + '(lexicalised 輕聲 不 — e.g. 對不起 bu5 — is not the base)', () => {
            expect(new ReadingAidPinyinToneReader().isBuBase('bu5')).toBe(false);
        });

        it('"shi4" via HanyuPinyin → false '
            + '(another 4th-tone syllable; not 不)', () => {
            expect(new ReadingAidPinyinToneReader().isBuBase('shi4')).toBe(false);
        });

        it('empty string via HanyuPinyin → false '
            + '(boundary: zero-length)', () => {
            expect(new ReadingAidPinyinToneReader().isBuBase('')).toBe(false);
        });
    });


    // ── spellBuSecondTone ─────────────────────────────────────────────────────

    describe('spellBuSecondTone (decision-table: mode)', () => {

        it('HanyuPinyin → "bu2" '
            + '(mutation pin: "bu4" would leave sandhi unchanged)', () => {
            expect(new ReadingAidPinyinToneReader().spellBuSecondTone()).toBe('bu2');
        });
    });


    // ── isYiBase ──────────────────────────────────────────────────────────
    //
    // Decision table: mode × syllable.
    // Only the BASE 一 (yi1 / bare-ㄧ) qualifies; any other form returns false.

    describe('isYiBase (decision-table: mode × syllable)', () => {

        it('"yi1" via HanyuPinyin → true '
            + '(positive case; mutation pin: "yi4" returns false)', () => {
            expect(new ReadingAidPinyinToneReader().isYiBase('yi1')).toBe(true);
        });

        it('"yi2" via HanyuPinyin → false '
            + '(already-sandhi\'d 二聲; only the base triggers sandhi)', () => {
            expect(new ReadingAidPinyinToneReader().isYiBase('yi2')).toBe(false);
        });

        it('"yi4" via HanyuPinyin → false '
            + '(already-sandhi\'d 四聲; must not re-fire)', () => {
            expect(new ReadingAidPinyinToneReader().isYiBase('yi4')).toBe(false);
        });

        it('"yi5" via HanyuPinyin → false '
            + '(lexicalised 輕聲 一 is not the base)', () => {
            expect(new ReadingAidPinyinToneReader().isYiBase('yi5')).toBe(false);
        });

        it('"bu4" via HanyuPinyin → false '
            + '(another syllable entirely)', () => {
            expect(new ReadingAidPinyinToneReader().isYiBase('bu4')).toBe(false);
        });

        it('empty string via HanyuPinyin → false '
            + '(boundary: zero-length)', () => {
            expect(new ReadingAidPinyinToneReader().isYiBase('')).toBe(false);
        });
    });


    // ── spellYiSecondTone ─────────────────────────────────────────────────────

    describe('spellYiSecondTone (decision-table: mode)', () => {

        it('HanyuPinyin → "yi2" '
            + '(mutation pin: "yi4" would give 四聲 not 二聲)', () => {
            expect(new ReadingAidPinyinToneReader().spellYiSecondTone()).toBe('yi2');
        });
    });


    // ── spellYiFourthTone ─────────────────────────────────────────────────────

    describe('spellYiFourthTone (decision-table: mode)', () => {

        it('HanyuPinyin → "yi4" '
            + '(mutation pin: "yi2" would give 二聲 not 四聲)', () => {
            expect(new ReadingAidPinyinToneReader().spellYiFourthTone()).toBe('yi4');
        });
    });
});

describe('ReadingAidPinyinToneReader: a tone digit counts only at the end of a syllable', () => {
    it('a digit that is not the last character is no tone', () => {
        expect(new ReadingAidPinyinToneReader().readTone('bu4x')).toBe(0);
    });

    it('一 sandhi to the fourth tone is not the second-tone form', () => {
        const reader = new ReadingAidPinyinToneReader();

        expect(reader.spellYiFourthTone()).toBe('yi4');
        expect(reader.spellYiFourthTone()).not.toBe(reader.spellYiSecondTone());
    });
});
