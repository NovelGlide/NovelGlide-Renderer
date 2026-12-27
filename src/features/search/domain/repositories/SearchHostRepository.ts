import type { SearchResultEntity } from '../entities/SearchResultEntity';

/** What Flutter asks of the search, and what it is told back. */
export interface SearchHostRepository {
    /** Hands [onSearch] the query of each `searchInWholeBook`. */
    listenSearchInWholeBook(onSearch: (query: string) => Promise<void>): void;

    /** Calls [onClear] on each `clearSearch`. */
    listenClearSearch(onClear: () => void): void;

    /** Hands [onCurrent] the CFI of each `setCurrentSearchResult`. */
    listenCurrentSearchResult(onCurrent: (cfi: string) => Promise<void>): void;

    /** Tells Flutter every match of the search. */
    sendSearchResultList(results: readonly SearchResultEntity[]): void;

    /** Tells Flutter that the marks of the search on the page changed. */
    sendPageMarksRepainted(): void;

    /** Tells Flutter the search failed. */
    sendSearchFailed(): void;
}
