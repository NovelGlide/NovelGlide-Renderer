import type { ReadingAidFuriganaRunEntity } from '../../entities/ReadingAidFuriganaRunEntity';
import type { ReadingAidFuriganaAligner } from './ReadingAidFuriganaAligner';
import type { ReadingAidFuriganaFinder } from './ReadingAidFuriganaFinder';
import type { ReadingAidZhReadingFinder } from './ReadingAidZhReadingFinder';
import type { ReadingAidKuromojiTokenEntity } from '../../entities/ReadingAidKuromojiTokenEntity';
import { ReadingAidLookupLanguageEnum } from '../../entities/ReadingAidLookupLanguageEnum';
import { ReadingAidBookWordEntity } from '../../entities/ReadingAidBookWordEntity';
import { ReadingAidWordEntity } from '../../entities/ReadingAidWordEntity';
import { ReadingAidZhWordMatchEntity } from '../../entities/ReadingAidZhWordMatchEntity';
import { NEIGHBOR_WORD_COUNT } from './ReadingAidZhWordMatcher';

/** What a token that is more than punctuation or a space has. */
const WORD_CHARACTER_PATTERN = /[\p{L}\p{N}]/u;

/**
 * Finds the word a tap falls in, from the tables the Finders were given: which
 * word of the text covers the tapped offset, its dictionary form and the
 * reading of that form, and which words stand beside it. It loads nothing;
 * `ReadingAidService` has each table loaded and chooses the Finder.
 */
export class ReadingAidWordFinder {
    constructor(private readonly _readingAidFuriganaAligner: ReadingAidFuriganaAligner) {}

    /**
     * Chinese: the whole word of the table containing the tapped character
     * (whole-word lookup), so 圖書館員 / 系統一致 look up as words, not single characters, with
     * the reading each of its characters has in [text]. When the Finder has no table: the
     * tapped character alone, with no reading. When the table covers no word
     * there: the tapped character alone, with its own reading; a single Han
     * character is still a valid dictionary headword. The words beside it are
     * those `ReadingAidZhWordMatcher.findToken` gives.
     */
    findChineseWord(
        finder: ReadingAidZhReadingFinder,
        text: string,
        offset: number,
    ): ReadingAidWordEntity {
        const match = finder.findToken(text, offset) ?? new ReadingAidZhWordMatchEntity(
            [new ReadingAidBookWordEntity(offset, text[offset], [])],
            0,
        );
        const { start, text: surface, forms } = match.tappedWord;
        return new ReadingAidWordEntity(
            ReadingAidLookupLanguageEnum.Zh,
            match.words,
            match.tappedIndex,
            surface,
            '',
            finder.findWordReadings(text, start, surface.length),
            [],
            forms,
            finder.hasTable ? finder.listInterchangeForms(surface) : [],
        );
    }

    /**
     * Japanese: the token whose character span contains [offset], with its
     * **dictionary form** (辞書形) as the surface so it matches JMdict's
     * headword keying; the surface form when kuromoji reports `'*'` (unknown
     * base form). The words beside it are the tokens there, up to
     * `NEIGHBOR_WORD_COUNT` on each side, none past punctuation or a space.
     * When the Finder has no table: the tapped character alone, with no
     * reading, as in Chinese. Null when no token covers the offset.
     */
    findJapaneseWord(
        finder: ReadingAidFuriganaFinder,
        text: string,
        offset: number,
    ): ReadingAidWordEntity | null {
        const tokens: ReadingAidKuromojiTokenEntity[] = [];
        const words: ReadingAidBookWordEntity[] = [];
        let cursor = 0;
        for (const token of finder.tokenize(text)) {
            const start = text.indexOf(token.surfaceForm, cursor);
            if (start >= 0) {
                cursor = start + token.surfaceForm.length;
                tokens.push(token);
                words.push(new ReadingAidBookWordEntity(
                    start,
                    token.surfaceForm,
                    this._listDictionaryForms(token),
                ));
            }
        }
        if (words.length === 0) {
            return this._buildUnsplitJapaneseWord(text, offset);
        }
        const index = words.findIndex((word) => offset >= word.start
            && offset < word.start + word.text.length);
        if (index < 0) {
            return null;
        }
        let first = index;
        while (index - first < NEIGHBOR_WORD_COUNT
            && this._isJoined(words[first - 1], words[first])) {
            first -= 1;
        }
        let last = index;
        while (last - index < NEIGHBOR_WORD_COUNT
            && this._isJoined(words[last], words[last + 1])) {
            last += 1;
        }
        return this._buildJapaneseWord(
            finder,
            tokens[index],
            words.slice(first, last + 1),
            index - first,
        );
    }

    /** The character at [offset] alone, from a text no dictionary has split. */
    private _buildUnsplitJapaneseWord(text: string, offset: number): ReadingAidWordEntity {
        const surface = text[offset];
        return new ReadingAidWordEntity(
            ReadingAidLookupLanguageEnum.Ja,
            [new ReadingAidBookWordEntity(offset, surface, [])],
            0,
            surface,
            '',
            [],
            [],
            [],
            [],
        );
    }

    /** Whether [before] and [after] are both words, with nothing of the text between them. */
    private _isJoined(
        before: ReadingAidBookWordEntity | undefined,
        after: ReadingAidBookWordEntity | undefined,
    ): boolean {
        return before !== undefined
            && after?.start === before.start + before.text.length
            && WORD_CHARACTER_PATTERN.test(before.text)
            && WORD_CHARACTER_PATTERN.test(after.text);
    }

    /** The dictionary form of [token] when it isn't what the text has (なっ: なる). */
    private _listDictionaryForms(token: ReadingAidKuromojiTokenEntity): string[] {
        const form = this._readKnownForm(token.basicForm);
        return form === '' || form === token.surfaceForm ? [] : [form];
    }

    private _buildJapaneseWord(
        finder: ReadingAidFuriganaFinder,
        token: ReadingAidKuromojiTokenEntity,
        words: ReadingAidBookWordEntity[],
        tappedIndex: number,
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
            words,
            tappedIndex,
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
