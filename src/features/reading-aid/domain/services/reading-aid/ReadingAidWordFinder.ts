import type { ReadingAidFuriganaRunEntity } from '../../entities/ReadingAidFuriganaRunEntity';
import type { ReadingAidFuriganaAligner } from './ReadingAidFuriganaAligner';
import type { ReadingAidFuriganaFinder } from './ReadingAidFuriganaFinder';
import type { ReadingAidZhReadingFinder } from './ReadingAidZhReadingFinder';
import type { ReadingAidKuromojiTokenEntity } from '../../entities/ReadingAidKuromojiTokenEntity';
import { ReadingAidLookupLanguageEnum } from '../../entities/ReadingAidLookupLanguageEnum';
import { ReadingAidWordEntity } from '../../entities/ReadingAidWordEntity';

/**
 * Finds the word a tap falls in, from the tables the Finders were given: which
 * word of the text covers the tapped offset, its dictionary form and the
 * reading of that form. It loads nothing; `ReadingAidService` has each table
 * loaded and chooses the Finder.
 */
export class ReadingAidWordFinder {
    constructor(private readonly _readingAidFuriganaAligner: ReadingAidFuriganaAligner) {}

    /**
     * Chinese: the whole word of the table containing the tapped character
     * (whole-word lookup), so 圖書館員 / 系統一致 look up as words, not single characters, with
     * the reading of each of its characters. When the Finder has no table: the
     * tapped character alone, with no reading. When the table covers no word
     * there: the tapped character alone, with its own reading; a single Han
     * character is still a valid dictionary headword.
     */
    findChineseWord(
        finder: ReadingAidZhReadingFinder,
        text: string,
        offset: number,
    ): ReadingAidWordEntity {
        if (!finder.hasTable) {
            return this._buildChineseWord(offset, 1, text[offset], [], [], []);
        }
        const match = finder.findToken(text, offset);
        const start = match?.start ?? offset;
        const length = match?.length ?? 1;
        const surface = match?.surface ?? text[offset];
        const readingPerChar = this._findReadingPerChar(finder, surface);
        return this._buildChineseWord(
            start,
            length,
            surface,
            readingPerChar,
            finder.listStandardForms(surface),
            finder.listInterchangeForms(surface),
        );
    }

    /**
     * Japanese: the token whose character span contains [offset], with its
     * **dictionary form** (辞書形) as the surface so it matches JMdict's
     * headword keying; the surface form when kuromoji reports `'*'` (unknown
     * base form). Null when the Finder has no table or no token covers the
     * offset.
     */
    findJapaneseWord(
        finder: ReadingAidFuriganaFinder,
        text: string,
        offset: number,
    ): ReadingAidWordEntity | null {
        let cursor = 0;
        for (const token of finder.tokenize(text)) {
            const start = text.indexOf(token.surfaceForm, cursor);
            if (start >= 0) {
                const end = start + token.surfaceForm.length;
                cursor = end;
                if (offset >= start && offset < end) {
                    return this._buildJapaneseWord(finder, token, start);
                }
            }
        }
        return null;
    }

    private _buildChineseWord(
        start: number,
        length: number,
        surface: string,
        readingPerChar: string[],
        standardForms: string[],
        interchangeForms: string[],
    ): ReadingAidWordEntity {
        return new ReadingAidWordEntity(
            ReadingAidLookupLanguageEnum.Zh,
            start,
            length,
            surface,
            '',
            readingPerChar,
            [],
            standardForms,
            interchangeForms,
        );
    }

    /**
     * Per-character display-ready readings, index-aligned 1:1 with [text]
     * (one entry per UTF-16 unit, `''` where a unit has none).
     */
    private _findReadingPerChar(finder: ReadingAidZhReadingFinder, text: string): string[] {
        const readings = Array.from({ length: text.length }, () => '');
        for (const group of finder.findReadingGroups(text, true)) {
            for (const reading of group.readings) {
                readings[reading.start] = reading.reading;
            }
        }
        return readings;
    }

    private _buildJapaneseWord(
        finder: ReadingAidFuriganaFinder,
        token: ReadingAidKuromojiTokenEntity,
        start: number,
    ): ReadingAidWordEntity {
        const base = this._readKnownForm(token.basicForm) || token.surfaceForm;
        // The SENTENCE katakana reading drives the popover's
        // pre-resolution states and the Dart-side variant
        // matching; '*' means kuromoji has no reading.
        const reading = this._readKnownForm(token.reading);

        // Display pairing: the lemma aligned with the lemma's OWN
        // reading (re-tokenized when the tap was a conjugated
        // form) — pairing the lemma with the conjugated reading
        // mis-anchors every okurigana verb/adjective.
        const lemmaReading = base === token.surfaceForm
            ? reading
            : this._findLemmaReading(finder, base);
        let runs: ReadingAidFuriganaRunEntity[] = [];
        if (lemmaReading) {
            runs = this._readingAidFuriganaAligner.alignFuriganaRuns(base, lemmaReading);
        } else if (base !== token.surfaceForm) {
            // Lemma re-tokenize fallback: the dictionary form has
            // no resolvable reading — send no runs (the card
            // renders the bare head). Content-free by contract
            // never log the word itself.
            console.warn('[ReaderLookup] lemma reading unresolved; runs omitted');
        }
        return new ReadingAidWordEntity(
            ReadingAidLookupLanguageEnum.Ja,
            start,
            token.surfaceForm.length,
            base,
            reading,
            [],
            runs,
            [],
            [],
        );
    }

    /** What kuromoji gave for a token's form; '' when it has none (absent or `'*'`). */
    private _readKnownForm(form: string | null): string {
        return form !== null && form !== '*' ? form : '';
    }

    /**
     * The dictionary form's own reading: the lemma re-tokenizes as its own
     * (usually single) dictionary token; concatenated readings cover the
     * multi-token edge. Any unreadable part poisons the whole — a partial
     * reading would mis-anchor every run.
     */
    private _findLemmaReading(finder: ReadingAidFuriganaFinder, lemma: string): string {
        let out = '';
        for (const token of finder.tokenize(lemma)) {
            const reading = this._readKnownForm(token.reading);
            if (!reading) {
                return '';
            }
            out += reading;
        }
        return out;
    }
}
