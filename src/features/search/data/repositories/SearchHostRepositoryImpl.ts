import type { FlutterChannelDataSource } from '../../../../core/flutter/data/data_sources/FlutterChannelDataSource';
import type { SearchResultEntity } from '../../domain/entities/SearchResultEntity';
import type { SearchHostRepository } from '../../domain/repositories/SearchHostRepository';
import { SearchCurrentResultDto } from '../data_transfer_objects/SearchCurrentResultDto';
import { SearchQueryDto } from '../data_transfer_objects/SearchQueryDto';
import { SearchResultDto } from '../data_transfer_objects/SearchResultDto';
import { SearchResultListDto } from '../data_transfer_objects/SearchResultListDto';

/** The search's routes on Flutter's channel. */
export class SearchHostRepositoryImpl implements SearchHostRepository {
    constructor(private readonly _flutterChannelDataSource: FlutterChannelDataSource) {}

    listenSearchInWholeBook(onSearch: (query: string) => Promise<void>): void {
        this._flutterChannelDataSource.registerParsed(
            'searchInWholeBook',
            (data) => SearchQueryDto.parse(data),
            (message) => onSearch(message.query),
            // Flutter waits for every search to end (gotcha #37).
            () => this.sendSearchFailed(),
        );
    }

    listenClearSearch(onClear: () => void): void {
        this._flutterChannelDataSource.register('clearSearch', () => onClear());
    }

    listenCurrentSearchResult(onCurrent: (cfi: string) => Promise<void>): void {
        this._flutterChannelDataSource.registerParsed(
            'setCurrentSearchResult',
            (data) => SearchCurrentResultDto.parse(data),
            (message) => onCurrent(message.cfi),
        );
    }

    sendSearchResultList(results: readonly SearchResultEntity[]): void {
        this._flutterChannelDataSource.send('setSearchResultList', new SearchResultListDto(
            results.map((result) => new SearchResultDto(result.cfi, result.excerpt)),
        ));
    }

    sendPageMarksRepainted(): void {
        this._flutterChannelDataSource.send('pageMarksRepainted');
    }

    sendSearchFailed(): void {
        this._flutterChannelDataSource.send('searchFailed');
    }
}
