import { ReadingAidFuriganaRunEntity } from '../../entities/ReadingAidFuriganaRunEntity';
import { ReadingAidFuriganaSegmentEntity } from '../../entities/ReadingAidFuriganaSegmentEntity';

// Kana blocks (hiragana ぁ..ゟ and katakana ゠..ヿ, incl. ー and marks);
// every other code point (Han, 々, non-BMP kanji, latin) counts as a
// kanji-run code point for segmentation.
const HIRAGANA_START = 0x3041;
const HIRAGANA_END = 0x309f;
const KATAKANA_START = 0x30a0;
const KATAKANA_END = 0x30ff;

// Katakana → hiragana codepoint shift (ァ..ヶ − 0x60), the same fold the
// reading-aid overlay applies before drawing.
const KATAKANA_FOLD_START = 0x30a1;
const KATAKANA_FOLD_END = 0x30f6;
const KANA_SHIFT = 0x60;

/**
 * Per-kanji furigana alignment: splits a Japanese surface + whole-word kana
 * reading into ruby runs — kanji segments carrying their aligned reading
 * slice (mono-ruby), kana segments carrying none — using the surface's own
 * kana as anchors. Total function, never throws, and NEVER guesses: any
 * anchor mismatch, empty slice, or ambiguous split falls back to one
 * whole-word group run. This is the TS twin of the Dart-side aligner — the
 * two follow the same alignment rules and are kept in lockstep by the shared corpus
 * fixture (owned by the consumer, never bundled here); change the corpus first, then
 * both implementations together.
 */
export class ReadingAidFuriganaAligner {
    private _isKana(codePoint: number): boolean {
        return (codePoint >= HIRAGANA_START && codePoint <= HIRAGANA_END)
            || (codePoint >= KATAKANA_START && codePoint <= KATAKANA_END);
    }

    convertKatakanaToHiragana(value: string): string {
        return Array.from(value).map((ch) => {
            const codePoint = ch.codePointAt(0) ?? 0;
            if (codePoint >= KATAKANA_FOLD_START && codePoint <= KATAKANA_FOLD_END) {
                return String.fromCodePoint(codePoint - KANA_SHIFT);
            }
            return ch;
        }).join('');
    }

    // Splits the surface into maximal same-class (kana vs non-kana) segments,
    // iterating by code point so non-BMP kanji stay intact.
    private _splitIntoSegments(surface: string): ReadingAidFuriganaSegmentEntity[] {
        const segments: ReadingAidFuriganaSegmentEntity[] = [];
        let buffer = '';
        let isBufferKana: boolean | null = null;
        for (const ch of surface) {
            const isKana = this._isKana(ch.codePointAt(0) ?? 0);
            if (isBufferKana !== null && isKana !== isBufferKana) {
                segments.push(new ReadingAidFuriganaSegmentEntity(buffer, isBufferKana));
                buffer = '';
            }
            buffer += ch;
            isBufferKana = isKana;
        }
        if (isBufferKana !== null) {
            segments.push(new ReadingAidFuriganaSegmentEntity(buffer, isBufferKana));
        }
        return segments;
    }

    // The minimal reading length the segments AFTER index i still require: a
    // kana segment needs its own length, a kanji segment at least one rune.
    private _calculateMinimalReadingLengthAfter(
        segments: ReadingAidFuriganaSegmentEntity[],
        i: number,
    ): number {
        let need = 0;
        for (let j = i + 1; j < segments.length; j += 1) {
            need += segments[j].isKana ? Array.from(segments[j].text).length : 1;
        }
        return need;
    }

    private _buildWholeGroup(surface: string, reading: string): ReadingAidFuriganaRunEntity[] {
        return [new ReadingAidFuriganaRunEntity(surface, reading)];
    }

    /**
     * Aligns readingKana (any kana script) over surface. Output readings are
     * display-ready hiragana. Empty readingKana yields bare segment runs (no
     * ruby anywhere).
     */
    alignFuriganaRuns(
        surface: string,
        readingKana: string,
    ): ReadingAidFuriganaRunEntity[] {
        // Normalize once; both anchors and output slices are hiragana.
        const reading = this.convertKatakanaToHiragana(readingKana);
        const segments = this._splitIntoSegments(surface);

        // Degenerate shapes resolve before any anchor work: no reading → bare
        // runs; no kanji → kana annotates itself.
        if (reading.length === 0) {
            return segments.map((s) => new ReadingAidFuriganaRunEntity(s.text, null));
        }
        const hasKanji = segments.some((s) => !s.isKana);
        if (!hasKanji) {
            return segments.map((s) => new ReadingAidFuriganaRunEntity(s.text, null));
        }

        // Anchor walk: kana segments must appear in the reading in order; each
        // kanji segment receives the slice between the surrounding anchors.
        // Single forward pointer — no restart (linear-scan invariant). A
        // segment that contradicts the reading ends the walk with a null
        // pointer: group fallback.
        const runs: ReadingAidFuriganaRunEntity[] = [];
        let pointer: number | null = 0;
        for (let i = 0; i < segments.length && pointer !== null; i += 1) {
            pointer = segments[i].isKana
                ? this._alignKanaSegment(segments, i, reading, pointer, runs)
                : this._alignKanjiSegment(segments, i, reading, pointer, runs);
        }

        // The reading must be fully consumed — leftover means the reading and
        // surface disagree; group fallback.
        if (pointer !== reading.length) {
            return this._buildWholeGroup(surface, reading);
        }

        return runs;
    }

    /**
     * Kanji segment: its slice is bounded by the NEXT anchor (or the
     * reading's end when it is the final segment). Returns the pointer after
     * it; null when the segment contradicts the reading.
     */
    private _alignKanjiSegment(
        segments: ReadingAidFuriganaSegmentEntity[],
        i: number,
        reading: string,
        pointer: number,
        runs: ReadingAidFuriganaRunEntity[],
    ): number | null {
        if (i !== segments.length - 1) {
            return pointer;
        }
        const slice = reading.slice(pointer);
        if (slice.length === 0) {
            // Trailing kanji got no reading — contradiction, group.
            return null;
        }
        runs.push(new ReadingAidFuriganaRunEntity(segments[i].text, slice));
        return reading.length;
    }

    /**
     * Kana segment: locate the anchor from the current pointer. Returns the
     * pointer after it; null when the reading cannot be this surface's.
     */
    private _alignKanaSegment(
        segments: ReadingAidFuriganaSegmentEntity[],
        i: number,
        reading: string,
        pointer: number,
        runs: ReadingAidFuriganaRunEntity[],
    ): number | null {
        const current = segments[i];
        const anchor = this.convertKatakanaToHiragana(current.text);
        const index = reading.indexOf(anchor, pointer);
        if (index < 0) {
            // Anchor absent — the reading cannot be this surface's; group.
            return null;
        }

        // A preceding kanji segment must receive a NON-empty slice; a
        // leading kana segment must sit flush at the pointer.
        const isAfterKanji = i > 0 && !segments[i - 1].isKana;
        if (isAfterKanji ? index === pointer : index !== pointer) {
            // Empty slice for the kanji segment, or extra material before a
            // leading anchor that no segment owns — contradiction, group.
            return null;
        }

        // Ambiguity guard: a later occurrence of this anchor that could
        // still complete a full parse means more than one split exists —
        // never guess between them (uncertain → whole group).
        const alternative = reading.indexOf(anchor, index + 1);
        if (alternative !== -1
            && alternative + anchor.length + this._calculateMinimalReadingLengthAfter(segments, i)
                <= reading.length) {
            return null;
        }

        // Commit: the pending kanji slice (when any), then the kana run.
        if (isAfterKanji) {
            runs.push(new ReadingAidFuriganaRunEntity(
                segments[i - 1].text,
                reading.slice(pointer, index),
            ));
        }
        runs.push(new ReadingAidFuriganaRunEntity(current.text, null));
        return index + anchor.length;
    }
}
