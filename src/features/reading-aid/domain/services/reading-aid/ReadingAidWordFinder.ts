import type { ReadingAidFuriganaRunEntity } from '../../entities/ReadingAidFuriganaRunEntity';
import type { ReadingAidFuriganaAligner } from './ReadingAidFuriganaAligner';
import type { ReadingAidFuriganaFinder } from './ReadingAidFuriganaFinder';
import type { ReadingAidZhReadingFinder } from './ReadingAidZhReadingFinder';
import type { ReadingAidKuromojiTokenEntity } from '../../entities/ReadingAidKuromojiTokenEntity';
import { ReadingAidLookupLanguageEnum } from '../../entities/ReadingAidLookupLanguageEnum';
import { ReadingAidBookWordEntity } from '../../entities/ReadingAidBookWordEntity';
import { ReadingAidWordEntity } from '../../entities/ReadingAidWordEntity';
import { ReadingAidInnerWordEntity } from '../../entities/ReadingAidInnerWordEntity';
import type { ReadingAidBookScriptEnum } from '../../entities/ReadingAidBookScriptEnum';
import type { ReadingAidDictionaryRepository } from '../../repositories/ReadingAidDictionaryRepository';

/** How many words on each side of a tapped one go with it, to find a longer word in. */
export const NEIGHBOR_WORD_COUNT = 7;

/**
 * A stretch of characters that can be part of a Chinese word: Han ones, of two
 * UTF-16 units too (planes 2 and 3), and no emoji (plane 1).
 */
const HAN_RUN_PATTERN = /[\u3400-\uD7FF\uE000-\uFAFF\u{20000}-\u{3FFFF}]+/gu;

/** What a token that is more than punctuation or a space has. */
const WORD_CHARACTER_PATTERN = /[\p{L}\p{N}]/u;

/**
 * Finds the word a tap falls in, from the tables the Finders were given: which
 * word of the text covers the tapped offset, its dictionary form and the
 * reading of that form, and which words stand beside it. Chinese is cut with
 * the word list of the book's script, which the dictionary repository keeps. It
 * loads nothing; `ReadingAidService` has each table and word list loaded and
 * chooses the Finder.
 */
export class ReadingAidWordFinder {
    constructor(
        private readonly _readingAidDictionaryRepository: ReadingAidDictionaryRepository,
        private readonly _readingAidFuriganaAligner: ReadingAidFuriganaAligner,
    ) {}

    /**
     * Chinese: the whole word the tapped character is in, of the most likely
     * way to cut the text around it with the word list of [script], so 今天氣很好
     * gives 天氣; with the reading each of its characters has in [text]. The words
     * beside it are up to `NEIGHBOR_WORD_COUNT` on each side, none past a character
     * that is not Han (punctuation, a letter, a space). Without the word list or the
     * table of [finder]: the tapped character alone, with the reading the table
     * gives it; a single Han character is still a valid dictionary headword.
     */
    findChineseWord(
        finder: ReadingAidZhReadingFinder,
        script: ReadingAidBookScriptEnum,
        text: string,
        offset: number,
    ): ReadingAidWordEntity {
        const cutWords = this._cutAround(finder, script, text, offset);
        const found = cutWords.findIndex((each) => offset < each.start + each.text.length);
        const index = Math.max(found, 0);
        const first = Math.max(index - NEIGHBOR_WORD_COUNT, 0);
        const words = found < 0
            ? [this._buildChineseWord(finder, text, offset, this._readCharacterAt(text, offset))]
            : cutWords.slice(first, index + NEIGHBOR_WORD_COUNT + 1);
        const tapped = words[index - first];
        return new ReadingAidWordEntity(
            ReadingAidLookupLanguageEnum.Zh,
            words,
            index - first,
            tapped.text,
            '',
            finder.findWordReadings(text, tapped.start, tapped.text.length),
            [],
            tapped.forms,
            finder.listInterchangeForms(tapped.text),
            this._listInnerWords(finder, script, text, offset, tapped),
        );
    }

    /**
     * The words the Han characters around [offset] are cut into, as the book
     * writes them. They are cut by their standard spelling, unit for unit as long,
     * because the word list holds no variant characters. None without a word
     * list or a table, or when no Han character is there.
     */
    private _cutAround(
        finder: ReadingAidZhReadingFinder,
        script: ReadingAidBookScriptEnum,
        text: string,
        offset: number,
    ): ReadingAidBookWordEntity[] {
        const run = [...text.matchAll(HAN_RUN_PATTERN)]
            .filter((each) => offset >= each.index)
            .pop();
        if (run === undefined || !finder.hasTable) {
            return [];
        }
        let start = run.index;
        const standardText = finder.spellInStandard(text).slice(start, start + run[0].length);
        return this._readingAidDictionaryRepository.cutChineseWords(script, standardText)
            .map((spelling) => {
                const word = this._buildChineseWord(finder, text, start, spelling);
                start += spelling.length;
                return word;
            });
    }

    /** The word at [start] of [text] that is written [spelling] in standard characters. */
    private _buildChineseWord(
        finder: ReadingAidZhReadingFinder,
        text: string,
        start: number,
        spelling: string,
    ): ReadingAidBookWordEntity {
        const word = text.slice(start, start + spelling.length);
        return new ReadingAidBookWordEntity(start, word, finder.listStandardForms(word, spelling));
    }

    /** The whole character at [offset] of [text], of two UTF-16 units too. */
    private _readCharacterAt(text: string, offset: number): string {
        return String.fromCodePoint(text.codePointAt(offset) ?? 0);
    }

    /**
     * The shorter words inside [word] that hold the character at [offset] of
     * [text], the longest first and then the first in the text: the stretches the
     * word list of [script] keeps whole, and the character itself.
     */
    private _listInnerWords(
        finder: ReadingAidZhReadingFinder,
        script: ReadingAidBookScriptEnum,
        text: string,
        offset: number,
        word: ReadingAidBookWordEntity,
    ): ReadingAidInnerWordEntity[] {
        const standardText = finder.spellInStandard(text);
        const characters = [...word.text];
        const tapped = [...text.slice(word.start, offset)].length;
        const stretches: { first: number; characters: string[] }[] = [];
        for (let first = 0; first <= tapped; first += 1) {
            for (let end = tapped + 1; end <= characters.length; end += 1) {
                stretches.push({ first, characters: characters.slice(first, end) });
            }
        }
        return stretches
            .filter((each) => each.characters.length < characters.length)
            .sort((a, b) => b.characters.length - a.characters.length)
            .flatMap((each) => {
                const inner = each.characters.join('');
                const start = characters.slice(0, each.first).join('').length;
                const textStart = word.start + start;
                const spelling = standardText.slice(textStart, textStart + inner.length);
                if (this._readingAidDictionaryRepository
                    .cutChineseWords(script, spelling).length > 1) {
                    return [];
                }
                return [new ReadingAidInnerWordEntity(
                    start,
                    inner,
                    finder.listStandardForms(inner, spelling),
                    finder.findWordReadings(text, textStart, inner.length),
                    finder.listInterchangeForms(inner),
                )];
            });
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
