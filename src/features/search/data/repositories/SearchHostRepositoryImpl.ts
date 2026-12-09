import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { SearchResultEntity } from '../../domain/entities/SearchResultEntity';
import type { SearchHostRepository } from '../../domain/repositories/SearchHostRepository';
import { SearchResultDto } from '../data_transfer_objects/SearchResultDto';
import { SearchResultListDto } from '../data_transfer_objects/SearchResultListDto';

/** What the container hands a `SearchHostRepositoryImpl`. */
export interface SearchHostRepositoryImplDependencies {
    readonly flutterChannelDataSource: FlutterChannelDataSource;
}

/** The search's routes on Flutter's channel. Each payload is handed on as Flutter sent it. */
export class SearchHostRepositoryImpl implements SearchHostRepository {
    private readonly _flutterChannelDataSource: FlutterChannelDataSource;

    constructor({ flutterChannelDataSource }: SearchHostRepositoryImplDependencies) {
        this._flutterChannelDataSource = flutterChannelDataSource;
    }

    listenSearchInWholeBook(onSearch: (query: string) => Promise<void>): void {
        this._flutterChannelDataSource.register('searchInWholeBook', (data: unknown) => onSearch(data as string));
    }

    listenClearSearch(onClear: () => void): void {
        this._flutterChannelDataSource.register('clearSearch', () => onClear());
    }

    listenCurrentSearchResult(onCurrent: (cfi: string) => Promise<void>): void {
        this._flutterChannelDataSource.register('setCurrentSearchResult', (data: unknown) => onCurrent(data as string));
    }

    sendSearchResultList(results: readonly SearchResultEntity[]): void {
        this._flutterChannelDataSource.send('setSearchResultList', new SearchResultListDto(
            results.map((result) => new SearchResultDto(result.cfi, result.excerpt)),
        ));
    }

    sendSearchFailed(): void {
        this._flutterChannelDataSource.send('searchFailed');
    }
}
