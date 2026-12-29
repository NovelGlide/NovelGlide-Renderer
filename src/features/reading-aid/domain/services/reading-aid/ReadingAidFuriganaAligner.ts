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
 * kana as anchors. Total function, never throws, and NEVER guesses: a reading
 * that fits the surface in no way, or in more than one, stays over the whole
 * word as one group run. This is the TS twin of the Dart-side aligner — the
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

        // No reading, or no kanji to read: kana annotates itself.
        if (reading.length === 0 || segments.every((segment) => segment.isKana)) {
            return segments.map((segment) => new ReadingAidFuriganaRunEntity(segment.text, null));
        }

        // The first kanji takes as little of the reading as it can, then as much
        // as it can, and so on: where both ways split it alike, no other way does.
        const shortest = this._splitReading(segments, reading, '(.+?)');
        const longest = this._splitReading(segments, reading, '(.+)');
        if (shortest.length === 0 || shortest.some((slice, i) => slice !== longest[i])) {
            return [new ReadingAidFuriganaRunEntity(surface, reading)];
        }
        const slices = shortest.values();
        return segments.map((segment) => new ReadingAidFuriganaRunEntity(
            segment.text,
            segment.isKana ? null : slices.next().value!,
        ));
    }

    /**
     * The part of [reading] each kanji segment takes, matched by [kanjiPattern],
     * with every kana segment read as itself; empty when the reading doesn't fit.
     */
    private _splitReading(
        segments: ReadingAidFuriganaSegmentEntity[],
        reading: string,
        kanjiPattern: string,
    ): string[] {
        // Kana holds no character a pattern reads as anything but itself.
        const pattern = segments.map((segment) => (
            segment.isKana ? this.convertKatakanaToHiragana(segment.text) : kanjiPattern
        )).join('');
        return new RegExp(`^${pattern}$`, 'u').exec(reading)?.slice(1) ?? [];
    }
}
