/** The metadata of a book: its `dc:language`, whatever type the book gave it. */
class FakeLanguageMetadata {
    constructor(readonly language: unknown) {}
}

/** A book that names a language in its metadata. */
class FakeLanguageBook {
    readonly metadata: FakeLanguageMetadata;

    constructor(language: unknown) {
        this.metadata = new FakeLanguageMetadata(language);
    }
}

/** The view of a book that names a language, or of a book that names none (`null`). */
class FakeLanguageView {
    readonly book: FakeLanguageBook | null;

    constructor(language: unknown) {
        this.book = language === undefined ? null : new FakeLanguageBook(language);
    }
}

/**
 * A minimal foliate bridge that exposes only what the reading aid's language
 * lookup consumes, `view.book?.metadata?.language`: the language [language]
 * names as the book's `dc:language`; none for undefined.
 */
export class FakeLanguageReaderRepository {
    readonly view: FakeLanguageView;

    constructor(language: unknown = undefined) {
        this.view = new FakeLanguageView(language);
    }

    /** No section of the book is loaded. */
    getAllLoadedContents(): never[] {
        return [];
    }
}
