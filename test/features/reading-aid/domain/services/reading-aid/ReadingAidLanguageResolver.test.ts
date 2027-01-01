/**
 * Unit tests for `ReadingAidLanguageResolver` (src/features/reading-aid/domain/services/ReadingAidLanguageResolver.ts).
 *
 * **What this file pins:**
 * 1. Language resolution — explicit override takes priority over `dc:language`
 *    auto-detection; 'auto' maps 'ja*'/'jp*' prefixes to 'ja', everything
 *    else to 'zh' (預設 ZH).
 * 2. Cache invalidation — `setLanguage` drops the cached resolution; a
 *    repeated same-value call is a no-op.
 *
 * The dictionaries (kuromoji, the two Chinese tables) are the Finders' and
 * `ReadingAidService`'s, and `setBookScript` is sent by the service; their
 * tests are `ReadingAidService.findWord.test.ts` and
 * `ReadingAidService.bookScript.test.ts`.
 *
 * **Test design techniques per test:**
 * - **Decision-table** — `(language override, dc:language tag) → EffectiveLanguage`
 * - **Equivalence partitioning** — language tag inputs partitioned into
 *   {ja-prefix, jp-prefix, zh-prefix, empty, undefined, array form}.
 * - **State-transition** — setLanguage idempotence + cache clear.
 * - **Mutation sensitivity** — startsWith('ja') || startsWith('jp') guard;
 *   removing either branch misclassifies the respective inputs.
 */

import * as fs from 'fs';

import { ReadingAidLanguageResolver } from '@src/features/reading-aid/domain/services/reading-aid/ReadingAidLanguageResolver';
import { ReadingAidLookupLanguageEnum } from '@src/features/reading-aid/domain/entities/ReadingAidLookupLanguageEnum';
import { ReadingAidLanguageEnum } from '@src/features/reading-aid/domain/entities/ReadingAidLanguageEnum';
import { ReadingAidNotationEnum } from '@src/features/reading-aid/domain/entities/ReadingAidNotationEnum';
import { ReadingAidBookScriptEnum } from '@src/features/reading-aid/domain/entities/ReadingAidBookScriptEnum';
import { FakeLanguageReaderRepository } from '../../../../../support/FakeLanguageReaderRepository';
import { resolveRepoPath } from '../../../../../support/RepoPath';

// A factory for a minimal foliate bridge that exposes just the fields
// ReadingAidLanguageResolver consumes: `view.book?.metadata?.language`.
function makeFoliateReaderRepositoryWithLanguage(language: unknown = undefined): FakeLanguageReaderRepository {
    return new FakeLanguageReaderRepository(language);
}

/** A view of a book that names a language, and counts how many times the book is read. */
class ReadCountingView {
    readCount = 0;

    private readonly _book: FakeLanguageReaderRepository['view']['book'];

    constructor(language: unknown) {
        this._book = new FakeLanguageReaderRepository(language).view.book;
    }

    get book(): FakeLanguageReaderRepository['view']['book'] {
        this.readCount += 1;
        return this._book;
    }
}

/** A bridge whose view counts how many times its book is read. */
class ReadCountingReaderRepository {
    readonly view: ReadCountingView;

    constructor(language: unknown) {
        this.view = new ReadCountingView(language);
    }
}

describe('ReadingAidLanguageResolver', () => {

    // ── resolveLanguage: explicit override ───────────────────────────────

    describe('resolveLanguage — explicit override (decision-table)', () => {
        // Decision-table columns: language='japanese', 'chinese'
        // Expected: override wins regardless of dc:language.

        it('language="japanese" always resolves to "ja" regardless '
            + 'of book dc:language', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('zh-Hant');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);
            resolver.setLanguage(ReadingAidLanguageEnum.Japanese);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Ja);
        });

        it('language="chinese" always resolves to "zh" regardless '
            + 'of book dc:language', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('ja');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);
            resolver.setLanguage(ReadingAidLanguageEnum.Chinese);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Zh);
        });
    });

    // ── resolveLanguage: auto mode (equivalence partitioning) ────────────

    describe('resolveLanguage — auto mode, dc:language tag mapping '
        + '(equivalence partitioning + mutation sensitivity)', () => {
        // Partitions: {ja-prefix, jp-prefix, zh-prefix, empty, undefined,
        //              array form, array with ja first}.

        it('"ja" → "ja" (exact match — most common JP tag)', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('ja');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Ja);
        });

        it('"ja-JP" → "ja" (BCP-47 subtag, startsWith("ja"))', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('ja-JP');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Ja);
        });

        it('"JA" → "ja" (uppercase — function lowercases before '
            + 'startsWith check)', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('JA');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Ja);
        });

        it('"jp" → "ja" (non-standard jp prefix covered by '
            + 'startsWith("jp") branch — mutation pin: removing that branch '
            + 'would make this resolve to "zh")', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('jp');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Ja);
        });

        it('"zh" → "zh" (Chinese)', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('zh');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Zh);
        });

        it('"zh-Hant" → "zh" (Traditional Chinese BCP-47)', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('zh-Hant');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Zh);
        });

        it('"zh-CN" → "zh" (Simplified Chinese)', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('zh-CN');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Zh);
        });

        it('"en" → "zh" (non-CJK language defaults to Chinese, '
            + '預設 ZH)', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('en');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Zh);
        });

        it('empty string "" → "zh" (absent / malformed tag '
            + 'defaults to Chinese)', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Zh);
        });

        it('null book (no dc:language) → "zh" (boundary: '
            + 'foliateReaderRepository.view.book is null)', () => {
            // view.book is null when no EPUB is loaded.
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage();
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Zh);
        });

        it('dc:language as array ["ja", "en"] → "ja" '
            + '(epub.js may return an array; first entry is used)', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage(['ja', 'en']);
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Ja);
        });

        it('dc:language as array ["zh-Hant"] → "zh"', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage(['zh-Hant']);
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Zh);
        });
    });

    // ── resolveLanguage: caching (state-transition) ───────────────────────

    describe('resolveLanguage — result is cached; foliateReaderRepository is not re-called '
        + 'on subsequent calls (state-transition)', () => {

        it('calling resolveLanguage twice returns the same value '
            + 'and the view.book property is only read once (cache hit)', () => {
            const foliateReaderRepository = new ReadCountingReaderRepository('ja');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            resolver.resolveLanguage();
            resolver.resolveLanguage();

            expect(foliateReaderRepository.view.readCount).toBe(1);
        });
    });

    // ── setLanguage: cache invalidation (state-transition) ───────────────

    describe('setLanguage — cache invalidation and idempotence '
        + '(state-transition)', () => {

        it('setLanguage to a different value clears the cached '
            + 'resolution so the next resolveLanguage re-computes', () => {
            // Start with 'auto' + a ZH book → resolves to 'zh'.
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('zh');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            const first = resolver.resolveLanguage();
            expect(first).toBe(ReadingAidLookupLanguageEnum.Zh);

            // Override to 'japanese' — cache must be cleared.
            resolver.setLanguage(ReadingAidLanguageEnum.Japanese);
            const second = resolver.resolveLanguage();
            expect(second).toBe(ReadingAidLookupLanguageEnum.Ja);
        });

        it('setLanguage with the same value is a no-op — '
            + '_resolvedLanguage is NOT cleared (idempotence)', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('zh');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            resolver.setLanguage(ReadingAidLanguageEnum.Auto); // already 'auto' (default)
            const first = resolver.resolveLanguage();

            // Manually verify the cache is set by checking the private field.
            expect((resolver as any)._resolvedLanguage).toBe(ReadingAidLookupLanguageEnum.Zh);

            resolver.setLanguage(ReadingAidLanguageEnum.Auto); // no-op
            expect((resolver as any)._resolvedLanguage).toBe(ReadingAidLookupLanguageEnum.Zh);
            expect(first).toBe(ReadingAidLookupLanguageEnum.Zh);
        });

        it('sequence auto→japanese→chinese produces the expected '
            + 'language at each step (multi-step state-transition)', () => {
            const foliateReaderRepository = makeFoliateReaderRepositoryWithLanguage('zh');
            const resolver = new ReadingAidLanguageResolver(foliateReaderRepository as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Zh); // auto → zh

            resolver.setLanguage(ReadingAidLanguageEnum.Japanese);
            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Ja); // explicit → ja

            resolver.setLanguage(ReadingAidLanguageEnum.Chinese);
            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Zh); // explicit → zh
        });
    });

    // ── Straight at the resolver: the notation of a text and the script of a book ──

    describe('resolveLanguage — a jp-prefixed tag that does not end in jp', () => {
        it('"jpn" → "ja" (the jp prefix alone is enough)', () => {
            const resolver = new ReadingAidLanguageResolver(makeFoliateReaderRepositoryWithLanguage('jpn') as never);

            expect(resolver.resolveLanguage()).toBe(ReadingAidLookupLanguageEnum.Ja);
        });
    });

    describe('resolveNotation — a text with no Han and no kana', () => {
        it.each([
            ['zhuyin', ReadingAidNotationEnum.Zhuyin],
            ['pinyin', ReadingAidNotationEnum.Pinyin],
        ])('has no notation to annotate it with, whichever Chinese one is on (%s)', (_name, mode) => {
            const resolver = new ReadingAidLanguageResolver(makeFoliateReaderRepositoryWithLanguage('zh') as never);

            expect(resolver.resolveNotation('abc 123', mode)).toBeNull();
            expect(resolver.resolveNotation('', mode)).toBeNull();
        });
    });

    describe('detectBookScript — a traditional marker in dc:language beats the text', () => {
        it.each(['zh-Hant', 'zh-TW', 'zh-HK', 'zh-MO'])(
            '"%s" is traditional even when the section holds a simplified-only character',
            (tag) => {
                const resolver = new ReadingAidLanguageResolver(makeFoliateReaderRepositoryWithLanguage(tag) as never);

                expect(resolver.detectBookScript('说')).toBe(ReadingAidBookScriptEnum.Hant);
            },
        );

        it.each(['zh-Hans', 'zh-CN', 'zh-SG', 'zh-MY'])(
            '"%s" is simplified even when the section holds only characters both scripts share',
            (tag) => {
                const resolver = new ReadingAidLanguageResolver(makeFoliateReaderRepositoryWithLanguage(tag) as never);

                expect(resolver.detectBookScript('漢字')).toBe(ReadingAidBookScriptEnum.Hans);
            },
        );

        it('no variant character a traditional book may print makes a book that is only "zh" simplified', () => {
            const resolver = new ReadingAidLanguageResolver(makeFoliateReaderRepositoryWithLanguage('zh') as never);
            const variants = fs
                .readFileSync(resolveRepoPath('test/fixtures/reading_map/taiwan_variant_map.txt'), 'utf8')
                .split('\n')
                .filter((line) => line !== '' && !line.startsWith('#'))
                .map((line) => line[0]);

            expect(variants).toContain('还');
            expect(variants.filter((char) => (
                resolver.detectBookScript(char) !== ReadingAidBookScriptEnum.Hant
            ))).toEqual([]);
        });
    });
});

describe('ReadingAidLanguageResolver.resolveSpokenNotation', () => {
    it.each<[unknown, ReadingAidNotationEnum | null]>([
        ['ja', ReadingAidNotationEnum.Furigana],
        ['ja-JP', ReadingAidNotationEnum.Furigana],
        ['zh-TW', ReadingAidNotationEnum.Zhuyin],
        ['zh_TW', ReadingAidNotationEnum.Zhuyin],
        ['zh-Hant', ReadingAidNotationEnum.Zhuyin],
        [['zh-HK', 'ja'], ReadingAidNotationEnum.Zhuyin],
        // No script named: the voice chosen for it isn't the 繁體 one.
        ['zh', null],
        ['zh-Hans', null],
        ['zh-CN', null],
        ['en-MO', null],
        ['jav', null],
        ['aja', null],
        [undefined, null],
    ])('a book in %s is told of in %s', (language, notation) => {
        const resolver = new ReadingAidLanguageResolver(makeFoliateReaderRepositoryWithLanguage(language) as never);

        expect(resolver.resolveSpokenNotation()).toBe(notation);
    });

    it('goes by what the book declares, not by the language the reader chose for the aid', () => {
        const resolver = new ReadingAidLanguageResolver(makeFoliateReaderRepositoryWithLanguage('zh-TW') as never);
        resolver.setLanguage(ReadingAidLanguageEnum.Japanese);

        expect(resolver.resolveSpokenNotation()).toBe(ReadingAidNotationEnum.Zhuyin);
    });
});
