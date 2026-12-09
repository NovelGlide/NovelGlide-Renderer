/**
 * Minimal type declarations for `@sglkc/kuromoji` (the maintained
 * browser fork of kuromoji.js). The package ships no `.d.ts`; only the
 * surface this project uses is declared — `builder({ dicPath }).build`
 * and `tokenize`. A token is the library's own object, so only its keys
 * are named as strings (`surface_form`, `basic_form`, `reading`), where
 * `ReadingAidDictionaryRepositoryImpl` reads them.
 */
declare module '@sglkc/kuromoji' {
    export interface KuromojiLibraryTokenizer {
        tokenize(text: string): Readonly<Record<string, string>>[];
    }

    interface KuromojiBuilderOption {
        dicPath: string;
    }

    interface KuromojiBuilder {
        build(
            callback: (err: unknown, tokenizer: KuromojiLibraryTokenizer) => void,
        ): void;
    }

    interface Kuromoji {
        builder(option: KuromojiBuilderOption): KuromojiBuilder;
    }

    const kuromoji: Kuromoji;
    export default kuromoji;
}
