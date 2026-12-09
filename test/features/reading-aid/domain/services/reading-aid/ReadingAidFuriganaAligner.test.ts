/**
 * Unit tests for `alignFuriganaRuns` / `convertKatakanaToHiragana`
 * (`src/features/reading-aid/domain/services/ReadingAidFuriganaAligner.ts`).
 *
 * **The whole shared corpus must yield zero mismatches.** The bulk of the coverage
 * below is driven by the SHARED corpus fixture
 * (`test/fixtures/furigana_alignment/corpus.json`, never
 * bundled into the renderer) — the host also checks the same fixture, so both
 * sides are pinned to the same rules. The corpus was derived ADVERSARIALLY from the written
 * alignment rules (hand-traced independently, then cross-checked against both
 * implementations) — a corpus case is never adjusted to match what the code
 * happens to do.
 *
 * **Behavior contract extracted from source (see the file's own doc comment
 * for the full rules):**
 * - Surface splits into maximal kana / non-kana segments (codepoint-based,
 *   so non-BMP kanji stay intact).
 * - Reading is normalized to hiragana; kana segments anchor a single forward
 *   pointer into the reading; kanji segments receive the slice between
 *   anchors.
 * - ANY anchor-mismatch / empty-slice / non-flush-leading-anchor /
 *   leftover-reading / feasible-ambiguity condition falls back to ONE
 *   whole-group run — never guesses between competing parses.
 * - Pure-kanji surface → single group run. Pure-kana surface → bare segment
 *   runs (no ruby, regardless of what reading was supplied). Empty reading →
 *   bare segment runs. Empty surface → `[]`.
 *
 * **Test design techniques:**
 * - **Equivalence partitioning + boundary value analysis** — the corpus's
 *   five buckets (a: single-kanji-segment okurigana, b: multi-kanji-segment
 *   compounds, c: 熟字訓, d: no-anchor pure-kanji compounds, e: misalignment /
 *   edge cases) partition the input space; each bucket's cases cover its
 *   boundaries (shortest pair, longest chain, leading- vs trailing-kana
 *   anchor shape).
 * - **Error guessing** — 促音 (っ), non-BMP kanji (surrogate pair), katakana
 *   surface/reading, empty surface/reading, every distinct fallback trigger
 *   (missing anchor, empty slice x2 shapes, non-flush leading anchor,
 *   leftover reading, feasible ambiguity).
 * - **Mutation sensitivity** — case `e6` pins the ambiguity guard's `<=`
 *   boundary exactly at equality (alternativeIndex + anchorLen +
 *   minimalNeedAfter === readingLen); flipping to `<` would wrongly
 *   mono-split it. Case `b7`'s near-miss (an infeasible later occurrence of
 *   an anchor) pins that the guard does NOT over-fire on every repeat.
 * - **Scenario / use-case** — real dictionary words throughout buckets a-d.
 *
 * This is exactly the class of silent-wrong-annotation bug the corpus exists to
 * catch before it reaches the reader UI.
 */

import * as fs from 'fs';

import { ReadingAidFuriganaAligner } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidFuriganaAligner';
import { ReadingAidFuriganaRunEntity } from '@src/features/reading-aid/domain/entities/ReadingAidFuriganaRunEntity';
import { resolveRepoPath } from '../../../../../support/RepoPath';

const aligner = new ReadingAidFuriganaAligner();

/** A run as the shared corpus writes it: a bare segment has no `reading`. */
interface CorpusRun {
    text: string;
    reading?: string;
}

interface CorpusCase {
    id: string;
    bucket: string;
    surface: string;
    reading: string;
    expected: CorpusRun[];
    note: string;
}

interface Corpus {
    cases: CorpusCase[];
}

const corpusPath = resolveRepoPath('test/fixtures/furigana_alignment/corpus.json');
const corpus: Corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf-8'));

/** A run with its reading spelled out: a bare segment reads `''`. */
class NormalizedRun {
    constructor(readonly text: string, readonly reading: string) {}
}

// Normalizes a run list so a missing `reading` key (bare segment) compares
// equal to an explicit empty string and to null — the corpus, the TS aligner
// (`null`) and the Dart aligner (always-present `''`) spell the same "no
// ruby" differently; the fixture documents this and both harnesses normalize
// it away before asserting.
function normalize(runs: ReadonlyArray<CorpusRun | ReadingAidFuriganaRunEntity>): NormalizedRun[] {
    return runs.map((run) => new NormalizedRun(run.text, run.reading ?? ''));
}

describe('alignFuriganaRuns — shared corpus parity check', () => {

    // One assertion per corpus case, grouped by bucket so a failure's bucket
    // (and therefore its risk class) is immediately visible in the test report.
    const byBucket = new Map<string, CorpusCase[]>();
    for (const corpusCase of corpus.cases) {
        const bucketCases = byBucket.get(corpusCase.bucket) ?? [];
        bucketCases.push(corpusCase);
        byBucket.set(corpusCase.bucket, bucketCases);
    }

    const bucketLabels: Record<string, string> = {
        a: 'bucket a — single-kanji-segment okurigana (equivalence partitioning + boundary)',
        b: 'bucket b — multi-kanji-segment compounds (equivalence partitioning + boundary + mutation sensitivity)',
        c: 'bucket c — 熟字訓 jukujikun (equivalence partitioning: pure-kanji whole-group)',
        d: 'bucket d — no-anchor pure-kanji compounds (equivalence partitioning + boundary)',
        e: 'bucket e — misalignment / edge cases (error guessing + boundary + mutation sensitivity)',
    };

    for (const [bucket, cases] of byBucket.entries()) {
        describe(bucketLabels[bucket] ?? `bucket ${bucket}`, () => {
            for (const corpusCase of cases) {
                it(`${corpusCase.id}: "${corpusCase.surface}" x "${corpusCase.reading}" — `
                    + `${corpusCase.note}`, () => {
                    const actual = aligner.alignFuriganaRuns(corpusCase.surface, corpusCase.reading);
                    expect(normalize(actual)).toEqual(normalize(corpusCase.expected));
                });
            }
        });
    }

    // Mutation pin: the corpus must not be accidentally emptied by a bad edit.
    it('[BVA]: corpus has cases in every bucket a-e', () => {
        expect(byBucket.size).toBe(5);
        for (const bucket of ['a', 'b', 'c', 'd', 'e']) {
            expect((byBucket.get(bucket) ?? []).length).toBeGreaterThan(0);
        }
    });
});

describe('alignFuriganaRuns — kana block boundaries', () => {
    // Each edge code point of the hiragana (U+3041..U+309F) and katakana
    // (U+30A0..U+30FF) blocks is kana: it splits from the kanji before it and
    // anchors the reading. Read as non-kana, the surface would be one kanji
    // segment and come back as a single whole-group run.
    it.each([
        ['ぁ', 'U+3041, first hiragana'],
        ['ゟ', 'U+309F, last hiragana'],
        ['゠', 'U+30A0, first katakana'],
        ['ヿ', 'U+30FF, last katakana'],
    ])('[BVA]: "%s" (%s) is a kana anchor', (kana) => {
        expect(normalize(aligner.alignFuriganaRuns(`漢${kana}`, `かん${kana}`))).toEqual([
            new NormalizedRun('漢', 'かん'),
            new NormalizedRun(kana, ''),
        ]);
    });

    // A code point below the hiragana block stays in the kanji segment and
    // takes its share of the reading. Read as kana, it would join the trailing
    // の into an anchor the reading does not contain, and the surface would
    // come back as a single whole-group run.
    it.each([
        ['぀', 'U+3040, just below hiragana'],
        ['々', 'U+3005, iteration mark'],
        ['3', 'U+0033, ASCII digit'],
    ])('[BVA]: "%s" (%s) is not a kana anchor', (nonKana) => {
        expect(normalize(aligner.alignFuriganaRuns(`漢${nonKana}の`, 'かんじの'))).toEqual([
            new NormalizedRun(`漢${nonKana}`, 'かんじ'),
            new NormalizedRun('の', ''),
        ]);
    });
});

describe('convertKatakanaToHiragana', () => {

    // ── Boundary: empty input ────────────────────────────────────────────

    it('[BVA]: empty string returns empty string unchanged', () => {
        expect(aligner.convertKatakanaToHiragana('')).toBe('');
    });

    // ── Equivalence partitioning: pure katakana ──────────────────────────

    it('[EP]: pure katakana word folds to hiragana '
        + '("タベル" → "たべる")', () => {
        expect(aligner.convertKatakanaToHiragana('タベル')).toBe('たべる');
    });

    it('[EP]: single katakana character folds '
        + '("ケ" → "け")', () => {
        expect(aligner.convertKatakanaToHiragana('ケ')).toBe('け');
    });

    // ── Boundary: fold range edges (ァ..ヶ) ───────────────────────────────

    it('[BVA]: "ァ" (lowest folded katakana, U+30A1) → "ぁ"', () => {
        expect(aligner.convertKatakanaToHiragana('ァ')).toBe('ぁ');
    });

    it('[BVA]: "ヶ" (highest folded katakana, U+30F6) → "ゖ"', () => {
        expect(aligner.convertKatakanaToHiragana('ヶ')).toBe('ゖ');
    });

    // ── Equivalence partitioning: already-hiragana passthrough ───────────

    it('[EP]: pure hiragana input passes through unchanged', () => {
        expect(aligner.convertKatakanaToHiragana('たべる')).toBe('たべる');
    });

    // ── Error guessing: characters outside the fold range pass through ───

    it('[error guessing]: prolonged-sound mark ー (U+30FC, outside '
        + 'the ァ..ヶ fold range) passes through unchanged — mutation pin: '
        + 'widening the fold range to include it would corrupt long-vowel '
        + 'katakana like "ケーキ"', () => {
        expect(aligner.convertKatakanaToHiragana('ー')).toBe('ー');
    });

    it('[error guessing]: kanji / Han characters pass through '
        + 'unchanged (outside any kana range)', () => {
        expect(aligner.convertKatakanaToHiragana('食')).toBe('食');
    });

    it('[error guessing]: mixed katakana + kanji + hiragana — only '
        + 'the katakana run folds', () => {
        expect(aligner.convertKatakanaToHiragana('食タベる')).toBe('食たべる');
    });

    it('[error guessing]: non-BMP character (surrogate pair) is '
        + 'iterated as one codepoint and passes through unchanged, not split', () => {
        expect(aligner.convertKatakanaToHiragana('\u{20B9F}')).toBe('\u{20B9F}');
    });

    // ── Mutation sensitivity: iteration/mapping preserves order + length ─

    it('[mutation sensitivity]: a multi-character mixed string '
        + 'preserves character count and order after folding', () => {
        const input = 'アイウエオ';
        const result = aligner.convertKatakanaToHiragana(input);
        expect(Array.from(result).length).toBe(Array.from(input).length);
        expect(result).toBe('あいうえお');
    });
});

describe('alignFuriganaRuns: kana-only surfaces and anchors longer than the reading', () => {
    it('an all-kana surface whose reading differs stays bare: no ruby over kana', () => {
        expect(aligner.alignFuriganaRuns('あい', 'かな')).toEqual([new ReadingAidFuriganaRunEntity('あい', null)]);
    });

    it('a trailing kana anchor longer than the whole reading falls back to one group, '
        + 'not a kanji run with an empty reading', () => {
        expect(aligner.alignFuriganaRuns('前おお', 'ま')).toEqual([new ReadingAidFuriganaRunEntity('前おお', 'ま')]);
    });
});
