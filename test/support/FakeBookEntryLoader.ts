/**
 * The book entry loader the page fetches at start: it opens the one book a
 * test built, and finds no chapter that failed to load unless the test gives
 * it a `findChapterLoadFailure` that does.
 */
export class FakeBookEntryLoader {
    constructor(
        readonly openBookAsync: () => Promise<unknown>,
        readonly findChapterLoadFailure: (book: unknown, sectionHref: string) => unknown = () => null,
    ) {}
}
