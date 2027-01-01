import { ReadingAidReadingEntity } from '../../entities/ReadingAidReadingEntity';
import { READING_AID_HAN_PATTERN } from '../../entities/ReadingAidScriptPattern';
import { ReadingAidTokenPlaceEntity } from '../../entities/ReadingAidTokenPlaceEntity';
import type { ReadingAidFuriganaAligner } from './ReadingAidFuriganaAligner';
import type { ReadingAidFuriganaFinder } from './ReadingAidFuriganaFinder';

/** Kana a voice takes as a reading: no middle dot, no space. */
const SPOKEN_KANA = /^[\u3041-\u3096\u309D\u309E\u30A1-\u30FA\u30FC-\u30FE]+$/;

/**
 * Kana with a sound of its own. A reading has some: a run of repeat marks or
 * long-vowel marks alone is the emphasis dots a book prints as ruby.
 */
const SOUNDED_KANA = /[\u3041-\u3096\u30A1-\u30FA]/;

/** What a printed reading may hold between its kana. */
const KANA_SEPARATORS = /[\s・]/g;

/** Ruby longer than this explains the text; it isn't how a word is read. */
const MAX_READING_LENGTH = 100;

/** Marks read as kanji, outside the block {@link READING_AID_HAN_PATTERN} names. */
const KANJI_MARKS = '々〆ヶヵ';

/**
 * Kana that two spellings of one reading differ in: ぢ and づ sound as じ and
 * ず, and many books print ruby without small kana (しようねん for 少年).
 */
const SAME_KANA: ReadonlyMap<string, string> = new Map([
    ['ぢ', 'じ'], ['づ', 'ず'], ['っ', 'つ'], ['ゃ', 'や'], ['ゅ', 'ゆ'], ['ょ', 'よ'],
]);

/** Any kana, where the book gives a kanji of the word no reading. */
const ANY_KANA = '.+';

/**
 * What a voice must be told of a Japanese sentence: the book's own ruby, where
 * it reads a word otherwise than kuromoji does (宇宙 as そら). Text without ruby
 * is left to the voice, and so is ruby the two agree on.
 */
export class ReadingAidJaSpokenReadingFinder {
    constructor(
        private readonly _readingAidFuriganaFinder: ReadingAidFuriganaFinder,
        private readonly _readingAidFuriganaAligner: ReadingAidFuriganaAligner,
    ) {}

    /**
     * Those of [rubies], the book's own over [text], that kuromoji reads
     * otherwise, in order. Ruby over parts of one word becomes one reading.
     * None before the dictionary was loaded.
     */
    findSpokenReadings(
        text: string,
        rubies: readonly ReadingAidReadingEntity[],
    ): ReadingAidReadingEntity[] {
        const tokens = this._placeTokens(text);
        if (tokens.length === 0) {
            return [];
        }
        const readings = this._joinWithinTokens(tokens, this._listKanaRubies(rubies));
        return readings.filter((reading) => reading.reading.length <= MAX_READING_LENGTH
            && !this._isReadAlike(text, tokens, readings, reading));
    }

    /**
     * The words of [text] where they stand in it. They are looked for, not
     * counted: kuromoji loses the characters after two surrogate pairs in a row.
     */
    private _placeTokens(text: string): ReadingAidTokenPlaceEntity[] {
        const places: ReadingAidTokenPlaceEntity[] = [];
        let offset = 0;
        for (const token of this._readingAidFuriganaFinder.tokenize(text)) {
            const start = text.indexOf(token.surfaceForm, offset);
            if (start >= 0) {
                const place = new ReadingAidTokenPlaceEntity(start, token);
                places.push(place);
                offset = place.end;
            }
        }
        return places;
    }

    /** [rubies] in kana alone, less those that are none, such as emphasis dots. */
    private _listKanaRubies(
        rubies: readonly ReadingAidReadingEntity[],
    ): ReadingAidReadingEntity[] {
        return rubies
            .map(({ start, length, reading }) => new ReadingAidReadingEntity(
                start, length, reading.replace(KANA_SEPARATORS, ''),
            ))
            .filter(({ reading }) => SPOKEN_KANA.test(reading) && SOUNDED_KANA.test(reading));
    }

    /** [readings], in order, those side by side in one of [tokens] joined. */
    private _joinWithinTokens(
        tokens: readonly ReadingAidTokenPlaceEntity[],
        readings: readonly ReadingAidReadingEntity[],
    ): ReadingAidReadingEntity[] {
        const joined: ReadingAidReadingEntity[] = [];
        for (const reading of readings) {
            const last = joined.length === 0 ? null : joined[joined.length - 1];
            if (last !== null
                && last.start + last.length === reading.start
                && tokens.some(({ start, end }) => start < reading.start && end > reading.start)) {
                joined[joined.length - 1] = new ReadingAidReadingEntity(
                    last.start,
                    last.length + reading.length,
                    `${last.reading}${reading.reading}`,
                );
            } else {
                joined.push(reading);
            }
        }
        return joined;
    }

    /** Whether kuromoji reads the words [reading] stands in as the book's [readings] do. */
    private _isReadAlike(
        text: string,
        tokens: readonly ReadingAidTokenPlaceEntity[],
        readings: readonly ReadingAidReadingEntity[],
        reading: ReadingAidReadingEntity,
    ): boolean {
        const covering = tokens.filter(({ start, end }) => (
            start < reading.start + reading.length && end > reading.start
        ));
        if (covering.length === 0) {
            return false;
        }
        let read = '';
        for (const { token } of covering) {
            const hasReading = token.reading !== null && token.reading !== '*';
            if (!hasReading && Array.from(token.surfaceForm).some((char) => this._isKanji(char))) {
                return false;
            }
            read += hasReading ? token.reading : token.surfaceForm;
        }
        const pattern = this._buildPattern(
            text,
            readings,
            Math.min(covering[0].start, reading.start),
            Math.max(covering[covering.length - 1].end, reading.start + reading.length),
        );
        return new RegExp(`^${pattern}$`, 'u').test(this._foldKana(read));
    }

    /**
     * How the book reads [text] from [start] to [end]: its [readings], kana as
     * itself, and {@link ANY_KANA} for a run of kanji without a reading.
     */
    private _buildPattern(
        text: string,
        readings: readonly ReadingAidReadingEntity[],
        start: number,
        end: number,
    ): string {
        let pattern = '';
        let at = start;
        while (at < end) {
            const from = at;
            const reading = readings.find((each) => (
                each.start === from && each.start + each.length <= end
            ));
            if (reading !== undefined) {
                pattern += this._foldKana(reading.reading);
                at += reading.length;
            } else if (this._isKanji(text[at])) {
                pattern += pattern.endsWith(ANY_KANA) ? '' : ANY_KANA;
                at += 1;
            } else {
                pattern += this._foldKana(text[at]).replace(/[$()*+.?[\\\]^{|}/]/g, '\\$&');
                at += 1;
            }
        }
        return pattern;
    }

    private _isKanji(char: string): boolean {
        return READING_AID_HAN_PATTERN.test(char) || KANJI_MARKS.includes(char);
    }

    /** [kana] in hiragana, spelled one way for each sound. */
    private _foldKana(kana: string): string {
        return Array.from(this._readingAidFuriganaAligner.convertKatakanaToHiragana(kana))
            .map((char) => SAME_KANA.get(char) ?? char)
            .join('');
    }
}
