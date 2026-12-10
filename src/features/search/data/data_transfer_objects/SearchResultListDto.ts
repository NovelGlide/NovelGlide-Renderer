import type { SearchResultDto } from './SearchResultDto';

/**
 * `setSearchResultList {searchResultList}`: every match of the whole-book
 * search, in book order.
 */
export class SearchResultListDto {
    constructor(readonly searchResultList: readonly SearchResultDto[]) {}
}
