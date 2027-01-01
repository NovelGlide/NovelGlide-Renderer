import type { FoliateReaderRepository } from '../../../../../core/foliate/domain/repositories/FoliateReaderRepository';
import { ReadingAidNotationEnum } from '../../entities/ReadingAidNotationEnum';
import { ReadingAidBookScriptEnum } from '../../entities/ReadingAidBookScriptEnum';
import { ReadingAidLanguageEnum } from '../../entities/ReadingAidLanguageEnum';
import { ReadingAidLookupLanguageEnum } from '../../entities/ReadingAidLookupLanguageEnum';
import { READING_AID_HAN_PATTERN, READING_AID_KANA_PATTERN } from '../../entities/ReadingAidScriptPattern';

// A small set of common SIMPLIFIED-ONLY Han characters used to disambiguate a
// bare/absent `dc:language` (`zh` without a script subtag): if any appears in
// the loaded section, the book is treated as simplified; absence defaults to
// traditional. A traditional book must never print one of these, so the
// simplified characters it uses as variants (体 还 个, all in
// `dict/taiwan_variant_map.txt`) or as its own (老么) are left out.
const SIMPLIFIED_ONLY_CHARS = new Set(Array.from(
    '见国来长东车马门问间话语说儿们经现样书买卖学觉该让认识',
));

// Substrings of a lower-cased `dc:language` that name the script or the region.
const HANT_LANGUAGE_MARKERS = ['hant', '-tw', '-hk', '-mo'];
const HANS_LANGUAGE_MARKERS = ['hans', '-cn', '-sg', '-my'];

/**
 * Resolves what a book and its text nodes are, for `ReadingAidService`: the
 * effective book language, the notation to annotate a text node with and the
 * book's Han script. It loads no dictionary and sends nothing; the service
 * does both.
 */
export class ReadingAidLanguageResolver {
    // Effective book language, resolved once and cached.
    private _language: ReadingAidLanguageEnum = ReadingAidLanguageEnum.Auto;
    private _resolvedLanguage: ReadingAidLookupLanguageEnum | null = null;

    constructor(private readonly _foliateReaderRepository: FoliateReaderRepository) {}

    /**
     * Set the per-book language override and drop the cached resolution so
     * the next `resolveLanguage` re-reads it. A no-op when unchanged.
     */
    setLanguage(language: ReadingAidLanguageEnum): void {
        if (language === this._language) {
            return;
        }
        this._language = language;
        this._resolvedLanguage = null;
    }

    /**
     * Resolve the effective book language. An explicit override wins;
     * `'auto'` reads foliate's parsed `dc:language` (a string like `'ja'`,
     * `'ja-JP'`, `'zh'`, `'zh-Hant'`, or an array of such) and maps a
     * `ja`/`jp` prefix to Japanese, else Chinese (預設 ZH).
     * Cached per generation.
     */
    resolveLanguage(): ReadingAidLookupLanguageEnum {
        if (this._resolvedLanguage) {
            return this._resolvedLanguage;
        }

        // Explicit override path.
        if (this._language === ReadingAidLanguageEnum.Japanese) {
            this._resolvedLanguage = ReadingAidLookupLanguageEnum.Ja;
            return ReadingAidLookupLanguageEnum.Ja;
        }
        if (this._language === ReadingAidLanguageEnum.Chinese) {
            this._resolvedLanguage = ReadingAidLookupLanguageEnum.Zh;
            return ReadingAidLookupLanguageEnum.Zh;
        }

        // Auto path — read foliate's parsed book language. `epub.js`
        // exposes `dc:language` as a string or string array; take the
        // first entry.
        const lower = this._readBookLanguageTag();
        const isJa = lower !== undefined
            && (lower.startsWith('ja') || lower.startsWith('jp'));
        const resolved = isJa ? ReadingAidLookupLanguageEnum.Ja : ReadingAidLookupLanguageEnum.Zh;
        this._resolvedLanguage = resolved;
        return resolved;
    }

    /**
     * The notation to annotate a text node with; null when it has nothing to
     * annotate. A node goes to furigana when it has kana (definitively
     * Japanese), or when it has Han and the book resolved to Japanese (the
     * pure-kanji-Japanese case); any other node with Han is Chinese, in the
     * notation of [zhReadingMode]: `Zhuyin` draws 注音, any other value 漢語拼音.
     */
    resolveNotation(
        text: string,
        zhReadingMode: ReadingAidNotationEnum,
    ): ReadingAidNotationEnum | null {
        const hasHan = READING_AID_HAN_PATTERN.test(text);
        if (READING_AID_KANA_PATTERN.test(text)
            || (hasHan && this.resolveLanguage() === ReadingAidLookupLanguageEnum.Ja)) {
            return ReadingAidNotationEnum.Furigana;
        }
        if (!hasHan) {
            return null;
        }
        return zhReadingMode === ReadingAidNotationEnum.Zhuyin
            ? ReadingAidNotationEnum.Zhuyin
            : ReadingAidNotationEnum.Pinyin;
    }

    /**
     * The notation whose data says what a voice must be told of the book's
     * readings: kana for Japanese, 注音 for 繁體. Null for any other book. The
     * voice is chosen by the language the book declares, so that decides here
     * too, never the reader's own choice for the reading aid.
     */
    resolveSpokenNotation(): ReadingAidNotationEnum | null {
        const tag = this._readBookLanguageTag()?.replace(/_/g, '-');
        if (tag?.match(/^ja(?:-|$)/)) {
            return ReadingAidNotationEnum.Furigana;
        }
        return tag?.startsWith('zh-')
            && this._detectScriptOfLanguageTag(tag) === ReadingAidBookScriptEnum.Hant
            ? ReadingAidNotationEnum.Zhuyin
            : null;
    }

    /**
     * The book's Han SCRIPT (`'hant' | 'hans' | 'unknown'`), for the service to
     * report to Dart so it can resolve the 'auto' reading mode. The renderer
     * OWNS the script signal; Dart OWNS the decision to use that script
     * (single owner per concern).
     *
     * Detection: read foliate's parsed `dc:language` first — `zh-Hant`/`zh-TW`/…
     * → `'hant'`, `zh-Hans`/`zh-CN`/`zh-SG`/… → `'hans'`. A bare/absent `zh`
     * samples [sectionText]'s Han text for a simplified-only character →
     * `'hans'` if found, else `'hant'`. No Han at all, or no text → `'unknown'`.
     */
    detectBookScript(sectionText: string | null | undefined): ReadingAidBookScriptEnum {
        // dc:language script subtag wins when present.
        return this._detectScriptOfLanguageTag(this._readBookLanguageTag())
            ?? this._detectScriptOfText(sectionText);
    }

    /** The first `dc:language` of the book, lower-cased; none when it lists none. */
    private _readBookLanguageTag(): string | undefined {
        const raw = this._foliateReaderRepository.view.book?.metadata?.language;
        const tag = Array.isArray(raw) ? raw[0] : raw;
        return tag?.toLowerCase();
    }

    private _detectScriptOfLanguageTag(
        lowerTag: string | undefined,
    ): ReadingAidBookScriptEnum | null {
        if (lowerTag === undefined) {
            return null;
        }
        if (HANT_LANGUAGE_MARKERS.some((marker) => lowerTag.includes(marker))) {
            return ReadingAidBookScriptEnum.Hant;
        }
        if (HANS_LANGUAGE_MARKERS.some((marker) => lowerTag.includes(marker))) {
            return ReadingAidBookScriptEnum.Hans;
        }
        return null;
    }

    /**
     * Bare/absent `zh` (or a non-zh tag on a Han-bearing book): sample the
     * section text. No Han at all → unknown; a simplified-only char → hans;
     * else hant (the safe default).
     */
    private _detectScriptOfText(sectionText: string | null | undefined): ReadingAidBookScriptEnum {
        // A page with no body (a fixed-layout page of one picture) has no text.
        if (!sectionText) {
            return ReadingAidBookScriptEnum.Unknown;
        }
        let hasSeenHan = false;
        for (const ch of sectionText) {
            if (SIMPLIFIED_ONLY_CHARS.has(ch)) {
                return ReadingAidBookScriptEnum.Hans;
            }
            hasSeenHan = hasSeenHan || READING_AID_HAN_PATTERN.test(ch);
        }
        return hasSeenHan ? ReadingAidBookScriptEnum.Hant : ReadingAidBookScriptEnum.Unknown;
    }
}
