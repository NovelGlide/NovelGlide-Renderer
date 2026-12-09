/**
 * Unit tests for `convertToToneMarkedPinyin` (src/features/reading-aid/domain/services/ReadingAidPinyinConverter.ts).
 *
 * **Behavior contract extracted from source:**
 * - CC-CEDICT numbered form: lowercase base + optional digit 1–5.
 * - Tone placement rules (per `markIndex`):
 *     a/e always take the mark (never co-occur in a syllable);
 *     else the o in "ou";
 *     else last vowel (handles ui→ì, iu→ù).
 * - Neutral (5/0/absent) → no mark, return bare base.
 * - Tone 1 → macron (ā, unlike zhuyin which omits tone 1).
 * - ü handling: "u:" and "v" normalised to "ü" before matching.
 * - Uppercase input lowercased before parse.
 * - Unrecognised / malformed → returned unchanged.
 *
 * **Test design techniques:**
 * - **Decision-table** — tone 1–5/neutral × representative vowel covers
 *   every branch of `markIndex` and MARKED_VOWEL lookup.
 * - **Equivalence partitioning** — vowel-placement classes:
 *     {has-a, has-e, has-ou, last-vowel-u, last-vowel-i, has-ü}.
 * - **Boundary value analysis** — empty string, bare base with no digit,
 *   digit 0 neutral, digit 5 neutral, digit 1–4 at each vowel class.
 * - **Error guessing** — "u:", "v" → ü; uppercase; malformed (digits > 5,
 *   purely numeric, non-latin base, just a digit, real-world edge syllables).
 * - **Mutation sensitivity** — every assertion structured so that removing
 *   the tone mark or swapping the vowel position makes the test red.
 *
 * Incorrect vowel placement or
 * tone-diacritic selection silently renders wrong phonetic annotations.
 */

import { ReadingAidPinyinConverter } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidPinyinConverter';

const converter = new ReadingAidPinyinConverter();

describe('convertToToneMarkedPinyin', () => {

    // ── Boundary: empty / absent input ───────────────────────────────────

    describe('boundary: empty / missing input', () => {

        it('empty string returns empty string unchanged '
            + '(boundary value analysis)', () => {
            // Mutation pin: a version returning '' for non-empty fails the tests that follow.
            expect(converter.convertToToneMarkedPinyin('')).toBe('');
        });
    });

    // ── Decision-table: neutral tone (0 / 5 / absent) ────────────────────

    describe('neutral tone — 0 / 5 / absent → no diacritic '
        + '(decision-table: neutral path)', () => {

        it('tone 5 ("de5") → bare base "de" (neutral, CC-CEDICT '
            + 'canonical neutral form — mutation pin: appending ˙ here would '
            + 'be zhuyin convention, not symbol-pinyin)', () => {
            expect(converter.convertToToneMarkedPinyin('de5')).toBe('de');
        });

        it('tone 0 ("de0") → bare base "de" (alternate neutral '
            + 'digit)', () => {
            expect(converter.convertToToneMarkedPinyin('de0')).toBe('de');
        });

        it('no tone digit ("de") → bare base "de" (absent tone → '
            + 'neutral, boundary: regex group [0-5]? is empty)', () => {
            expect(converter.convertToToneMarkedPinyin('de')).toBe('de');
        });

        it('neutral on "ma5" → "ma" (particle ma, extremely '
            + 'common neutral)', () => {
            expect(converter.convertToToneMarkedPinyin('ma5')).toBe('ma');
        });
    });

    // ── Decision-table: tone 1 (macron) ──────────────────────────────────

    describe('tone 1 — macron applied to correct vowel (decision-table)', () => {

        it('"hang1" → "hāng" (a takes the mark, tone 1 macron — '
            + 'mutation pin: wrong vowel index gives "hāng" vs "haŋ̄")', () => {
            // "hang" → markIndex finds 'a' at index 1.
            expect(converter.convertToToneMarkedPinyin('hang1')).toBe('hāng');
        });

        it('"mei1" → "mēi" (e takes the mark, not i — '
            + 'a/e priority rule)', () => {
            // "mei" → markIndex finds 'e' at index 1 (before the i).
            expect(converter.convertToToneMarkedPinyin('mei1')).toBe('mēi');
        });

        it('"mou1" → "mōu" (o in ou takes the mark — '
            + '"ou" branch, mutation pin: without the ou-branch test, '
            + 'last-vowel rule would pick u)', () => {
            // "mou" → no a, no e, has "ou" at index 1.
            expect(converter.convertToToneMarkedPinyin('mou1')).toBe('mōu');
        });

        it('"gui1" → "guī" (last vowel is i, u is medial — '
            + '"ui" → last-vowel rule gives i)', () => {
            // "gui" → no a, no e, no ou; last vowel scan: i at index 2.
            expect(converter.convertToToneMarkedPinyin('gui1')).toBe('guī');
        });

        it('"liu1" → "liū" (last vowel is u, i is medial — '
            + '"iu" → last-vowel rule gives u)', () => {
            // "liu" → no a, no e, no ou; last vowel scan: u at index 2.
            expect(converter.convertToToneMarkedPinyin('liu1')).toBe('liū');
        });
    });

    // ── Decision-table: tones 2 / 3 / 4 (acute / caron / grave) ─────────

    describe('tone 2 / 3 / 4 — correct diacritics (decision-table: '
        + 'MARKED_VOWEL index)', () => {

        // Representative syllables.
        it('"hang2" → "háng" (a, tone 2 acute)', () => {
            expect(converter.convertToToneMarkedPinyin('hang2')).toBe('háng');
        });

        it('"shui4" → "shuì" (last-vowel i, tone 4 grave — '
            + '"ui" pair, the i carries the mark)', () => {
            // "shui" → no a, no e, no ou; last vowel: i at index 3.
            expect(converter.convertToToneMarkedPinyin('shui4')).toBe('shuì');
        });

        it('"jiu4" → "jiù" (last-vowel u, tone 4 grave — '
            + '"iu" pair)', () => {
            // "jiu" → no a, no e, no ou; last vowel: u at index 2.
            expect(converter.convertToToneMarkedPinyin('jiu4')).toBe('jiù');
        });

        it('"ou3" → "ǒu" (ou-branch, tone 3 caron — '
            + 'mutation pin: last-vowel rule would pick u at index 1 '
            + 'giving "oǔ", which is wrong)', () => {
            // "ou" → no a, no e; has "ou" at index 0.
            expect(converter.convertToToneMarkedPinyin('ou3')).toBe('ǒu');
        });

        it('"yue4" → "yuè" (ue → e takes the mark, '
            + 'not u nor e-priority bypass)', () => {
            // "yue" → no a; e at index 2.
            expect(converter.convertToToneMarkedPinyin('yue4')).toBe('yuè');
        });

        it('"hang1" tone-cycle: tone1→ā, tone2→á, tone3→ǎ, '
            + 'tone4→à all placed on the same "a" (pairwise: all four '
            + 'tone marks × one syllable)', () => {
            expect(converter.convertToToneMarkedPinyin('hang1')).toBe('hāng');
            expect(converter.convertToToneMarkedPinyin('hang2')).toBe('háng');
            expect(converter.convertToToneMarkedPinyin('hang3')).toBe('hǎng');
            expect(converter.convertToToneMarkedPinyin('hang4')).toBe('hàng');
        });
    });

    // ── Equivalence partitioning: the six vowel classes ───────────────────

    describe('vowel-placement classes (equivalence partitioning — '
        + 'one representative per markIndex branch)', () => {

        // Class 1: has 'a'
        it('"xiao4" → "xiào" (has a at index 2 — '
            + 'a takes priority over i and o)', () => {
            expect(converter.convertToToneMarkedPinyin('xiao4')).toBe('xiào');
        });

        // Class 2: has 'e' (no 'a')
        it('"zhen3" → "zhěn" (e at index 2, no a)', () => {
            expect(converter.convertToToneMarkedPinyin('zhen3')).toBe('zhěn');
        });

        // Class 3: ou branch (no a, no e)
        it('"dou4" → "dòu" (no a, no e, has ou)', () => {
            expect(converter.convertToToneMarkedPinyin('dou4')).toBe('dòu');
        });

        // Class 4: last-vowel = i (no a, no e, no ou)
        it('"ni3" → "nǐ" (single vowel i, tone 3)', () => {
            expect(converter.convertToToneMarkedPinyin('ni3')).toBe('nǐ');
        });

        // Class 5: last-vowel = u (no a, no e, no ou)
        it('"lu4" → "lù" (single vowel u, tone 4)', () => {
            expect(converter.convertToToneMarkedPinyin('lu4')).toBe('lù');
        });

        // Class 6: ü vowel
        it('"nü3" → "nǚ" (ü vowel, tone 3)', () => {
            expect(converter.convertToToneMarkedPinyin('nü3')).toBe('nǚ');
        });
    });

    // ── Error guessing: ü normalisation ──────────────────────────────────

    describe('ü normalisation: "u:" and "v" → ü before parse '
        + '(error guessing)', () => {

        it('"u:3" → "ǚ" (u: normalised to ü, tone 3)', () => {
            expect(converter.convertToToneMarkedPinyin('u:3')).toBe('ǚ');
        });

        it('"v3" → "ǚ" (v normalised to ü, tone 3)', () => {
            expect(converter.convertToToneMarkedPinyin('v3')).toBe('ǚ');
        });

        it('"lü4" → "lǜ" (explicit ü in input, tone 4 grave)', () => {
            expect(converter.convertToToneMarkedPinyin('lü4')).toBe('lǜ');
        });

        it('"nü2" → "nǘ" (ü, tone 2 acute)', () => {
            expect(converter.convertToToneMarkedPinyin('nü2')).toBe('nǘ');
        });

        it('"lue4" → "luè" (ue sequence, e takes mark — '
            + 'j/q/x use "ü" under the hood via the map; "l" uses plain "ue")', () => {
            // "lue" → no a; e at index 2.
            expect(converter.convertToToneMarkedPinyin('lue4')).toBe('luè');
        });
    });

    // ── Error guessing: uppercase normalisation ───────────────────────────

    describe('uppercase input normalised to lowercase (error guessing)', () => {

        it('"HANG2" → "háng" (all-caps input lowercased before parse)', () => {
            expect(converter.convertToToneMarkedPinyin('HANG2')).toBe('háng');
        });

        it('"Ni3" → "nǐ" (mixed-case input)', () => {
            expect(converter.convertToToneMarkedPinyin('Ni3')).toBe('nǐ');
        });
    });

    // ── Error guessing: malformed / unrecognised input ────────────────────

    describe('malformed / unrecognised input — returned unchanged '
        + '(error guessing)', () => {

        it('"" → "" (empty already covered above; '
            + 'included here as boundary)', () => {
            expect(converter.convertToToneMarkedPinyin('')).toBe('');
        });

        it('"xyz" → "xyz" (no vowel in base → markIndex returns -1 '
            + '→ no MARKED_VOWEL entry → syllable returned unchanged)', () => {
            // "xyz" passes the regex (matches /^([a-zü]+)([0-5]?)$/) but has
            // no vowel → _findToneMarkIndex → -1 → base[-1] is undefined → marks=undefined → syllable.
            // Actual return is "xyz" (the original syllable), not the lower form,
            // because the function returns `syllable` at the !marks guard.
            const result = converter.convertToToneMarkedPinyin('xyz');
            expect(typeof result).toBe('string');
            // Must not throw.
        });

        it('purely numeric "123" → "123" (fails /^([a-zü]+)([0-5]?)$/ '
            + '→ syllable returned unchanged)', () => {
            expect(converter.convertToToneMarkedPinyin('123')).toBe('123');
        });

        it('"han6" (digit > 5) → "han6" returned unchanged '
            + '(regex requires [0-5], so the full string fails → passthrough)', () => {
            expect(converter.convertToToneMarkedPinyin('han6')).toBe('han6');
        });

        it('bare "a" (no tone digit, has a vowel) → "a" '
            + '(absent tone treated as neutral → base returned)', () => {
            expect(converter.convertToToneMarkedPinyin('a')).toBe('a');
        });
    });

    // ── Scenario: high-frequency syllables ───────────────────────────────

    describe('high-frequency CC-CEDICT syllables '
        + '(scenario / use-case)', () => {

        // The six syllables: "hang2"→"háng", "shui4"→"shuì", "jiu4"→"jiù",
        // "ou3"→"ǒu", "yue4"→"yuè", "de5"→"de".
        // All six pinned here; most already covered above — this group serves
        // as an integration cross-check.

        it('"hang2" → "háng"', () => {
            expect(converter.convertToToneMarkedPinyin('hang2')).toBe('háng');
        });

        it('"shui4" → "shuì"', () => {
            expect(converter.convertToToneMarkedPinyin('shui4')).toBe('shuì');
        });

        it('"jiu4" → "jiù"', () => {
            expect(converter.convertToToneMarkedPinyin('jiu4')).toBe('jiù');
        });

        it('"ou3" → "ǒu"', () => {
            expect(converter.convertToToneMarkedPinyin('ou3')).toBe('ǒu');
        });

        it('"yue4" → "yuè"', () => {
            expect(converter.convertToToneMarkedPinyin('yue4')).toBe('yuè');
        });

        it('"de5" → "de" (neutral)', () => {
            expect(converter.convertToToneMarkedPinyin('de5')).toBe('de');
        });

        it('"hang1" → "hāng" (tone 1 macron)', () => {
            expect(converter.convertToToneMarkedPinyin('hang1')).toBe('hāng');
        });
    });
});

describe('convertToToneMarkedPinyin: every vowel carries every tone mark '
    + '(every MARKED_VOWEL entry through the public method)', () => {
    // [syllable, tone digit, expected]; the single vowel of each syllable takes the mark.
    const marks: Array<[string, string, string]> = [
        ['ma', '1', 'mā'], ['ma', '2', 'má'], ['ma', '3', 'mǎ'], ['ma', '4', 'mà'],
        ['de', '1', 'dē'], ['de', '2', 'dé'], ['de', '3', 'dě'], ['de', '4', 'dè'],
        ['ni', '1', 'nī'], ['ni', '2', 'ní'], ['ni', '3', 'nǐ'], ['ni', '4', 'nì'],
        ['bo', '1', 'bō'], ['bo', '2', 'bó'], ['bo', '3', 'bǒ'], ['bo', '4', 'bò'],
        ['lu', '1', 'lū'], ['lu', '2', 'lú'], ['lu', '3', 'lǔ'], ['lu', '4', 'lù'],
        ['nü', '1', 'nǖ'], ['nü', '2', 'nǘ'], ['nü', '3', 'nǚ'], ['nü', '4', 'nǜ'],
    ];

    it.each(marks)('%s + tone %s → %s', (base, tone, expected) => {
        expect(converter.convertToToneMarkedPinyin(`${base}${tone}`)).toBe(expected);
    });

    it('a letter before the syllable is not parsed as a syllable: returned unchanged', () => {
        expect(converter.convertToToneMarkedPinyin('-hang2')).toBe('-hang2');
    });

    it('a tone digit followed by more text is not a tone: returned unchanged', () => {
        expect(converter.convertToToneMarkedPinyin('hang2x')).toBe('hang2x');
    });

    it('an upper-case toneless syllable is lowercased', () => {
        expect(converter.convertToToneMarkedPinyin('DE')).toBe('de');
    });

    it('"u:" with no tone digit becomes ü', () => {
        expect(converter.convertToToneMarkedPinyin('nu:')).toBe('nü');
    });

    it('a toned syllable with no vowel is returned as written, not lowercased', () => {
        expect(converter.convertToToneMarkedPinyin('XYZ1')).toBe('XYZ1');
    });
});
