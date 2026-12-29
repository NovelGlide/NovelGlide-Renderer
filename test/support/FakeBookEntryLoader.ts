/**
 * The book entry data source the reader opens its book through: it has no
 * listing to fetch, opens the one book a test built, and finds no chapter
 * that failed to load unless the test gives it a `findChapterLoadFailure`
 * that does; every section can be reached unless its
 * `hasUnreachableSection` says otherwise.
 */
export class FakeBookEntryLoader {
    readonly fetchListingAsync = jest.fn(async (): Promise<void> => undefined);

    constructor(
        readonly openBookAsync: () => Promise<unknown>,
        readonly findChapterLoadFailure: (book: unknown, sectionHref: string) => unknown = () => null,
        readonly hasUnreachableSection: (book: unknown, sectionHref: string) => boolean = () => false,
    ) {}
}
